import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { currentAppUser } from "@/lib/auth";
import { PARTNER_STATUS_LABEL, myPartner, siteOrigin } from "@/lib/merchant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatUah } from "@/lib/utils";

export default function BusinessHome() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const [partner, user, origin] = await Promise.all([myPartner(), currentAppUser(), siteOrigin()]);
  if (!partner) return <p className="text-destructive">Партнера не знайдено.</p>;
  const supabase = await createSupabaseServerClient();
  const isOwner = user?.merchant_subrole === "owner";

  const [{ data: orders }, { data: qr }, ledger] = await Promise.all([
    supabase.from("orders").select("status, total_minor"),
    supabase.from("partner_qr_links").select("scans_count"),
    isOwner
      ? supabase.from("ledger_entries").select("amount_minor, is_test").eq("account_type", "partner")
      : Promise.resolve({ data: null }),
  ]);

  const list = orders ?? [];
  const paid = list.filter((o) => !["new", "cancelled"].includes(o.status));
  const inWork = list.filter((o) => ["paid", "assigned", "in_progress", "qa_review", "photo_ready", "ready_to_ship"].includes(o.status)).length;
  const done = list.filter((o) => ["shipped", "delivered"].includes(o.status)).length;
  const scans = (qr ?? []).reduce((s, q) => s + q.scans_count, 0);
  const commission = (ledger.data ?? []).reduce((s, l) => s + Number(l.amount_minor), 0);
  const orderUrl = `${origin}/order/${partner.slug}`;
  const refUrl = `${origin}/r/${partner.slug}`;

  const stats = [
    { label: "Оплачених замовлень", value: String(paid.length) },
    { label: "У роботі", value: String(inWork) },
    { label: "Відправлено і доставлено", value: String(done) },
    { label: "Сканувань QR", value: String(scans) },
    ...(isOwner ? [{ label: "Комісія з урахуванням сторнувань", value: formatUah(commission) }] : []),
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">{partner.company_name}</h1>
          <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant={partner.verification_status === "verified" ? "success" : "warning"}>
              {PARTNER_STATUS_LABEL[partner.verification_status]}
            </Badge>
            {isOwner && <span>Комісія {partner.revenue_share_bp / 100}% з кожної листівки</span>}
          </div>
        </div>
        <Button asChild variant="outline">
          <a href={orderUrl} target="_blank" rel="noopener">
            Ваша сторінка замовлення <ExternalLink />
          </a>
        </Button>
      </div>

      {partner.verification_status === "sandbox_only" && (
        <p className="rounded-xl border border-dashed border-warning bg-warning/10 px-5 py-4 text-sm">
          Кабінет у тестовому режимі: замовлення позначаються як тестові і не передаються каліграфам. Бойовий режим вмикає
          команда Теплопису після перевірки реквізитів.
        </p>
      )}

      <dl className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="bg-card p-5">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="mt-2 text-2xl font-semibold tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>

      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-medium">Реферальне посилання</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Поставте його на сайті, у розсилці чи соцмережах. Покупець, який перейшов за ним, закріплюється за вами на 30 днів, навіть якщо
          оформить замовлення пізніше. Якщо він перейде за посиланням іншого партнера, зарахується останній перехід.
        </p>
        <input
          readOnly
          value={refUrl}
          aria-label="Реферальне посилання"
          className="mt-4 h-10 w-full max-w-xl rounded-lg border border-input bg-background px-3 font-mono text-sm"
        />
        <p className="mt-3 text-sm text-muted-foreground">
          Щоб бачити, звідки прийшло замовлення, додайте мітки: <code className="font-mono text-xs">{refUrl}?sub=kyiv-shop&amp;c=valentine</code>.
          Параметр <code className="font-mono text-xs">sub</code> означає магазин або розділ сайту, <code className="font-mono text-xs">c</code> означає кампанію,
          <code className="font-mono text-xs"> to=/order</code> веде одразу на оформлення. Мітки видно у звіті про комісію.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/business/orders" className="group rounded-xl border bg-card p-6 transition-colors hover:border-foreground/30">
          <p className="font-medium">Замовлення</p>
          <p className="mt-1 text-sm text-muted-foreground">Статуси, фото готових листівок і номери ТТН.</p>
          <ArrowRight className="mt-4 size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Link href="/business/qr" className="group rounded-xl border bg-card p-6 transition-colors hover:border-foreground/30">
          <p className="font-medium">QR-коди</p>
          <p className="mt-1 text-sm text-muted-foreground">Коди для каси, вітрини і посилок зі статистикою сканувань.</p>
          <ArrowRight className="mt-4 size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
        {isOwner && (
          <Link href="/business/commission" className="group rounded-xl border bg-card p-6 transition-colors hover:border-foreground/30">
            <p className="font-medium">Комісія</p>
            <p className="mt-1 text-sm text-muted-foreground">Нарахування за кожним замовленням, суми до виплати і звіт для звірки.</p>
            <ArrowRight className="mt-4 size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
