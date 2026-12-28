import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv, WAYFORPAY_TEST_MERCHANT } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { SyncResult } from "@/lib/payments/types";
import { scheduleNotificationForPayment } from "@/lib/notify/telegram";

/**
 * Інтернет-еквайринг WayForPay. Документація: https://wiki.wayforpay.com
 *
 * Тестовий режим - публічний тестовий магазин test_merch_n1 (без реєстрації),
 * бойовий - власний магазин ФОП (рахунок у будь-якому банку).
 *
 * Оплата: покупець переходить на нашу сторінку /pay/wfp/<ref>, яка відправляє
 * підписану форму Purchase на secure.wayforpay.com/pay. Статус оплати сервер
 * отримує на serviceUrl (підпис HMAC-MD5) і додатково звіряє запитом CHECK_STATUS.
 */

const PAY_URL = "https://secure.wayforpay.com/pay";
const API_URL = "https://api.wayforpay.com/api";
/** 30 хвилин: стільки ж система тримає день у графіку каліграфа за неоплаченим замовленням. */
const ORDER_TIMEOUT_SECONDS = 1800;

function config() {
  const env = serverEnv();
  if (env.PAYMENT_PROVIDER !== "wayforpay" || !env.WAYFORPAY_MERCHANT_ACCOUNT || !env.WAYFORPAY_SECRET_KEY) {
    throw new Error("WayForPay не налаштовано");
  }
  const base = env.APP_BASE_URL.replace(/\/$/, "");
  return {
    account: env.WAYFORPAY_MERCHANT_ACCOUNT,
    secret: env.WAYFORPAY_SECRET_KEY,
    base,
    domain: new URL(base).host,
    isTest: env.WAYFORPAY_MERCHANT_ACCOUNT === WAYFORPAY_TEST_MERCHANT,
  };
}

export const wfpIsTest = () => config().isTest;

/** HMAC-MD5 (hex) над значеннями, з'єднаними «;». */
export function wfpSign(secret: string, values: (string | number)[]) {
  return createHmac("md5", secret).update(values.map(String).join(";"), "utf8").digest("hex");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a.toLowerCase());
  const y = Buffer.from(b.toLowerCase());
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Сума в гривнях у форматі WayForPay: 350, 350.5, 350.25. */
export function wfpAmount(minor: number) {
  return Number((minor / 100).toFixed(2)).toString();
}

/** Дані, збережені під час створення платежу: з них сторінка оплати будує ту саму підписану форму. */
export type WfpPaymentMeta = { kind: "wfp_meta"; orderDate: number; productName: string; returnPath: string; language?: string };

/** Мова сторінки оплати WayForPay: UA, RU або EN. */
const WFP_LANG: Record<string, string> = { uk: "UA", ru: "RU" };

export function wfpNewMeta(productName: string, returnPath: string, locale = "uk"): WfpPaymentMeta {
  return {
    kind: "wfp_meta",
    orderDate: Math.floor(Date.now() / 1000),
    productName: productName.slice(0, 200),
    returnPath,
    language: WFP_LANG[locale] ?? "EN",
  };
}

/** Поля форми Purchase для відправки на сторінку оплати WayForPay. */
export function wfpPurchaseForm(orderReference: string, amountMinor: number, meta: WfpPaymentMeta) {
  const c = config();
  const amount = wfpAmount(amountMinor);
  const fields: Record<string, string> = {
    merchantAccount: c.account,
    merchantAuthType: "SimpleSignature",
    merchantDomainName: c.domain,
    merchantTransactionSecureType: "AUTO",
    orderReference,
    orderDate: String(meta.orderDate),
    amount,
    currency: "UAH",
    "productName[]": meta.productName,
    "productPrice[]": amount,
    "productCount[]": "1",
    orderTimeout: String(ORDER_TIMEOUT_SECONDS),
    language: meta.language ?? "UA",
    returnUrl: `${c.base}/api/payments/wayforpay/return?to=${encodeURIComponent(meta.returnPath)}`,
    serviceUrl: `${c.base}/api/webhooks/payment/wayforpay`,
  };
  fields.merchantSignature = wfpSign(c.secret, [
    c.account, c.domain, orderReference, meta.orderDate, amount, "UAH", meta.productName, "1", amount,
  ]);
  return { action: PAY_URL, fields };
}

// ---------- Вебхук (serviceUrl) ----------

export type WfpNotification = {
  merchantAccount?: string;
  orderReference?: string;
  merchantSignature?: string;
  amount?: number | string;
  currency?: string;
  authCode?: string;
  cardPan?: string;
  transactionStatus?: string;
  reasonCode?: number | string;
};

/** WayForPay надсилає JSON у тілі; деякі конфігурації - як ключ форми. Підтримуємо обидва варіанти. */
export function wfpParseBody(raw: string): WfpNotification | null {
  try {
    return JSON.parse(raw) as WfpNotification;
  } catch {
    try {
      const firstKey = [...new URLSearchParams(raw).keys()][0];
      return firstKey ? (JSON.parse(firstKey) as WfpNotification) : null;
    } catch {
      return null;
    }
  }
}

export function wfpVerifyNotification(n: WfpNotification) {
  const c = config();
  if (!n.merchantSignature || n.merchantAccount !== c.account) return false;
  const expected = wfpSign(c.secret, [
    n.merchantAccount ?? "", n.orderReference ?? "", n.amount ?? "", n.currency ?? "",
    n.authCode ?? "", n.cardPan ?? "", n.transactionStatus ?? "", n.reasonCode ?? "",
  ]);
  return safeEqual(expected, n.merchantSignature);
}

/** Відповідь, після якої WayForPay припиняє повторювати сповіщення. */
export function wfpAcceptResponse(orderReference: string) {
  const time = Math.floor(Date.now() / 1000);
  return { orderReference, status: "accept", time, signature: wfpSign(config().secret, [orderReference, "accept", time]) };
}

// ---------- Звірка статусу ----------

type WfpStatus = { transactionStatus?: string; amount?: number | string; reasonCode?: number | string; reason?: string };

async function wfpCheckStatus(orderReference: string): Promise<WfpStatus> {
  const c = config();
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transactionType: "CHECK_STATUS",
      merchantAccount: c.account,
      orderReference,
      merchantSignature: wfpSign(c.secret, [c.account, orderReference]),
      apiVersion: 1,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`WayForPay CHECK_STATUS: HTTP ${res.status}`);
  return (await res.json()) as WfpStatus;
}

/**
 * Запитує статус у WayForPay і записує його в базу через ідемпотентні функції.
 * Відмову картки не вважаємо остаточною: покупець може повторити оплату іншою карткою
 * до завершення часу на оплату. Остаточна невдача - лише Expired.
 */
export async function wfpSyncPayment(orderReference: string): Promise<SyncResult> {
  const admin = createSupabaseAdminClient();
  const { data: payment } = await admin
    .from("payments")
    .select("amount_minor, status")
    .eq("provider", "wayforpay")
    .eq("provider_ref", orderReference)
    .maybeSingle();
  if (!payment) return "not_found";
  if (payment.status === "success") return "paid";

  const st = await wfpCheckStatus(orderReference);
  const payload = { orderReference, transactionStatus: st.transactionStatus, amount: st.amount, reasonCode: st.reasonCode, reason: st.reason };

  if (st.transactionStatus === "Approved") {
    if (wfpAmount(payment.amount_minor) !== wfpAmount(Math.round(Number(st.amount) * 100))) {
      console.error("wayforpay amount mismatch", orderReference, st.amount, payment.amount_minor);
      return "amount_mismatch";
    }
    const { data: res, error } = await admin.rpc("record_payment_success", { p_provider: "wayforpay", p_provider_ref: orderReference, p_payload: payload });
    if (error) throw new Error(`record_payment_success: ${error.message}`);
    if (res === "processed") await scheduleNotificationForPayment("wayforpay", orderReference);
    return "paid";
  }

  if (st.transactionStatus === "Expired") {
    const { error } = await admin.rpc("record_payment_failure", {
      p_provider: "wayforpay",
      p_provider_ref: orderReference,
      p_status: "expired",
      p_reason: "Час на оплату минув",
      p_payload: payload,
    });
    if (error) throw new Error(`record_payment_failure: ${error.message}`);
    return "failed";
  }

  return "pending";
}
