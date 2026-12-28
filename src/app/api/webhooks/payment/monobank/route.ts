import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { monoSyncInvoice, monoVerifySignature } from "@/lib/payments/monobank";

/**
 * Вебхук monobank: перевірка підпису X-Sign → запит актуального статусу рахунку → ідемпотентний запис у базу.
 * 200 - оброблено (банк більше не повторює); 5xx - банк повторить спробу.
 */
export async function POST(request: NextRequest) {
  const env = serverEnv();
  if (!env.PAYMENT_PROVIDER.startsWith("monobank")) return NextResponse.json({ error: "not found" }, { status: 404 });

  const raw = await request.text();
  if (!(await monoVerifySignature(raw, request.headers.get("x-sign") ?? ""))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let invoiceId: unknown;
  try {
    invoiceId = (JSON.parse(raw) as { invoiceId?: unknown }).invoiceId;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  if (typeof invoiceId !== "string" || invoiceId.length > 100) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  try {
    const result = await monoSyncInvoice(invoiceId);
    // Невідомий рахунок не повторюємо: його створила не ця система.
    return NextResponse.json({ result }, { status: 200 });
  } catch (e) {
    console.error("monobank webhook failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
