import { after, NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { MOCK_CARDS, type MockOutcome } from "@/lib/payments";
import { hmacSha256Hex } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type MockWebhook = {
  provider_ref: string;
  status: "success" | "failure";
  amount_minor: number;
  reason?: string;
  sent_at: string;
};

async function sendWebhook(origin: string, payload: MockWebhook) {
  const secret = serverEnv().MOCK_PAYMENT_WEBHOOK_SECRET;
  if (!secret) throw new Error("Не задано MOCK_PAYMENT_WEBHOOK_SECRET");
  const body = JSON.stringify(payload);
  const res = await fetch(`${origin}/api/webhooks/payment/mock`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-teplopys-signature": hmacSha256Hex(secret, body) },
    body,
    cache: "no-store",
  });
  return res.ok;
}

/** Вбудований тестовий еквайринг: «банк» вирішує за номером картки і надсилає підписаний вебхук. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/pay/test/[ref]">) {
  if (serverEnv().PAYMENT_PROVIDER !== "mock") return new NextResponse(null, { status: 404 });

  const { ref } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as { card?: string; code?: string };
  const card = String(body.card ?? "").replace(/\D/g, "");
  const known = MOCK_CARDS[card as keyof typeof MOCK_CARDS];
  const outcome: MockOutcome = known?.outcome ?? "declined";

  const admin = createSupabaseAdminClient();
  const { data } = await admin.rpc("payment_page_info", { p_provider: "mock", p_provider_ref: ref });
  const payment = data?.[0];
  if (!payment) return NextResponse.json({ error: "Платіж не знайдено" }, { status: 404 });
  if (payment.status === "success") return NextResponse.json({ result: "success" });
  if (!["created", "processing"].includes(payment.status)) {
    return NextResponse.json({ result: "failure", message: "Рахунок уже закрито" });
  }

  if (outcome === "three_ds" && body.code === undefined) {
    return NextResponse.json({ result: "three_ds_required" });
  }

  const origin = request.nextUrl.origin;
  const base = { provider_ref: ref, amount_minor: payment.amount_minor, sent_at: new Date().toISOString() };

  switch (outcome) {
    case "success":
      await sendWebhook(origin, { ...base, status: "success" });
      return NextResponse.json({ result: "success" });

    case "three_ds":
      if (body.code !== "123") {
        await sendWebhook(origin, { ...base, status: "failure", reason: "Невірний код 3-D Secure" });
        return NextResponse.json({ result: "failure", message: "Невірний код підтвердження" });
      }
      await sendWebhook(origin, { ...base, status: "success" });
      return NextResponse.json({ result: "success" });

    case "double_webhook":
      await sendWebhook(origin, { ...base, status: "success" });
      await sendWebhook(origin, { ...base, status: "success" });
      return NextResponse.json({ result: "success", message: "Вебхук надіслано двічі - замовлення оплачено один раз" });

    case "delayed":
      after(async () => {
        await new Promise((r) => setTimeout(r, 8000));
        await sendWebhook(origin, { ...base, status: "success", sent_at: new Date().toISOString() });
      });
      return NextResponse.json({ result: "pending", message: "Банк підтвердить оплату за кілька секунд" });

    case "insufficient_funds":
      await sendWebhook(origin, { ...base, status: "failure", reason: "Недостатньо коштів" });
      return NextResponse.json({ result: "failure", message: "Недостатньо коштів на картці" });

    default:
      await sendWebhook(origin, { ...base, status: "failure", reason: "Відмова банку" });
      return NextResponse.json({ result: "failure", message: "Банк відхилив оплату" });
  }
}
