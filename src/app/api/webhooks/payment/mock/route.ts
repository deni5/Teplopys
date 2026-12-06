import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { hmacSha256Hex, safeEqualHex } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Вебхук вбудованого тестового еквайрингу. Та сама обробка, що й для реальних провайдерів:
 * перевірка підпису → ідемпотентні функції бази record_payment_success / record_payment_failure.
 */
export async function POST(request: NextRequest) {
  const env = serverEnv();
  if (env.PAYMENT_PROVIDER !== "mock" || !env.MOCK_PAYMENT_WEBHOOK_SECRET) {
    return new NextResponse(null, { status: 404 });
  }

  const raw = await request.text();
  const signature = request.headers.get("x-teplopys-signature") ?? "";
  if (!safeEqualHex(signature, hmacSha256Hex(env.MOCK_PAYMENT_WEBHOOK_SECRET, raw))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let payload: { provider_ref?: string; status?: string; reason?: string };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  if (!payload.provider_ref || !["success", "failure"].includes(payload.status ?? "")) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } =
    payload.status === "success"
      ? await admin.rpc("record_payment_success", {
          p_provider: "mock",
          p_provider_ref: payload.provider_ref,
          p_payload: payload,
        })
      : await admin.rpc("record_payment_failure", {
          p_provider: "mock",
          p_provider_ref: payload.provider_ref,
          p_status: "failure",
          p_reason: payload.reason ?? "Відмова",
          p_payload: payload,
        });

  if (error) {
    console.error("payment webhook failed", error.code, error.message);
    // 5xx: провайдер повторить спробу; повтор безпечний завдяки ідемпотентності.
    return NextResponse.json({ error: "processing failed" }, { status: error.code === "P0002" ? 404 : 500 });
  }
  return NextResponse.json({ result: data });
}
