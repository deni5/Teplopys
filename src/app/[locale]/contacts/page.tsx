import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ContactView, contactMetadata } from "@/components/site/contact-view";
import { isLocale } from "@/i18n";

export async function generateMetadata({ params }: PageProps<"/[locale]/contacts">): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? contactMetadata(locale) : {};
}

export default async function LocaleContactsPage({ params }: PageProps<"/[locale]/contacts">) {
  const { locale } = await params;
  if (!isLocale(locale) || locale === "uk") notFound();
  return <ContactView locale={locale} />;
}
