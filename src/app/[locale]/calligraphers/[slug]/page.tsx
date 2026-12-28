import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CalligrapherView, calligrapherMetadata } from "@/components/site/calligrapher-view";
import { isLocale, PREFIXED_LOCALES } from "@/i18n";
import { CALLIGRAPHERS, calligrapherBySlug } from "@/lib/calligraphers-public";

export function generateStaticParams() {
  return PREFIXED_LOCALES.flatMap((locale) => CALLIGRAPHERS.map((c) => ({ locale, slug: c.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/calligraphers/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  return isLocale(locale) ? calligrapherMetadata(slug, locale) : {};
}

export default async function LocaleCalligrapherPage({ params }: PageProps<"/[locale]/calligraphers/[slug]">) {
  const { locale, slug } = await params;
  const c = calligrapherBySlug(slug);
  if (!isLocale(locale) || locale === "uk" || !c) notFound();
  return <CalligrapherView c={c} locale={locale} />;
}
