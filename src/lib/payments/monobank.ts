import "server-only";
import { createVerify } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { SyncResult } from "@/lib/payments/types";
import { scheduleNotificationForPayment } from "@/lib/notify/telegram";

/**
 * Інтернет-еквайринг monobank (plata by mono).
 * Документація: https://api.monobank.ua/docs/acquiring.html
 *
 * Тестовий і бойовий режими відрізняються лише токеном (MONOBANK_TOKEN):
 * PAYMENT_PROVIDER=monobank_test - тестовий токен, платежі is_test;
 * PAYMENT_PROVIDER=monobank - бойовий токен.
 *
 * Статус оплати не береться з тіла вебхука: після перевірки підпису сервер
 * запитує актуальний статус рахунку в API. Так порядок і повтори вебхуків не важливі.
 */

const API = "https://api.monobank.ua";

type MonoProvider = "monobank_test" | "monobank";

function config(): { token: string; provider: MonoProvider } {
  const env = serverEnv();
  if ((env.PAYMENT_PROVIDER !== "monobank_test" && env.PAYMENT_PROVIDER !== "monobank") || !env.MONOBANK_TOKEN) {
    throw new Error("monobank не налаштовано");
  }
  return { token: env.MONOBANK_TOKEN, provider: env.PAYMENT_PROVIDER };
}

async function monoFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { token } = config();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "X-Token": token, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok) {
    // Тіло помилки monobank не містить токена; виводимо лише код і повідомлення.
    let message = text.slice(0, 200);
    try {
      const j = JSON.parse(text) as { errCode?: string; errText?: string };
      message = `${j.errCode ?? ""} ${j.errText ?? ""}`.trim();
    } catch {}
    throw new Error(`monobank ${path}: HTTP ${res.status} ${message}`);
  }
  return JSON.parse(text) as T;
}

export type MonoInvoiceInput = {
  orderId: string;
  amountMinor: number;
  returnUrl: string;
  webhookUrl: string;
  description: string;
};

/** Створює рахунок. Повертає invoiceId і адресу сторінки оплати банку. */
export async function monoCreateInvoice(input: MonoInvoiceInput) {
  return monoFetch<{ invoiceId: string; pageUrl: string }>("/api/merchant/invoice/create", {
    method: "POST",
    body: JSON.stringify({
      amount: input.amountMinor,
      ccy: 980,
      redirectUrl: input.returnUrl,
      webHookUrl: input.webhookUrl,
      // 30 хвилин: стільки ж система тримає день у графіку каліграфа за неоплаченим замовленням.
      validity: 1800,
      paymentType: "debit",
      merchantPaymInfo: {
        reference: input.orderId,
        destination: input.description,
      },
    }),
  });
}

export type MonoInvoiceStatus = {
  invoiceId: string;
  status: "created" | "processing" | "hold" | "success" | "failure" | "reversed" | "expired";
  amount: number;
  finalAmount?: number;
  failureReason?: string;
  modifiedDate?: string;
};

export async function monoInvoiceStatus(invoiceId: string) {
  return monoFetch<MonoInvoiceStatus>(`/api/merchant/invoice/status?invoiceId=${encodeURIComponent(invoiceId)}`);
}

// ---------- Перевірка підпису вебхука (ECDSA, SHA-256) ----------

let cachedPubKey: string | null = null;

async function pubKeyPem(force = false) {
  if (!cachedPubKey || force) {
    const { key } = await monoFetch<{ key: string }>("/api/merchant/pubkey");
    cachedPubKey = Buffer.from(key, "base64").toString("utf8");
  }
  return cachedPubKey;
}

function verifyWith(pem: string, raw: string, signatureB64: string) {
  try {
    const v = createVerify("SHA256");
    v.update(raw);
    v.end();
    return v.verify(pem, Buffer.from(signatureB64, "base64"));
  } catch {
    return false;
  }
}

/** true, якщо X-Sign відповідає тілу запиту. Ключ кешується; при невдачі запитується заново (банк міг його змінити). */
export async function monoVerifySignature(raw: string, signatureB64: string) {
  if (!signatureB64) return false;
  if (verifyWith(await pubKeyPem(), raw, signatureB64)) return true;
  return verifyWith(await pubKeyPem(true), raw, signatureB64);
}

// ---------- Синхронізація статусу з базою ----------



/**
 * Запитує актуальний статус рахунку і записує його в базу через ідемпотентні функції.
 * Викликається вебхуком і сторінкою статусу (на випадок, якщо вебхук не дійшов).
 */
export async function monoSyncInvoice(invoiceId: string): Promise<SyncResult> {
  const { provider } = config();
  const admin = createSupabaseAdminClient();

  const { data: payment } = await admin
    .from("payments")
    .select("amount_minor, status")
    .eq("provider", provider)
    .eq("provider_ref", invoiceId)
    .maybeSingle();
  if (!payment) return "not_found";
  if (payment.status === "success") return "paid";

  const st = await monoInvoiceStatus(invoiceId);
  const payload = { invoiceId: st.invoiceId, status: st.status, amount: st.amount, finalAmount: st.finalAmount, modifiedDate: st.modifiedDate, failureReason: st.failureReason };

  if (st.status === "success") {
    const paid = st.finalAmount ?? st.amount;
    if (paid !== payment.amount_minor) {
      console.error("monobank amount mismatch", invoiceId, paid, payment.amount_minor);
      return "amount_mismatch";
    }
    const { data: res, error } = await admin.rpc("record_payment_success", { p_provider: provider, p_provider_ref: invoiceId, p_payload: payload });
    if (error) throw new Error(`record_payment_success: ${error.message}`);
    if (res === "processed") await scheduleNotificationForPayment(provider, invoiceId);
    return "paid";
  }

  if (st.status === "failure" || st.status === "expired" || st.status === "reversed") {
    const { error } = await admin.rpc("record_payment_failure", {
      p_provider: provider,
      p_provider_ref: invoiceId,
      p_status: st.status === "expired" ? "expired" : "failure",
      p_reason: st.failureReason ?? (st.status === "expired" ? "Час на оплату минув" : "Оплату не проведено"),
      p_payload: payload,
    });
    if (error) throw new Error(`record_payment_failure: ${error.message}`);
    return "failed";
  }

  return "pending";
}
