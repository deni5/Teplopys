import "server-only";
import { after } from "next/server";
import { isLivePayments, serverEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatUah } from "@/lib/utils";

/**
 * Сповіщення про замовлення в Telegram.
 * Бот пише лише тим, хто підключився через одноразове посилання з адмінки
 * (Telegram не дозволяє ботові писати за номером телефону).
 * У повідомленні немає імені та телефону отримувача: лише номер, сума, носій, місто і строки.
 */

const API = "https://api.telegram.org";

export const telegramConfigured = () => !!serverEnv().TELEGRAM_BOT_TOKEN;

export async function tgApi<T = unknown>(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; result?: T; description?: string; error_code?: number }> {
  const token = serverEnv().TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, description: "TELEGRAM_BOT_TOKEN не задано" };
  try {
    const res = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    return (await res.json()) as { ok: boolean; result?: T; description?: string; error_code?: number };
  } catch (e) {
    // Текст помилки fetch не містить токена, але адресу запиту не логуємо.
    return { ok: false, description: e instanceof Error ? e.name : "network error" };
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const dayFmt = new Intl.DateTimeFormat("uk-UA", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
const day = (ymd: string) => dayFmt.format(new Date(`${ymd}T12:00:00Z`));

export type OrderEvent = "created" | "paid";

/** Розсилає повідомлення всім активним підписникам. Повертає кількість доставлених. */
export async function sendToSubscribers(html: string) {
  if (!telegramConfigured()) return 0;
  const admin = createSupabaseAdminClient();
  const { data: subs } = await admin.from("telegram_subscribers").select("chat_id").eq("is_active", true);
  let sent = 0;
  for (const s of subs ?? []) {
    const r = await tgApi("sendMessage", { chat_id: s.chat_id, text: html, parse_mode: "HTML", disable_web_page_preview: true });
    if (r.ok) sent++;
    else if (r.error_code === 403) {
      // Людина заблокувала бота: більше не пишемо.
      await admin.from("telegram_subscribers").update({ is_active: false }).eq("chat_id", s.chat_id);
    } else console.error("telegram send failed", r.error_code, r.description);
  }
  return sent;
}

async function buildOrderMessage(orderId: string, event: OrderEvent) {
  const admin = createSupabaseAdminClient();
  const { data: o } = await admin
    .from("orders")
    .select(
      "order_number, total_minor, is_sandbox, has_handwritten, design_code, desired_delivery_date, promised_delivery_date, delivery_city_name, locale, occasion, media_types(title), calligraphy_styles(title), partners(company_name)",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (!o) return null;

  const test = o.is_sandbox || !isLivePayments();
  const head = event === "paid" ? `Оплачено замовлення №${o.order_number}` : `Нове замовлення №${o.order_number} (очікує оплати)`;
  const lines = [`<b>${esc(head)}</b>${test ? " <i>(тест)</i>" : ""}`];
  lines.push(`Сума: ${esc(formatUah(o.total_minor))}`);
  if (o.has_handwritten) {
    const media = (o.media_types as { title: string } | null)?.title;
    const style = (o.calligraphy_styles as { title: string } | null)?.title;
    lines.push(`Листівка: ${esc([media, style].filter(Boolean).join(", "))}`);
    if (o.design_code) lines.push(`Дизайн: ${esc(o.design_code)}`);
  } else {
    lines.push("Магазин");
  }
  if (o.delivery_city_name) lines.push(`Місто: ${esc(o.delivery_city_name)}`);
  if (o.promised_delivery_date) lines.push(`У відділенні до: ${esc(day(o.promised_delivery_date))}`);
  if (o.desired_delivery_date) lines.push(`Покупець просив до: ${esc(day(o.desired_delivery_date))}`);
  const partner = (o.partners as { company_name: string } | null)?.company_name;
  if (partner) lines.push(`Партнер: ${esc(partner)}`);
  if (o.locale && o.locale !== "uk") lines.push(`Мова сайту: ${esc(o.locale)}`);
  const base = serverEnv().APP_BASE_URL.replace(/\/$/, "");
  lines.push(`<a href="${base}/admin">Відкрити адмінку</a>`);
  return lines.join("\n");
}

/** Надсилає сповіщення після відповіді користувачу, щоб не затримувати оформлення чи вебхук. */
export function scheduleOrderNotification(orderId: string, event: OrderEvent) {
  if (!telegramConfigured()) return;
  after(async () => {
    try {
      const html = await buildOrderMessage(orderId, event);
      if (html) await sendToSubscribers(html);
    } catch (e) {
      console.error("order notification failed", e instanceof Error ? e.message : e);
    }
  });
}

/** Те саме за платежем (коли оплату щойно зараховано). */
export async function scheduleNotificationForPayment(provider: string, providerRef: string) {
  if (!telegramConfigured()) return;
  const admin = createSupabaseAdminClient();
  const { data } = await admin.from("payments").select("order_id").eq("provider", provider).eq("provider_ref", providerRef).maybeSingle();
  if (data?.order_id) scheduleOrderNotification(data.order_id, "paid");
}

/** Повідомлення зі сторінки «Контакти»: текст і контакт потрібні, щоб власник міг відповісти. */
export function scheduleContactNotification(m: { name: string; contact: string; message: string; locale: string }) {
  if (!telegramConfigured()) return;
  after(async () => {
    try {
      const base = serverEnv().APP_BASE_URL.replace(/\/$/, "");
      const text = m.message.length > 1500 ? `${m.message.slice(0, 1500)}...` : m.message;
      const lines = [
        "<b>Нове повідомлення з сайту</b>",
        `Від: ${esc(m.name)}`,
        `Контакт: ${esc(m.contact)}`,
        m.locale !== "uk" ? `Мова сайту: ${esc(m.locale)}` : "",
        "",
        esc(text),
        "",
        `<a href="${base}/admin/messages">Усі повідомлення</a>`,
      ].filter((l, i, a) => l !== "" || (a[i - 1] ?? "") !== "");
      await sendToSubscribers(lines.join("\n"));
    } catch (e) {
      console.error("contact notification failed", e instanceof Error ? e.message : e);
    }
  });
}
