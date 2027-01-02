"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/app/admin/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uah = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
};
const pct = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").trim().replace(",", ".") || 0);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};

const terms = z.object({
  partner_kind: z.enum(["merchant", "platform"]),
  settlement_model: z.enum(["we_sell", "platform_sells"]),
  revenue_share_bp: z.number().int().min(0).max(5000),
  commission_hold_days: z.number().int().min(0).max(90),
  legal_form: z.enum(["", "fop", "tov"]),
  contract_number: z.string().max(60),
  contract_date: z.union([z.literal(""), z.iso.date()]),
  widget_domains: z.array(z.string().max(253)).max(20),
});

/** Умови партнера: тип, модель розрахунків, базова ставка, утримання, договір, домени віджета. */
export async function updatePartnerTerms(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const partnerId = String(fd.get("partnerId") ?? "");
  const parsed = terms.safeParse({
    partner_kind: fd.get("partner_kind"),
    settlement_model: fd.get("settlement_model"),
    revenue_share_bp: pct(fd.get("rate")),
    commission_hold_days: Number(fd.get("hold_days")),
    legal_form: String(fd.get("legal_form") ?? ""),
    contract_number: String(fd.get("contract_number") ?? "").trim(),
    contract_date: String(fd.get("contract_date") ?? ""),
    widget_domains: String(fd.get("widget_domains") ?? "").split(/[\s,]+/).map((d) => d.trim()).filter(Boolean),
  });
  if (!parsed.success) return { ok: false, message: "Перевірте поля: ставка 0-50%, утримання 0-90 днів, до 20 доменів" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_update_partner_terms", { p_partner_id: partnerId, p: parsed.data });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/partners/${partnerId}`);
  revalidatePath("/admin/partners");
  return { ok: true, message: "Умови збережено" };
}

const rule = z.object({
  partner_id: z.uuid(),
  channel: z.enum(["", "qr_link", "referral_link", "widget", "api", "feed", "manual"]),
  product_kind: z.enum(["", "handwritten", "shop"]),
  percent_bp: z.number().int().min(0).max(5000),
  fixed_minor: z.number().int().min(0).max(1_000_000),
  min_minor: z.number().int().min(0).nullable(),
  max_minor: z.number().int().min(0).nullable(),
  base: z.enum(["service", "total"]),
  valid_from: z.union([z.literal(""), z.iso.date()]),
  valid_to: z.union([z.literal(""), z.iso.date()]),
  comment: z.string().max(300),
});

/** Нове правило комісії. Діє на замовлення, оформлені після його початку; старі зберігають свою ставку. */
export async function addCommissionRule(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = rule.safeParse({
    partner_id: fd.get("partnerId"),
    channel: String(fd.get("channel") ?? ""),
    product_kind: String(fd.get("product_kind") ?? ""),
    percent_bp: pct(fd.get("percent")),
    fixed_minor: uah(fd.get("fixed")) ?? 0,
    min_minor: uah(fd.get("min")),
    max_minor: uah(fd.get("max")),
    base: fd.get("base"),
    valid_from: String(fd.get("valid_from") ?? ""),
    valid_to: String(fd.get("valid_to") ?? ""),
    comment: String(fd.get("comment") ?? "").trim(),
  });
  if (!parsed.success) return { ok: false, message: "Перевірте поля правила: відсоток 0-50, суми в гривнях" };
  const d = parsed.data;
  if (d.percent_bp === 0 && d.fixed_minor === 0 && !d.comment) return { ok: false, message: "Нульова комісія: поясніть у коментарі" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_add_commission_rule", { p: d });
  if (error) return { ok: false, message: error.message.includes("chk_rule") ? "Перевірте період і мінімум/максимум" : error.message };
  revalidatePath(`/admin/partners/${d.partner_id}`);
  return { ok: true, message: "Правило додано" };
}

export async function disableCommissionRule(fd: FormData) {
  const id = z.uuid().safeParse(fd.get("ruleId"));
  const partnerId = String(fd.get("partnerId") ?? "");
  if (!id.success) return;
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("admin_disable_commission_rule", { p_rule_id: id.data });
  revalidatePath(`/admin/partners/${partnerId}`);
}
