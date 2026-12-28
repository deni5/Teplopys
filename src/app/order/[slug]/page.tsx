import { Suspense } from "react";
import type { Metadata } from "next";
import { PartnerOrder, WizardSkeleton } from "@/components/order/order-pages";

export const metadata: Metadata = { title: "Замовлення листівки", robots: { index: false } };

export default function OrderPage({ params, searchParams }: PageProps<"/order/[slug]">) {
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <Slugged params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Slugged({ params, searchParams }: PageProps<"/order/[slug]">) {
  const { slug } = await params;
  return <PartnerOrder locale="uk" slug={slug} searchParams={searchParams} />;
}
