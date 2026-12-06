import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { OrderWizard } from "@/components/order/order-wizard";
import { loadOrderCatalog } from "@/lib/catalog";

export const metadata: Metadata = { title: "Замовлення листівки" };

/** Пряме замовлення без партнера (B2C). */
export default function DirectOrderPage() {
  return (
    <Suspense fallback={null}>
      <DirectOrder />
    </Suspense>
  );
}

async function DirectOrder() {
  await connection();
  const catalog = await loadOrderCatalog();
  return <OrderWizard partner={null} {...catalog} />;
}
