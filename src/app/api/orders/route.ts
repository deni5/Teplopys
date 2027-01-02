import { NextResponse, type NextRequest } from "next/server";
import { checkoutSchema } from "@/lib/order-schema";
import { getDict } from "@/i18n";
import { formatDay } from "@/lib/dates";
import { createInvoice } from "@/lib/payments";
import { scheduleOrderNotification } from "@/lib/notify/telegram";
import { resolveAttribution } from "@/lib/referral";
import { quoteSchedule } from "@/lib/schedule";
import { clientIp, hashToken, randomToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Оформлення замовлення покупцем: перевірка, створення в базі, рахунок на оплату. */
export async function POST(request: NextRequest) {
  const admin = createSupabaseAdminClient();
  const ip = await clientIp();

  const { data: allowed } = await admin.rpc("hit_rate_limit", {
    p_bucket: `checkout:${ip ?? "unknown"}`,
    p_window_seconds: 600,
    p_max: 10,
  });
  if (allowed === false) {
    return NextResponse.json({ error: "Забагато спроб. Спробуйте за кілька хвилин.", code: "tooMany" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некоректний запит" }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]));
    return NextResponse.json({ error: "Перевірте поля форми", fieldErrors }, { status: 422 });
  }
  const d = parsed.data;

  // Строк перевіряємо ще раз на сервері: графік міг змінитися, поки покупець заповнював форму.
  const quote = await quoteSchedule({
    mediaCode: d.mediaCode,
    styleCode: d.styleCode,
    cityRef: d.cityRef,
    desiredDate: d.desiredDeliveryDate ?? null,
  });
  if (!quote.ok) return NextResponse.json({ error: quote.reason, code: quote.code }, { status: 422 });
  if (d.desiredDeliveryDate && !quote.desiredFeasible) {
    return NextResponse.json(
      {
        error: `На ${formatDay(d.desiredDeliveryDate)} вже не встигаємо. Найраніше - ${formatDay(quote.earliestDelivery)}.`,
        code: "late",
        fieldErrors: { desiredDeliveryDate: "Оберіть пізнішу дату" },
      },
      { status: 422 },
    );
  }

  // Партнер: сторінка партнера або QR мають пріоритет, інакше реферальне посилання за останні 30 днів.
  const attribution = await resolveAttribution(d.partnerSlug, !!d.qrCode);

  const statusToken = randomToken();
  const { data: created, error } = await admin.rpc("checkout_create_order", {
    p: {
      partner_slug: attribution.partnerSlug ?? null,
      partner_sub_id: attribution.sub ?? null,
      campaign: attribution.campaign ?? null,
      qr_code: d.qrCode ?? null,
      occasion: d.occasion,
      media_code: d.mediaCode,
      design_code: d.designCode && d.mediaCode.endsWith("_a6") ? d.designCode : null,
      locale: d.locale,
      style_code: d.styleCode,
      wax_seal_color: d.waxSealColor === "none" ? null : d.waxSealColor,
      card_text: d.cardText,
      recipient_name: d.recipientName,
      recipient_phone: d.recipientPhone,
      city_ref: d.cityRef,
      city_name: d.cityName,
      warehouse_ref: d.warehouseRef,
      warehouse_name: d.warehouseName,
      customer_email: d.customerEmail,
      consent_marketing: d.consentMarketing,
      consent_date_reminders: d.consentDateReminders,
      ip,
      user_agent: request.headers.get("user-agent") ?? "",
      status_token_hash: hashToken(statusToken),
      desired_delivery_date: d.desiredDeliveryDate ?? null,
      planned_calligrapher_id: quote.plan.calligrapherId,
      planned_ship_date: quote.plan.shipDate,
      promised_delivery_date: quote.plan.promisedDelivery,
      ship_by: quote.plan.shipBy,
    },
  });

  if (error || !created?.length) {
    // Помилки валідації з бази (22023 / P0002) показуємо покупцю, решту - узагальнено.
    const userFacing = error && ["22023", "P0002"].includes(error.code ?? "");
    console.error("checkout_create_order failed", error?.code, error?.message);
    return NextResponse.json(
      { error: userFacing ? error!.message : "Не вдалося створити замовлення. Спробуйте ще раз." },
      { status: userFacing ? 422 : 500 },
    );
  }

  const order = created[0];
  scheduleOrderNotification(order.order_id, "created");
  const statusPath = `/s/${statusToken}`;
  const invoice = await createInvoice({ orderId: order.order_id, amountMinor: order.total_minor, returnPath: statusPath, locale: d.locale, description: `${getDict(d.locale).common.brand}. ${getDict(d.locale).status.order(order.order_number)}. ${getDict(d.locale).status.handwritten}` });

  return NextResponse.json({
    orderNumber: order.order_number,
    totalMinor: order.total_minor,
    payUrl: invoice.pageUrl,
    statusUrl: statusPath,
  });
}
