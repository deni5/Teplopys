import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { tgApi } from "@/lib/notify/telegram";
import { hashToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type Update = {
  message?: { chat?: { id?: number; type?: string }; from?: { first_name?: string; username?: string }; text?: string };
};

function secretOk(header: string | null, secret: string) {
  if (!header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Вебхук бота Теплопису. Telegram надсилає заголовок X-Telegram-Bot-Api-Secret-Token,
 * заданий під час setWebhook; без нього запит відхиляється.
 * Команди: /start <код з адмінки> - підключити сповіщення, /stop - вимкнути.
 */
export async function POST(request: NextRequest) {
  const env = serverEnv();
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) return NextResponse.json({ ok: false }, { status: 404 });
  if (!secretOk(request.headers.get("x-telegram-bot-api-secret-token"), env.TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: Update;
  try {
    update = (await request.json()) as Update;
  } catch {
    return NextResponse.json({ ok: true });
  }
  const chatId = update.message?.chat?.id;
  const text = (update.message?.text ?? "").trim();
  if (!chatId || update.message?.chat?.type !== "private") return NextResponse.json({ ok: true });

  const admin = createSupabaseAdminClient();
  const reply = (t: string) => tgApi("sendMessage", { chat_id: chatId, text: t });

  if (text.startsWith("/start")) {
    const code = text.split(/\s+/)[1] ?? "";
    const from = update.message?.from;
    const name = [from?.first_name, from?.username ? `@${from.username}` : null].filter(Boolean).join(" ").slice(0, 120) || null;

    // Власники з переліку TELEGRAM_NOTIFY_USERNAMES підключаються без коду.
    const allowed = (env.TELEGRAM_NOTIFY_USERNAMES ?? "")
      .split(",")
      .map((u) => u.trim().replace(/^@/, "").toLowerCase())
      .filter(Boolean);
    if (!code && from?.username && allowed.includes(from.username.toLowerCase())) {
      await admin
        .from("telegram_subscribers")
        .upsert({ chat_id: chatId, display_name: name, is_active: true, linked_at: new Date().toISOString() });
      await reply("Готово. Сюди надходитимуть повідомлення про кожне нове й оплачене замовлення Теплопису. Щоб вимкнути, надішліть /stop.");
      return NextResponse.json({ ok: true });
    }

    if (!/^[A-Za-z0-9_-]{16,64}$/.test(code)) {
      await reply("Щоб отримувати сповіщення про замовлення, відкрийте посилання підключення з адмінки Теплопису.");
      return NextResponse.json({ ok: true });
    }
    const { data: link } = await admin
      .from("telegram_link_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("code_hash", hashToken(code))
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("created_by")
      .maybeSingle();
    if (!link) {
      await reply("Посилання застаріло або вже використане. Створіть нове в адмінці Теплопису.");
      return NextResponse.json({ ok: true });
    }
    await admin
      .from("telegram_subscribers")
      .upsert({ chat_id: chatId, display_name: name, linked_by: link.created_by, is_active: true, linked_at: new Date().toISOString() });
    await reply("Готово. Сюди надходитимуть повідомлення про кожне нове й оплачене замовлення Теплопису. Щоб вимкнути, надішліть /stop.");
    return NextResponse.json({ ok: true });
  }

  if (text === "/stop") {
    await admin.from("telegram_subscribers").update({ is_active: false }).eq("chat_id", chatId);
    await reply("Сповіщення вимкнено. Щоб увімкнути знову, відкрийте нове посилання з адмінки.");
  }
  return NextResponse.json({ ok: true });
}
