import { connection, NextResponse } from "next/server";
import { ensureTelegramWebhook } from "@/lib/notify/telegram-setup";

/**
 * Службова перевірка бота: налаштовує вебхук і показує, чого бракує.
 * Повертає лише так/ні й назву бота, без токена та секрету.
 */
export async function GET() {
  await connection();
  try {
    return NextResponse.json(await ensureTelegramWebhook(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message.slice(0, 200) : "error" }, { status: 500 });
  }
}
