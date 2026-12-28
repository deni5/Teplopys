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
  const status = {
    tokenSet: !!env.TELEGRAM_BOT_TOKEN,
    secretSet: !!env.TELEGRAM_WEBHOOK_SECRET,
    usernamesSet: !!env.TELEGRAM_NOTIFY_USERNAMES,
    baseUrl: env.APP_BASE_URL,
    tokenAccepted: false,
    botUsername: null as string | null,
    webhookOk: false,
    telegramError: null as string | null,
  };
  if (!status.tokenSet || !status.secretSet || env.APP_BASE_URL.includes("localhost")) return status;

  const me = await tgApi<{ username: string }>("getMe", {});
  status.tokenAccepted = me.ok;
  status.botUsername = me.result?.username ?? null;
  if (!me.ok) {
    status.telegramError = me.description ?? null;
    return status;
  }

  const url = `${env.APP_BASE_URL.replace(/\/$/, "")}/api/telegram/webhook`;
  const info = await tgApi<{ url: string; last_error_message?: string }>("getWebhookInfo", {});
  if (info.ok && info.result?.url === url) {
    status.webhookOk = true;
    status.telegramError = info.result.last_error_message ?? null;
    return status;
  }
  const r = await tgApi("setWebhook", { url, secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message"], drop_pending_updates: false });
  status.webhookOk = r.ok;
  if (!r.ok) {
    status.telegramError = r.description ?? null;
    console.error("telegram setWebhook failed", r.description);
  }
  return status;
}
