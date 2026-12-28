import { notFound } from "next/navigation";
import { connection } from "next/server";
import { OrderWizard } from "@/components/order/order-wizard";
import type { Locale } from "@/i18n";
import { loadOrderCatalog, loadOrderPartner } from "@/lib/catalog";

type SP = Record<string, string | string[] | undefined>;
const design = (sp: SP) => (typeof sp.design === "string" && /^[a-z0-9-]{2,40}$/.test(sp.design) ? sp.design : undefined);

/** Пряме замовлення без партнера (B2C). */
export async function DirectOrder({ locale, searchParams }: { locale: Locale; searchParams: Promise<SP> }) {
  await connection();
  const [catalog, sp] = await Promise.all([loadOrderCatalog(), searchParams]);
  return <OrderWizard locale={locale} partner={null} initialDesign={design(sp)} {...catalog} />;
}

/** Замовлення через партнера (сторінка /order/<slug>, QR-коди). */
export async function PartnerOrder({ locale, slug, searchParams }: { locale: Locale; slug: string; searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const partner = await loadOrderPartner(slug);
  if (!partner) notFound();
  const catalog = await loadOrderCatalog();
  const qr = typeof sp.qr === "string" && /^[A-Za-z0-9]{4,16}$/.test(sp.qr) ? sp.qr : undefined;
  return <OrderWizard locale={locale} partner={partner} qrCode={qr} initialDesign={design(sp)} {...catalog} />;
}

export function WizardSkeleton() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-6">
      <div className="h-6 w-24 animate-pulse rounded bg-muted" />
      <div className="mt-8 h-1 animate-pulse rounded bg-muted" />
      <div className="mt-10 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
