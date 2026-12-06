import { NextResponse, type NextRequest } from "next/server";
import { checkoutSchema } from "@/lib/order-schema";
import { createInvoice } from "@/lib/payments";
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
    return NextResponse.json({ error: "Забагато спроб. Спробуйте за кілька хвилин." }, { status: 429 });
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

  const statusToken = randomToken();
  const { data: created, error } = await admin.rpc("checkout_create_order", {
    p: {
      partner_slug: d.partnerSlug ?? null,
      qr_code: d.qrCode ?? null,
      occasion: d.occasion,
      media_code: d.mediaCode,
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
  const statusPath = `/s/${statusToken}`;
  const invoice = await createInvoice({ orderId: order.order_id, amountMinor: order.total_minor, returnPath: statusPath });

  return NextResponse.json({
    orderNumber: order.order_number,
    totalMinor: order.total_minor,
    payUrl: invoice.pageUrl,
    statusUrl: statusPath,
  });
}
