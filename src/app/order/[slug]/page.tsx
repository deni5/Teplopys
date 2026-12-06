import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { OrderWizard } from "@/components/order/order-wizard";
import { loadOrderCatalog, loadOrderPartner } from "@/lib/catalog";

export const metadata: Metadata = { title: "Замовлення листівки", robots: { index: false } };

export default function OrderPage(props: PageProps<"/order/[slug]">) {
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <PartnerOrder {...props} />
    </Suspense>
  );
}

async function PartnerOrder({ params, searchParams }: PageProps<"/order/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const partner = await loadOrderPartner(slug);
  if (!partner) notFound();
  const catalog = await loadOrderCatalog();
  const qr = typeof sp.qr === "string" && /^[A-Za-z0-9]{4,16}$/.test(sp.qr) ? sp.qr : undefined;
  return <OrderWizard partner={partner} qrCode={qr} {...catalog} />;
}

function WizardSkeleton() {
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
