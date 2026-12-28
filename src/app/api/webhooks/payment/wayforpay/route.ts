import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { wfpAcceptResponse, wfpParseBody, wfpSyncPayment, wfpVerifyNotification } from "@/lib/payments/wayforpay";

/**
 * Сповіщення WayForPay (serviceUrl): перевірка підпису HMAC-MD5 → звірка статусу CHECK_STATUS
 * → ідемпотентний запис у базу → підписана відповідь «accept».
 * Без коректної відповіді WayForPay повторює сповіщення, тому при помилці обробки повертаємо 500.
 */
export async function POST(request: NextRequest) {
  if (serverEnv().PAYMENT_PROVIDER !== "wayforpay") return NextResponse.json({ error: "not found" }, { status: 404 });

  const n = wfpParseBody(await request.text());
  if (!n?.orderReference || typeof n.orderReference !== "string" || n.orderReference.length > 100) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  if (!wfpVerifyNotification(n)) return NextResponse.json({ error: "invalid signature" }, { status: 401 });

  try {
    await wfpSyncPayment(n.orderReference);
    return NextResponse.json(wfpAcceptResponse(n.orderReference));
  } catch (e) {
    console.error("wayforpay webhook failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
