import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { HomeView } from "@/components/site/home-view";
import { getDict, isLocale, lp, LOCALES } from "@/i18n";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDict(locale);
  return {
    title: t.home.metaTitle,
    description: t.home.metaDesc,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, lp(l)])) },
  };
}

export default async function LocaleHome({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale) || locale === "uk") notFound();
  return <HomeView locale={locale} />;
}
