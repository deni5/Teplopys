import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CommissionRuleForm, PartnerTermsForm } from "@/components/admin/partner-terms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BASE_LABEL, CHANNEL_LABEL, COMMISSION_STATE_LABEL, COMMISSION_STATE_VARIANT } from "@/lib/commission";
import { PARTNER_STATUS_LABEL } from "@/lib/merchant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatUah } from "@/lib/utils";
import { disableCommissionRule } from "./actions";

const day = (iso: string) => new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Kyiv" }).format(new Date(iso));

export default function AdminPartnerPage({ params }: PageProps<"/admin/partners/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: { params: PageProps<"/admin/partners/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const [{ data: p }, { data: rules }, { data: rows }] = await Promise.all([
    supabase
      .from("partners")
      .select("id, company_name, slug, verification_status, revenue_share_bp, billing_model, partner_kind, settlement_model, commission_hold_days, legal_form, contract_number, contract_date, widget_domains, contact_email")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("commission_rules").select("*").or(`partner_id.eq.${id},partner_id.is.null`).order("is_active", { ascending: false }).order("valid_from", { ascending: false }),
    supabase.from("partner_commission_orders").select("*").eq("partner_id", id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (!p) notFound();

  const totals: Record<string, number> = {};
  for (const r of rows ?? []) if (!r.is_sandbox) totals[r.commission_state!] = (totals[r.commission_state!] ?? 0) + (r.partner_commission_minor ?? 0);

  return (
    <div className="space-y-10">
      <div>
        <Link href="/admin/partners" className="text-sm text-muted-foreground hover:text-foreground">
          Партнери
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">{p.company_name}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="font-mono">/r/{p.slug}</span>
          <Badge variant={p.verification_status === "verified" ? "success" : "warning"}>{PARTNER_STATUS_LABEL[p.verification_status]}</Badge>
          <Badge variant="outline">{p.partner_kind === "platform" ? "Платформа" : "Магазин"}</Badge>
          {p.billing_model !== "revenue_share" && <span>Модель оплати без комісії ({p.billing_model})</span>}
        </p>
      </div>

      <section>
        <h2 className="text-lg font-semibold">Умови</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Базова ставка діє, коли немає окремого правила. Зміна умов не впливає на вже оформлені замовлення: ставка фіксується в кожному замовленні.
        </p>
        <div className="mt-4 rounded-xl border bg-card p-5">
          <PartnerTermsForm p={{ ...p, widget_domains: p.widget_domains ?? [] }} />
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Правила комісії</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Діє найконкретніше правило: для цього партнера важливіше за загальне, з каналом важливіше за «будь-який», новіше важливіше за старіше.
        </p>
        {!!rules?.length && (
          <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Для кого</th>
                  <th className="px-4 py-3 font-medium">Умова</th>
                  <th className="px-4 py-3 font-medium">Комісія</th>
                  <th className="px-4 py-3 font-medium">Період</th>
                  <th className="px-4 py-3 font-medium">Коментар</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {rules.map((r) => (
                  <tr key={r.id} className={r.is_active ? "" : "text-muted-foreground line-through"}>
                    <td className="px-4 py-3">{r.partner_id ? "Цей партнер" : "Усі партнери"}</td>
                    <td className="px-4 py-3">
                      {r.channel ? CHANNEL_LABEL[r.channel] ?? r.channel : "Будь-який канал"}
                      {r.product_kind ? (r.product_kind === "shop" ? ", магазин" : ", листівки") : ""}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {r.percent_bp / 100}%{r.fixed_minor ? ` + ${formatUah(r.fixed_minor)}` : ""} {BASE_LABEL[r.base]}
                      {r.min_minor != null && <span className="block text-xs">мін. {formatUah(r.min_minor)}</span>}
                      {r.max_minor != null && <span className="block text-xs">макс. {formatUah(r.max_minor)}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      з {r.valid_from}
                      {r.valid_to ? ` до ${r.valid_to}` : ""}
                    </td>
                    <td className="px-4 py-3 text-xs">{r.comment}</td>
                    <td className="px-4 py-3 text-right">
                      {r.is_active && r.partner_id && (
                        <form action={disableCommissionRule}>
                          <input type="hidden" name="ruleId" value={r.id} />
                          <input type="hidden" name="partnerId" value={p.id} />
                          <Button type="submit" size="sm" variant="ghost">
                            Вимкнути
                          </Button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 rounded-xl border bg-card p-5">
          <CommissionRuleForm partnerId={p.id} />
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Нарахування</h2>
        <dl className="mt-4 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-5">
          {Object.keys(COMMISSION_STATE_LABEL).map((k) => (
            <div key={k} className="bg-card p-4">
              <dt className="text-sm text-muted-foreground">{COMMISSION_STATE_LABEL[k]}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{formatUah(totals[k] ?? 0)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">Без тестових замовлень. Нижче останні 100 замовлень разом із тестовими.</p>
        {!!rows?.length && (
          <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">№</th>
                  <th className="px-4 py-3 font-medium">Дата</th>
                  <th className="px-4 py-3 font-medium">Канал</th>
                  <th className="px-4 py-3 text-right font-medium">Сума</th>
                  <th className="px-4 py-3 text-right font-medium">Комісія</th>
                  <th className="px-4 py-3 font-medium">Стан</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.order_id}>
                    <td className="px-4 py-3 tabular-nums">
                      {r.order_number}
                      {r.is_sandbox && <Badge variant="warning" className="ms-2">тест</Badge>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{day(r.created_at!)}</td>
                    <td className="px-4 py-3">
                      {CHANNEL_LABEL[r.source_channel!] ?? r.source_channel}
                      {(r.partner_sub_id || r.campaign) && <span className="block font-mono text-xs text-muted-foreground">{[r.partner_sub_id, r.campaign].filter(Boolean).join(" / ")}</span>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatUah(r.total_minor!)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatUah(r.partner_commission_minor!)}
                      <span className="block text-xs text-muted-foreground">{(r.commission_rate_bp ?? 0) / 100}%</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={COMMISSION_STATE_VARIANT[r.commission_state!]}>{COMMISSION_STATE_LABEL[r.commission_state!]}</Badge>
                      {r.commission_state === "held" && r.commission_available_at && <span className="block text-xs text-muted-foreground">з {day(r.commission_available_at)}</span>}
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
