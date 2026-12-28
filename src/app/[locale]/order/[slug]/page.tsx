import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PartnerOrder, WizardSkeleton } from "@/components/order/order-pages";
import { getDict, isLocale } from "@/i18n";

export async function generateMetadata({ params }: PageProps<"/[locale]/order/[slug]">): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).order.metaTitle, robots: { index: false } } : {};
}

export default function LocalePartnerOrderPage({ params, searchParams }: PageProps<"/[locale]/order/[slug]">) {
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <Inner params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Inner({ params, searchParams }: PageProps<"/[locale]/order/[slug]">) {
  const { locale, slug } = await params;
  if (!isLocale(locale) || locale === "uk") notFound();
  return <PartnerOrder locale={locale} slug={slug} searchParams={searchParams} />;
}
