import { notFound } from "next/navigation";
import { LocaleRoot } from "@/components/site/locale-root";
import { isLocale, PREFIXED_LOCALES } from "@/i18n";

export function generateStaticParams() {
  return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

/** Сторінки іншими мовами: /en, /ru, /de, /fr, /he. Українська - без префікса. */
export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale) || locale === "uk") notFound();
  return <LocaleRoot locale={locale}>{children}</LocaleRoot>;
}
