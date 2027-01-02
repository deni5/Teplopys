import "server-only";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Партнер поточного мерчанта (через RLS бачить лише свого). */
export async function myPartner() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("partners")
    .select("id, company_name, slug, verification_status, revenue_share_bp, billing_model, partner_kind, settlement_model, commission_hold_days")
    .maybeSingle();
  return data;
}

/** Базова адреса сайту для посилань і QR-кодів (за поточним запитом). */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || /^\d/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export const PARTNER_STATUS_LABEL: Record<string, string> = {
  sandbox_only: "Тестовий режим",
  pending_kyc: "Перевірка реквізитів",
  verified: "Активний",
  suspended: "Призупинено",
};
