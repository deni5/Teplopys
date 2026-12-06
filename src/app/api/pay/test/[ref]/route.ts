import { after, NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { MOCK_CARDS, type MockOutcome } from "@/lib/payments";
import { deliverMockWebhook } from "@/lib/payments/mock-webhook";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const DELIVERY_FAILED = { result: "failure", message: "Банк не зміг підтвердити оплату. Спробуйте ще раз." } as const;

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

  const base = { provider_ref: ref, amount_minor: payment.amount_minor, sent_at: new Date().toISOString() };
  const succeed = async () => (await deliverMockWebhook({ ...base, status: "success" }))
    ? NextResponse.json({ result: "success" })
    : NextResponse.json(DELIVERY_FAILED);
  const decline = async (reason: string, message: string) => {
    await deliverMockWebhook({ ...base, status: "failure", reason });
    return NextResponse.json({ result: "failure", message });
  };

  switch (outcome) {
    case "success":
      return succeed();

    case "three_ds":
      return body.code === "123" ? succeed() : decline("Невірний код 3-D Secure", "Невірний код підтвердження");

    case "double_webhook": {
      const first = await deliverMockWebhook({ ...base, status: "success" });
      const second = await deliverMockWebhook({ ...base, status: "success" });
      return first && second
        ? NextResponse.json({ result: "success", message: "Вебхук надіслано двічі - замовлення оплачено один раз" })
        : NextResponse.json(DELIVERY_FAILED);
    }

    case "delayed":
      after(async () => {
        await new Promise((r) => setTimeout(r, 8000));
        await deliverMockWebhook({ ...base, status: "success", sent_at: new Date().toISOString() });
      });
      return NextResponse.json({ result: "pending", message: "Банк підтвердить оплату за кілька секунд" });

    case "insufficient_funds":
      return decline("Недостатньо коштів", "Недостатньо коштів на картці");

    default:
      return decline("Відмова банку", "Банк відхилив оплату");
  }
}
