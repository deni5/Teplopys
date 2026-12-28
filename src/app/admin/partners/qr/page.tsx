import { Suspense } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { PrintButton } from "@/components/admin/print-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PARTNER_STATUS_LABEL, siteOrigin } from "@/lib/merchant";
import { qrImages } from "@/lib/qr";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function PartnersQrPage() {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">QR-коди партнерів</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Головний код веде на сторінку замовлення партнера. Коди точок (каса, вітрина, коробка) рахують сканування окремо,
            а замовлення за ними приносять партнеру комісію.
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button asChild variant="ghost">
            <Link href="/admin/partners">До списку партнерів</Link>
          </Button>
          <PrintButton />
        </div>
      </div>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-xl bg-muted" />}>
        <List />
      </Suspense>
    </>
  );
}

type QrLink = { id: string; partner_id: string; short_code: string; label: string; scans_count: number; is_active: boolean };

async function List() {
  const supabase = await createSupabaseServerClient();
  const origin = await siteOrigin();
  const [{ data: partners }, { data: links }] = await Promise.all([
    supabase.from("partners").select("id, company_name, slug, verification_status, revenue_share_bp").order("company_name"),
    supabase
      .from("partner_qr_links")
      .select("id, partner_id, short_code, label, scans_count, is_active")
      .order("created_at", { ascending: true }),
  ]);

  if (!partners?.length) {
    return <p className="mt-8 text-sm text-muted-foreground">Партнерів ще немає. Вони зʼявляться тут після реєстрації в кабінеті бізнесу.</p>;
  }

  const byPartner = new Map<string, QrLink[]>();
  for (const l of (links ?? []) as QrLink[]) byPartner.set(l.partner_id, [...(byPartner.get(l.partner_id) ?? []), l]);

  const cards = await Promise.all(
    partners.map(async (p) => {
      const mainUrl = `${origin}/order/${p.slug}`;
      const points = await Promise.all(
        (byPartner.get(p.id) ?? []).map(async (l) => {
          const url = `${origin}/q/${l.short_code}`;
          return { ...l, url, ...(await qrImages(url)) };
        }),
      );
      return { ...p, mainUrl, main: await qrImages(mainUrl), points };
    }),
  );

  return (
    <div className="mt-8 space-y-6">
      {cards.map((p) => {
        const scans = p.points.reduce((s, l) => s + l.scans_count, 0);
        return (
          <section key={p.id} className="break-inside-avoid rounded-xl border bg-card p-5 print:break-after-page print:border-0">
            <div className="flex flex-wrap items-start gap-6">
              <QrTile src={p.main.png} alt={`Головний QR-код ${p.company_name}`} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">{p.company_name}</h2>
                  <Badge variant={p.verification_status === "verified" ? "success" : "warning"}>
                    {PARTNER_STATUS_LABEL[p.verification_status] ?? p.verification_status}
                  </Badge>
                </div>
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{p.mainUrl}</p>
                <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  <div>
                    <dt className="inline text-muted-foreground">Комісія: </dt>
                    <dd className="inline tabular-nums">{p.revenue_share_bp / 100}%</dd>
                  </div>
                  <div>
                    <dt className="inline text-muted-foreground">Кодів точок: </dt>
                    <dd className="inline tabular-nums">{p.points.length}</dd>
                  </div>
                  <div>
                    <dt className="inline text-muted-foreground">Сканувань: </dt>
                    <dd className="inline tabular-nums">{scans}</dd>
                  </div>
                </dl>
                <Downloads png={p.main.png} svg={p.main.svgHref} name={`teplopys-${p.slug}`} />
              </div>
            </div>

            {p.points.length > 0 && (
              <ul className="mt-6 grid gap-3 border-t pt-5 sm:grid-cols-2 xl:grid-cols-3">
                {p.points.map((l) => (
                  <li key={l.id} className={`flex gap-4 rounded-lg border p-3 ${l.is_active ? "" : "opacity-50"}`}>
                    <QrTile src={l.png} alt={`QR-код «${l.label}»`} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{l.label}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">/q/{l.short_code}</p>
                      <p className="mt-1 text-sm">
                        Сканувань: <span className="font-semibold tabular-nums">{l.scans_count}</span>
                        {!l.is_active && <span className="text-muted-foreground">, вимкнено</span>}
                      </p>
                      <Downloads png={l.png} svg={l.svgHref} name={`teplopys-${p.slug}-${l.short_code}`} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function QrTile({ src, alt, size }: { src: string; alt: string; size: "lg" | "sm" }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={`${size === "lg" ? "size-40" : "size-24"} shrink-0 rounded-lg border bg-white`} />;
}

function Downloads({ png, svg, name }: { png: string; svg: string; name: string }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2 print:hidden">
      <Button asChild size="sm" variant="outline">
        <a href={png} download={`${name}.png`}>
          <Download /> PNG
        </a>
      </Button>
      <Button asChild size="sm" variant="outline">
        <a href={svg} download={`${name}.svg`}>
          <Download /> SVG
        </a>
      </Button>
    </div>
  );
}
