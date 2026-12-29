import Link from "next/link";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDict, lp, LOCALE_NAMES, LOCALES, type Locale } from "@/i18n";
import { CALLIGRAPHERS } from "@/lib/calligraphers-public";

/** Перемикач мов без JavaScript: веде на ту саму сторінку іншою мовою. */
export function LanguageSwitcher({ locale, path }: { locale: Locale; path: string }) {
  const t = getDict(locale);
  return (
    <details className="group relative">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground [&::-webkit-details-marker]:hidden">
        <Globe className="size-4" aria-hidden />
        <span className="sr-only">{t.common.language}: </span>
        <span>{locale.toUpperCase()}</span>
      </summary>
      <ul className="absolute end-0 z-30 mt-1 min-w-40 overflow-hidden rounded-lg border bg-card py-1 shadow-sm">
        {LOCALES.map((l) => (
          <li key={l}>
            <a
              href={lp(l, path)}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              className="block px-4 py-2 text-sm hover:bg-secondary aria-[current]:font-medium"
            >
              {LOCALE_NAMES[l]}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Шапка публічних сторінок. На головній посилання ведуть на розділи цієї ж сторінки. */
export function SiteHeader({ locale = "uk", path = "", home = false }: { locale?: Locale; path?: string; home?: boolean }) {
  const t = getDict(locale);
  const at = (id: string) => (home ? `#${id}` : `${lp(locale)}#${id}`);
  return (
    <header className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
      <Link href={lp(locale)} className="font-serif text-2xl font-semibold italic tracking-tight">
        {t.common.brand}
      </Link>
      <nav aria-label={t.common.nav.how} className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex">
        <a href={at("how")} className="hover:text-foreground">{t.common.nav.how}</a>
        <a href={at("works")} className="hover:text-foreground">{t.common.nav.works}</a>
        <Link href={lp(locale, `/calligraphers/${CALLIGRAPHERS[0].slug}`)} className="hover:text-foreground">{t.common.nav.calligrapher}</Link>
        <a href={at("prices")} className="hover:text-foreground">{t.common.nav.prices}</a>
        <a href={at("business")} className="hover:text-foreground">{t.common.nav.business}</a>
        {locale === "uk" && <Link href="/shop" className="hover:text-foreground">{t.common.nav.shop}</Link>}
        <Link href={lp(locale, "/contacts")} className="hover:text-foreground">{t.common.nav.contact}</Link>
      </nav>
      <div className="flex items-center gap-1">
        <LanguageSwitcher locale={locale} path={path} />
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">{t.common.login}</Link>
        </Button>
        <Button asChild size="sm" className="hidden sm:inline-flex">
          <Link href={lp(locale, "/order")}>{t.common.orderCta}</Link>
        </Button>
      </div>
    </header>
  );
}

export function SiteFooter({ locale = "uk" }: { locale?: Locale }) {
  const t = getDict(locale);
  return (
    <footer className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
      <p>
        <span className="font-serif text-lg italic text-foreground">{t.common.brand}</span>
        <span className="ms-3">{t.common.testMode}</span>
        {locale !== "uk" && <span className="mt-1 block text-xs">{t.common.uahNote}</span>}
      </p>
      <nav aria-label={t.common.offer} className="flex flex-wrap gap-6">
        <Link href={lp(locale, "/contacts")} className="hover:text-foreground">{t.common.nav.contact}</Link>
        <Link href="/offer" className="hover:text-foreground">{t.common.offer}</Link>
        <Link href="/privacy" className="hover:text-foreground">{t.common.privacy}</Link>
        {locale === "uk" && <Link href="/shop" className="hover:text-foreground">{t.common.nav.shop}</Link>}
      </nav>
    </footer>
  );
}
