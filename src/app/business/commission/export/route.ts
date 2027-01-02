import { NextResponse, type NextRequest } from "next/server";
import { currentAppUser } from "@/lib/auth";
import { CHANNEL_LABEL, COMMISSION_STATE_LABEL, loadCommissionRows, parseFilter } from "@/lib/commission";
import { ORDER_STATUS_LABEL } from "@/lib/status";

const money = (minor: number | null) => ((minor ?? 0) / 100).toFixed(2).replace(".", ",");
const date = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("uk-UA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso)) : "";
/** Екранування для CSV; формули на початку клітинки нейтралізуємо. */
const cell = (v: string | number | null | undefined) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Звіт партнера про комісію для звірки: CSV з роздільником «;» (відкривається в Excel). */
export async function GET(request: NextRequest) {
  const user = await currentAppUser();
  if (!user || user.role !== "merchant" || user.merchant_subrole !== "owner") {
    return new NextResponse("Доступ лише для власника кабінету", { status: 403 });
  }
  const filter = parseFilter(Object.fromEntries(request.nextUrl.searchParams.entries()));
  const rows = await loadCommissionRows(filter);

  const head = ["Номер", "Дата", "Канал", "Суб-ідентифікатор", "Кампанія", "Зовнішній номер", "Статус замовлення", "Тест",
    "Сума, грн", "База, грн", "Ставка, %", "Фіксована частина, грн", "Комісія, грн", "Стан комісії", "Доступна з"];
  const lines = rows.map((r) =>
    [
      r.order_number, date(r.created_at), CHANNEL_LABEL[r.source_channel!] ?? r.source_channel, r.partner_sub_id, r.campaign,
      r.external_order_id, ORDER_STATUS_LABEL[r.status!] ?? r.status, r.is_sandbox ? "так" : "ні",
      money(r.total_minor), money(r.commission_base_minor), ((r.commission_rate_bp ?? 0) / 100).toString().replace(".", ","),
      money(r.commission_fixed_minor), money(r.partner_commission_minor), COMMISSION_STATE_LABEL[r.commission_state!], date(r.commission_available_at),
    ].map(cell).join(";"),
  );
  const body = "\uFEFF" + [head.join(";"), ...lines].join("\r\n");
  const name = `teplopys-commission${filter.month ? `-${filter.month}` : ""}.csv`;
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
