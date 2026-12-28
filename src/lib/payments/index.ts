import "server-only";
import { serverEnv } from "@/lib/env";
import { randomToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { monoCreateInvoice, monoSyncInvoice } from "@/lib/payments/monobank";
import type { SyncResult } from "@/lib/payments/types";
import { wfpIsTest, wfpNewMeta, wfpSyncPayment } from "@/lib/payments/wayforpay";

export type DbPaymentProvider = "mock" | "wayforpay" | "monobank_test" | "monobank";

/** Під яким провайдером платежі записуються в базу за поточних налаштувань. */
export function currentDbProvider(): DbPaymentProvider {
  return serverEnv().PAYMENT_PROVIDER;
}

/** Звіряє статус платежу з провайдером (вебхук міг не дійти). */
export async function syncPayment(provider: string, providerRef: string): Promise<SyncResult> {
  if (provider === "wayforpay") return wfpSyncPayment(providerRef);
  if (provider === "monobank_test" || provider === "monobank") return monoSyncInvoice(providerRef);
  return "pending";
}

export type CreateInvoiceInput = { orderId: string; amountMinor: number; returnPath: string; description?: string; locale?: string };
export type Invoice = { provider: DbPaymentProvider; providerRef: string; pageUrl: string };

/**
 * Створює рахунок у поточного провайдера і запис у payments.
 * Логіка замовлення від провайдера не залежить: оплату підтверджує лише вебхук.
 */
export async function createInvoice({ orderId, amountMinor, returnPath, description, locale }: CreateInvoiceInput): Promise<Invoice> {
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

  if (env.PAYMENT_PROVIDER === "wayforpay") {
    // Наша сторінка /pay/wfp/<ref> відправляє підписану форму на сторінку оплати WayForPay.
    const providerRef = `tp_${randomToken(12)}`;
    const pageUrl = `/pay/wfp/${providerRef}`;
    const { error } = await admin.from("payments").insert({
      order_id: orderId,
      provider: "wayforpay",
      provider_ref: providerRef,
      amount_minor: amountMinor,
      status: "created",
      is_test: wfpIsTest(),
      page_url: pageUrl,
      raw_last_payload: wfpNewMeta(description ?? "Замовлення Теплопис", returnPath, locale),
    });
    if (error) throw new Error(`Не вдалося створити платіж: ${error.message}`);
    return { provider: "wayforpay", providerRef, pageUrl };
  }

  // monobank_test / monobank: рахунок на сторінці оплати банку.
  const base = env.APP_BASE_URL.replace(/\/$/, "");
  const { invoiceId, pageUrl } = await monoCreateInvoice({
    orderId,
    amountMinor,
    returnUrl: `${base}${returnPath}`,
    webhookUrl: `${base}/api/webhooks/payment/monobank`,
    description: description ?? "Замовлення Теплопис",
  });
  const { error } = await admin.from("payments").insert({
    order_id: orderId,
    provider: env.PAYMENT_PROVIDER,
    provider_ref: invoiceId,
    amount_minor: amountMinor,
    status: "created",
    is_test: env.PAYMENT_PROVIDER === "monobank_test",
    page_url: pageUrl,
  });
  if (error) throw new Error(`Не вдалося зберегти платіж: ${error.message}`);
  return { provider: env.PAYMENT_PROVIDER, providerRef: invoiceId, pageUrl };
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
