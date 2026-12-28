import "server-only";
import { serverEnv } from "@/lib/env";
import { hmacSha256Hex, safeEqualHex } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { scheduleNotificationForPayment } from "@/lib/notify/telegram";

export type MockWebhookPayload = {
  provider_ref: string;
  status: "success" | "failure";
  amount_minor: number;
  reason?: string;
  sent_at: string;
};

export type WebhookOutcome = { httpStatus: number; body: Record<string, unknown> };

/** Підписує подію тестового банку (так само, як підписав би реальний провайдер). */
export function signMockWebhook(payload: MockWebhookPayload) {
  const secret = serverEnv().MOCK_PAYMENT_WEBHOOK_SECRET;
  if (!secret) throw new Error("Не задано MOCK_PAYMENT_WEBHOOK_SECRET");
  const raw = JSON.stringify(payload);
  return { raw, signature: hmacSha256Hex(secret, raw) };
}

/**
 * Обробка вебхука тестового еквайрингу: перевірка підпису → ідемпотентні функції бази.
 * Використовується і HTTP-маршрутом /api/webhooks/payment/mock, і тестовим банком напряму
 * (без запиту сервера самому собі, який на хостингу може не дійти).
 */
export async function handleMockWebhook(raw: string, signature: string): Promise<WebhookOutcome> {
  const env = serverEnv();
  if (env.PAYMENT_PROVIDER !== "mock" || !env.MOCK_PAYMENT_WEBHOOK_SECRET) {
    return { httpStatus: 404, body: { error: "not found" } };
  }
  if (!safeEqualHex(signature, hmacSha256Hex(env.MOCK_PAYMENT_WEBHOOK_SECRET, raw))) {
    return { httpStatus: 401, body: { error: "invalid signature" } };
  }

  let payload: Partial<MockWebhookPayload>;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { httpStatus: 400, body: { error: "invalid json" } };
  }
  if (!payload.provider_ref || !["success", "failure"].includes(payload.status ?? "")) {
    return { httpStatus: 400, body: { error: "invalid payload" } };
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
    return { httpStatus: error.code === "P0002" ? 404 : 500, body: { error: "processing failed" } };
  }
  if (payload.status === "success" && data === "processed") await scheduleNotificationForPayment("mock", payload.provider_ref);
  return { httpStatus: 200, body: { result: data } };
}

/** Тестовий банк «надсилає» вебхук: підпис + та сама обробка. Повертає true, якщо оплату зараховано. */
export async function deliverMockWebhook(payload: MockWebhookPayload) {
  const { raw, signature } = signMockWebhook(payload);
  const outcome = await handleMockWebhook(raw, signature);
  if (outcome.httpStatus !== 200) console.error("mock webhook delivery failed", outcome.httpStatus, outcome.body);
  return outcome.httpStatus === 200;
}
