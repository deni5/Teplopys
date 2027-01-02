import { Suspense } from "react";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { currentAppUser } from "@/lib/auth";
import {
  BASE_LABEL,
  CHANNEL_LABEL,
  COMMISSION_STATE_LABEL,
  COMMISSION_STATE_VARIANT,
  SETTLEMENT_LABEL,
  loadCommissionRows,
  monthLabel,
  parseFilter,
  recentMonths,
  summarize,
} from "@/lib/commission";
import { myPartner } from "@/lib/merchant";
import { ORDER_STATUS_LABEL } from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatUah } from "@/lib/utils";

const day = (iso: string) => new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", timeZone: "Europe/Kyiv" }).format(new Date(iso));

export default function CommissionPage({ searchParams }: PageProps<"/business/commission">) {
  return (
    <>
      <h1 className="font-serif text-3xl">Комісія</h1>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-xl bg-muted" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/business/commission">["searchParams"] }) {
  const [user, partner, sp] = await Promise.all([currentAppUser(), myPartner(), searchParams]);
  if (!partner) return <p className="mt-6 text-destructive">Партнера не знайдено.</p>;
  if (user?.merchant_subrole !== "owner") {
    return <p className="mt-6 text-muted-foreground">Розділ комісії доступний лише власнику кабінету.</p>;
  }

  const filter = parseFilter(sp);
  const supabase = await createSupabaseServerClient();
  const [rows, allRows, { data: rules }] = await Promise.all([
    loadCommissionRows(filter),
    loadCommissionRows({}),
    supabase
      .from("commission_rules")
      .select("id, partner_id, channel, product_kind, percent_bp, fixed_minor, min_minor, max_minor, base, valid_from, valid_to")
      .eq("is_active", true)
      .eq("partner_id", partner.id)
      .order("valid_from", { ascending: false }),
  ]);
  const sum = summarize(allRows);
  const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();

  const cards = [
    { key: "held", hint: `нараховано, ${partner.commission_hold_days} дн. після доставки` },
    { key: "available", hint: "можна включити у найближчий акт" },
    { key: "paid_out", hint: "за підписаними актами" },
    { key: "reversed", hint: "скасовані й повернені замовлення" },
  ];

  return (
    <div className="mt-6 space-y-8">
      <section className="space-y-1 text-sm text-muted-foreground">
        <p>{SETTLEMENT_LABEL[partner.settlement_model]}.</p>
        <p>
          Базова ставка {partner.revenue_share_bp / 100}% від суми послуги. Комісія стає доступною до виплати через {partner.commission_hold_days} дн.
          після доставки листівки. Ставка фіксується в момент замовлення: зміна умов не впливає на вже оформлені замовлення.
        </p>
        {!!rules?.length && (
          <ul className="list-disc ps-5">
            {rules.map((r) => (
              <li key={r.id}>
                {[r.percent_bp ? `${r.percent_bp / 100}%` : null, r.fixed_minor ? formatUah(r.fixed_minor) : null].filter(Boolean).join(" + ") || "0%"}{" "}
                {BASE_LABEL[r.base]}
                {r.channel ? `, канал «${CHANNEL_LABEL[r.channel] ?? r.channel}»` : ""}
                {r.product_kind ? (r.product_kind === "shop" ? ", товари магазину" : ", рукописні листівки") : ""}
                {r.min_minor != null ? `, мінімум ${formatUah(r.min_minor)}` : ""}
                {r.max_minor != null ? `, максимум ${formatUah(r.max_minor)}` : ""}
                {`, з ${r.valid_from}`}
                {r.valid_to ? ` до ${r.valid_to}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <dl className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.key} className="bg-card p-5">
            <dt className="text-sm text-muted-foreground">{COMMISSION_STATE_LABEL[c.key]}</dt>
            <dd className="mt-2 text-2xl font-semibold tabular-nums">{formatUah(sum.live[c.key])}</dd>
            <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
          </div>
        ))}
      </dl>
      {sum.hasTest && (
        <p className="text-sm text-muted-foreground">
          Тестові замовлення не виплачуються і в суми вище не входять: утримується {formatUah(sum.test.held)}, до виплати{" "}
          {formatUah(sum.test.available)}, сторновано {formatUah(sum.test.reversed)}.
        </p>
      )}

      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <form method="get" className="flex flex-wrap items-end gap-3 text-sm">
            <label className="grid gap-1">
              <span className="text-muted-foreground">Місяць замовлення</span>
              <select name="month" defaultValue={filter.month ?? ""} className="h-9 rounded-lg border border-input bg-card px-3">
                <option value="">Усі</option>
                {recentMonths().map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="text-muted-foreground">Стан комісії</span>
              <select name="state" defaultValue={filter.state ?? ""} className="h-9 rounded-lg border border-input bg-card px-3">
                <option value="">Усі</option>
                {Object.entries(COMMISSION_STATE_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" size="sm" variant="outline">
              Показати
            </Button>
          </form>
          <Button asChild size="sm" variant="outline">
            <a href={`/business/commission/export${qs ? `?${qs}` : ""}`}>
              <Download /> Звіт CSV
            </a>
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="mt-6 text-muted-foreground">За обраними умовами замовлень з комісією немає.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">№</th>
                  <th className="px-4 py-3 font-medium">Дата</th>
                  <th className="px-4 py-3 font-medium">Канал</th>
                  <th className="px-4 py-3 font-medium">Замовлення</th>
                  <th className="px-4 py-3 text-right font-medium">Сума</th>
                  <th className="px-4 py-3 text-right font-medium">Ставка</th>
                  <th className="px-4 py-3 text-right font-medium">Комісія</th>
                  <th className="px-4 py-3 font-medium">Стан</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.order_id}>
                    <td className="px-4 py-3 font-medium tabular-nums">{r.order_number}</td>
                    <td className="px-4 py-3 text-muted-foreground">{day(r.created_at!)}</td>
                    <td className="px-4 py-3">
                      {CHANNEL_LABEL[r.source_channel!] ?? r.source_channel}
                      {(r.partner_sub_id || r.campaign) && (
                        <span className="block font-mono text-xs text-muted-foreground">{[r.partner_sub_id, r.campaign].filter(Boolean).join(" / ")}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {ORDER_STATUS_LABEL[r.status!] ?? r.status}
                      {r.is_sandbox && (
                        <Badge variant="warning" className="ms-2">
                          тест
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatUah(r.total_minor!)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {(r.commission_rate_bp ?? 0) / 100}%{r.commission_fixed_minor ? ` + ${formatUah(r.commission_fixed_minor)}` : ""}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatUah(r.partner_commission_minor!)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={COMMISSION_STATE_VARIANT[r.commission_state!]}>{COMMISSION_STATE_LABEL[r.commission_state!]}</Badge>
                      {r.commission_state === "held" && r.commission_available_at && (
                        <span className="block text-xs text-muted-foreground">з {day(r.commission_available_at)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
