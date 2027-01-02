import "server-only";
import { cookies } from "next/headers";
import { isTestMode } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Реферальне посилання партнера: /r/<slug>?sub=<магазин>&c=<кампанія>&to=/order
 * Кука живе 30 днів, діє правило «останній перехід». Сторінка партнера і QR мають пріоритет над кукою.
 */
export const REF_COOKIE = "tp_ref";
export const REF_DAYS = 30;

const SLUG = /^[a-z0-9][a-z0-9-]{1,62}$/;
const TAG = /^[A-Za-z0-9_.-]{1,64}$/;

export type Referral = { slug: string; sub?: string; campaign?: string; at: number };

export const cleanSlug = (v: string | null | undefined) => (v && SLUG.test(v) ? v : undefined);
export const cleanTag = (v: string | null | undefined) => (v && TAG.test(v) ? v : undefined);

export function encodeReferral(r: Referral) {
  return Buffer.from(JSON.stringify(r)).toString("base64url");
}

export function decodeReferral(raw: string | undefined): Referral | null {
  if (!raw || raw.length > 600) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<Referral>;
    const slug = cleanSlug(v.slug);
    if (!slug || typeof v.at !== "number" || Date.now() - v.at > REF_DAYS * 86_400_000) return null;
    return { slug, sub: cleanTag(v.sub), campaign: cleanTag(v.campaign), at: v.at };
  } catch {
    return null;
  }
}

/** Партнер, до якого можна віднести перехід. Тестовий партнер - лише в тестовому режимі сайту. */
export async function referralPartnerOk(slug: string) {
  const admin = createSupabaseAdminClient();
  const { data } = await admin.rpc("order_page_partner", { p_slug: slug });
  const p = data?.[0];
  if (!p) return null;
  if (p.is_sandbox && !isTestMode()) return null;
  return p;
}

/**
 * Атрибуція для оформлення замовлення.
 * Якщо покупець на сторінці партнера (partnerSlug), канал визначає вона; з куки беремо лише sub і кампанію того ж партнера.
 * Якщо партнера в запиті немає, діє реферальна кука.
 */
export async function resolveAttribution(partnerSlug: string | undefined, hasQr = false) {
  const ref = decodeReferral((await cookies()).get(REF_COOKIE)?.value);
  if (partnerSlug) {
    return ref?.slug === partnerSlug ? { partnerSlug, sub: ref.sub, campaign: ref.campaign } : { partnerSlug };
  }
  // QR-кампанія самого Теплопису (без партнера) теж важливіша за куку.
  if (!hasQr && ref && (await referralPartnerOk(ref.slug))) return { partnerSlug: ref.slug, sub: ref.sub, campaign: ref.campaign };
  return { partnerSlug: undefined };
}
