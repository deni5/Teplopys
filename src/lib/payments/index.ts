import "server-only";
import { serverEnv } from "@/lib/env";
import { randomToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type CreateInvoiceInput = { orderId: string; amountMinor: number; returnPath: string };
export type Invoice = { provider: "mock" | "monobank_test" | "monobank"; providerRef: string; pageUrl: string };

/**
 * Створює рахунок у поточного провайдера і запис у payments.
 * Логіка замовлення від провайдера не залежить: оплату підтверджує лише вебхук.
 */
export async function createInvoice({ orderId, amountMinor, returnPath }: CreateInvoiceInput): Promise<Invoice> {
  const env = serverEnv();
  const admin = createSupabaseAdminClient();

  if (env.PAYMENT_PROVIDER === "mock") {
    const providerRef = `mock_${randomToken(12)}`;
    const pageUrl = `/pay/test/${providerRef}?return=${encodeURIComponent(returnPath)}`;
    const { error } = await admin.from("payments").insert({
      order_id: orderId,
      provider: "mock",
      provider_ref: providerRef,
      amount_minor: amountMinor,
      status: "created",
      is_test: true,
      page_url: pageUrl,
    });
    if (error) throw new Error(`Не вдалося створити платіж: ${error.message}`);
    return { provider: "mock", providerRef, pageUrl };
  }

  throw new Error("Провайдер Monobank ще не підключено: встановіть PAYMENT_PROVIDER=mock");
}

/** Тестові картки вбудованого еквайрингу (внутрішня домовленість сервісу). */
export const MOCK_CARDS = {
  "4111111111111111": { outcome: "success", label: "Успішна оплата" },
  "4000000000000002": { outcome: "declined", label: "Відмова банку" },
  "4000000000003220": { outcome: "three_ds", label: "3-D Secure (код 123), потім успіх" },
  "4000000000009995": { outcome: "insufficient_funds", label: "Недостатньо коштів" },
  "4000000000000119": { outcome: "delayed", label: "Підтвердження із затримкою" },
  "4000000000000259": { outcome: "double_webhook", label: "Подвійне підтвердження (перевірка ідемпотентності)" },
} as const;

export type MockOutcome = (typeof MOCK_CARDS)[keyof typeof MOCK_CARDS]["outcome"];
