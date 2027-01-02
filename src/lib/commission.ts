import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const CHANNEL_LABEL: Record<string, string> = {
  qr_link: "QR-код",
  referral_link: "Посилання",
  widget: "Віджет",
  api: "API",
  feed: "Фід",
  manual: "Вручну",
  direct_b2c: "Напряму",
  integration: "Інтеграція",
  excel_import: "Імпорт",
  shop: "Магазин",
};

export const COMMISSION_STATE_LABEL: Record<string, string> = {
  awaiting_payment: "Чекає оплати",
  held: "Утримується",
  available: "До виплати",
  reversed: "Сторновано",
  paid_out: "Виплачено",
};

export const COMMISSION_STATE_VARIANT: Record<string, "default" | "accent" | "success" | "warning" | "destructive" | "outline"> = {
  awaiting_payment: "outline",
  held: "warning",
  available: "success",
  reversed: "destructive",
  paid_out: "default",
};

export const SETTLEMENT_LABEL: Record<string, string> = {
  we_sell: "Модель А: покупець платить Теплопису, комісію виплачуємо вам щомісяця за актом",
  platform_sells: "Модель Б: покупець платить вам, ви утримуєте комісію і перераховуєте решту Теплопису",
};

export const BASE_LABEL: Record<string, string> = { service: "від суми послуги", total: "від повної суми" };

export type CommissionFilter = { month?: string; state?: string };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function parseFilter(sp: Record<string, string | string[] | undefined>): CommissionFilter {
  const month = typeof sp.month === "string" && MONTH.test(sp.month) ? sp.month : undefined;
  const state = typeof sp.state === "string" && sp.state in COMMISSION_STATE_LABEL ? sp.state : undefined;
  return { month, state };
}

/** Місяць замовлення за київським часом: «2027-01». */
export const kyivMonth = (iso: string) =>
  new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso)).slice(0, 7);

export const monthLabel = (ym: string) =>
  new Intl.DateTimeFormat("uk-UA", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-15T12:00:00Z`));

/** Останні 12 місяців для фільтра, від поточного. */
export function recentMonths(now = new Date()) {
  const out: string[] = [];
  const cur = kyivMonth(now.toISOString());
  let [y, m] = cur.split("-").map(Number);
  for (let i = 0; i < 12; i++) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (m === 0) { m = 12; y -= 1; }
  }
  return out;
}

/** Замовлення з комісією поточного партнера (RLS обмежує своїм партнером). */
export async function loadCommissionRows(filter: CommissionFilter) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("partner_commission_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error(error.message);
  return (data ?? []).filter(
    (r) => (!filter.month || kyivMonth(r.created_at!) === filter.month) && (!filter.state || r.commission_state === filter.state),
  );
}

export type CommissionRow = Awaited<ReturnType<typeof loadCommissionRows>>[number];

/** Суми за станами окремо для бойових і тестових замовлень. */
export function summarize(rows: CommissionRow[]) {
  const empty = () => ({ awaiting_payment: 0, held: 0, available: 0, reversed: 0, paid_out: 0 } as Record<string, number>);
  const live = empty();
  const test = empty();
  for (const r of rows) {
    const bucket = r.is_sandbox ? test : live;
    bucket[r.commission_state!] = (bucket[r.commission_state!] ?? 0) + (r.partner_commission_minor ?? 0);
  }
  return { live, test, hasTest: rows.some((r) => r.is_sandbox) };
}
