import { Suspense } from "react";
import type { Metadata } from "next";
import { DirectOrder, WizardSkeleton } from "@/components/order/order-pages";

export const metadata: Metadata = { title: "Замовлення листівки" };

export default function DirectOrderPage({ searchParams }: PageProps<"/order">) {
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <DirectOrder locale="uk" searchParams={searchParams} />
    </Suspense>
  );
}
