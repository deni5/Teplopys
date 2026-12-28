"use server";

import { revalidatePath } from "next/cache";
import { currentAppUser } from "@/lib/auth";
import { serverEnv } from "@/lib/env";
import { sendToSubscribers, tgApi } from "@/lib/notify/telegram";
import { hashToken, randomToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type LinkResult = { ok: boolean; message: string; link?: string };

async function requireAdmin() {
  const user = await currentAppUser();
  if (!user || user.role !== "admin") throw new Error("Лише для адміністратора");
  return user;
}

/** Налаштовує вебхук бота і створює одноразове посилання підключення (діє 30 хвилин). */
export async function createTelegramLink(): Promise<LinkResult> {
  const user = await requireAdmin();
  const env = serverEnv();
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) {
    return { ok: false, message: "У Vercel не задано TELEGRAM_BOT_TOKEN або TELEGRAM_WEBHOOK_SECRET." };
  }
  const me = await tgApi<{ username: string }>("getMe", {});
  if (!me.ok || !me.result?.username) return { ok: false, message: "Telegram не прийняв токен бота. Перевірте TELEGRAM_BOT_TOKEN." };

  const hook = await tgApi("setWebhook", {
    url: `${env.APP_BASE_URL.replace(/\/$/, "")}/api/telegram/webhook`,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ["message"],
    drop_pending_updates: false,
  });
  if (!hook.ok) return { ok: false, message: `Не вдалося налаштувати бота: ${hook.description ?? "невідома помилка"}` };

  const code = randomToken(18);
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("telegram_link_codes").insert({
    code_hash: hashToken(code),
    created_by: user.id,
    expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "Посилання діє 30 хвилин і спрацьовує один раз.", link: `https://t.me/${me.result.username}?start=${code}` };
}

export async function sendTestNotification(): Promise<LinkResult> {
  await requireAdmin();
  const sent = await sendToSubscribers("<b>Перевірка сповіщень Теплопису</b>\nЯкщо ви це бачите, сповіщення про замовлення працюють.");
  return sent ? { ok: true, message: `Надіслано: ${sent}` } : { ok: false, message: "Немає підключених чатів або бот не налаштований." };
}

export async function setSubscriberActive(formData: FormData) {
  await requireAdmin();
  const chatId = Number(formData.get("chatId"));
  const active = formData.get("active") === "true";
  if (!Number.isFinite(chatId)) return;
  await createSupabaseAdminClient().from("telegram_subscribers").update({ is_active: active }).eq("chat_id", chatId);
  revalidatePath("/admin/notifications");
}
