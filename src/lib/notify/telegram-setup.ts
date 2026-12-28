import "server-only";
import { serverEnv } from "@/lib/env";
import { tgApi } from "@/lib/notify/telegram";

/**
 * Реєструє вебхук бота, якщо він ще не вказує на цей сайт.
 * Викликається під час старту сервера (instrumentation), тож окремих дій від людини не треба.
 * Невидані оновлення не скидаються: /start, надісланий до налаштування, теж буде оброблено.
 */
export async function ensureTelegramWebhook() {
  const env = serverEnv();
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET || env.APP_BASE_URL.includes("localhost")) return;
  const url = `${env.APP_BASE_URL.replace(/\/$/, "")}/api/telegram/webhook`;
  const info = await tgApi<{ url: string }>("getWebhookInfo", {});
  if (info.ok && info.result?.url === url) return;
  const r = await tgApi("setWebhook", { url, secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message"], drop_pending_updates: false });
  if (!r.ok) console.error("telegram setWebhook failed", r.description);
}
