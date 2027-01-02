import { Suspense } from "react";
import Link from "next/link";
import { PartnerStatusForm } from "@/components/admin/small-forms";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const fmt = (iso: string) => new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Kyiv" }).format(new Date(iso));

export default function PartnersPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Партнери</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Нові партнери стартують у тестовому режимі: їхні замовлення не передаються каліграфам. Статус «Активний» вмикає бойовий режим.{" "}
        <Link href="/admin/partners/qr" className="underline underline-offset-4">
          QR-коди всіх партнерів
        </Link>
      </p>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("partners")
    .select("id, company_name, slug, contact_email, contact_phone, verification_status, revenue_share_bp, partner_kind, settlement_model, commission_hold_days, terms_accepted_at, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="mt-6 overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Партнер</th>
            <th className="px-4 py-3 font-medium">Контакти</th>
            <th className="px-4 py-3 font-medium">Комісія</th>
            <th className="px-4 py-3 font-medium">Оферта</th>
            <th className="px-4 py-3 font-medium">Статус</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {(data ?? []).map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/partners/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                  {p.company_name}
                </Link>
                {p.partner_kind === "platform" && <span className="ms-2 text-xs text-muted-foreground">платформа</span>}
                <p className="font-mono text-xs text-muted-foreground">/order/{p.slug}</p>
              </td>
              <td className="px-4 py-3 text-xs">
                {p.contact_email}
                <br />
                {p.contact_phone}
              </td>
              <td className="px-4 py-3 tabular-nums">
                {p.revenue_share_bp / 100}%
                <span className="block text-xs text-muted-foreground">
                  модель {p.settlement_model === "we_sell" ? "А" : "Б"}, утримання {p.commission_hold_days} дн.
                </span>
              </td>
              <td className="px-4 py-3 text-xs text-muted-foreground">прийнято {fmt(p.terms_accepted_at)}</td>
              <td className="px-4 py-3">
                <PartnerStatusForm partnerId={p.id} status={p.verification_status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
