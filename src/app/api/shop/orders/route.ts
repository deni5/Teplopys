import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createInvoice } from "@/lib/payments";
import { scheduleOrderNotification } from "@/lib/notify/telegram";
import { clientIp, hashToken, randomToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  items: z
    .array(z.object({ sku: z.string().min(1).max(64), quantity: z.number().int().min(1).max(100) }))
    .min(1, "Кошик порожній")
    .max(30),
  customerEmail: z.email("Вкажіть коректний email").max(254),
  recipientName: z.string().trim().min(2, "Вкажіть імʼя отримувача").max(120),
  recipientPhone: z.string().regex(/^\+380\d{9}$/, "Телефон у форматі +380XXXXXXXXX"),
  cityRef: z.string().min(1, "Оберіть місто").max(64),
  cityName: z.string().min(1).max(120),
  warehouseRef: z.string().min(1, "Оберіть відділення").max(64),
  warehouseName: z.string().min(1).max(255),
  consentMarketing: z.boolean(),
  consentDateReminders: z.boolean(),
});

/** Оформлення товарного замовлення: перевірка, резерв на складі, рахунок на оплату. */
export async function POST(request: NextRequest) {
  const admin = createSupabaseAdminClient();
  const ip = await clientIp();
  const { data: allowed } = await admin.rpc("hit_rate_limit", { p_bucket: `shop:${ip ?? "unknown"}`, p_window_seconds: 600, p_max: 10 });
  if (allowed === false) return NextResponse.json({ error: "Забагато спроб. Спробуйте за кілька хвилин." }, { status: 429 });

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]));
    return NextResponse.json({ error: "Перевірте поля форми", fieldErrors }, { status: 422 });
  }
  const d = parsed.data;
  const statusToken = randomToken();

  const { data, error } = await admin.rpc("shop_checkout_create", {
    p: {
      items: d.items,
      customer_email: d.customerEmail,
      recipient_name: d.recipientName,
      recipient_phone: d.recipientPhone,
      city_ref: d.cityRef,
      city_name: d.cityName,
      warehouse_ref: d.warehouseRef,
      warehouse_name: d.warehouseName,
      consent_marketing: d.consentMarketing,
      consent_date_reminders: d.consentDateReminders,
      ip,
      user_agent: request.headers.get("user-agent") ?? "",
      status_token_hash: hashToken(statusToken),
    },
  });

  if (error || !data?.length) {
    const userFacing = error && ["22023", "P0002"].includes(error.code ?? "");
    console.error("shop_checkout_create failed", error?.code, error?.message);
    return NextResponse.json(
      { error: userFacing ? error!.message : "Не вдалося оформити замовлення. Спробуйте ще раз." },
      { status: userFacing ? 422 : 500 },
    );
  }

  const order = data[0];
  scheduleOrderNotification(order.order_id, "created");
  const statusPath = `/s/${statusToken}`;
  const invoice = await createInvoice({ orderId: order.order_id, amountMinor: order.total_minor, returnPath: statusPath, description: `Теплопис, замовлення №${order.order_number}. Магазин` });
  return NextResponse.json({ orderNumber: order.order_number, payUrl: invoice.pageUrl, statusUrl: statusPath });
}
