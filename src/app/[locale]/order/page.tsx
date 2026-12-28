import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DirectOrder, WizardSkeleton } from "@/components/order/order-pages";
import { getDict, isLocale } from "@/i18n";

export async function generateMetadata({ params }: PageProps<"/[locale]/order">): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).order.metaTitle } : {};
}

export default function LocaleOrderPage({ params, searchParams }: PageProps<"/[locale]/order">) {
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <Inner params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Inner({ params, searchParams }: PageProps<"/[locale]/order">) {
  const { locale } = await params;
  if (!isLocale(locale) || locale === "uk") notFound();
  return <DirectOrder locale={locale} searchParams={searchParams} />;
}
