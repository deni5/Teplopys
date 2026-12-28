/** Старт сервера: налаштовуємо вебхук Telegram-бота (якщо задано токен). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { ensureTelegramWebhook } = await import("@/lib/notify/telegram-setup");
    await ensureTelegramWebhook();
  } catch (e) {
    console.error("telegram webhook setup skipped", e instanceof Error ? e.message : e);
  }
}
