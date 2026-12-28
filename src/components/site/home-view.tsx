import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { Button } from "@/components/ui/button";
import { HeroCard } from "@/components/home/hero-card";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { getDict, lp, type Dict, type Locale } from "@/i18n";
import { CALLIGRAPHERS } from "@/lib/calligraphers-public";
import { DESIGN_CODES, designImage } from "@/lib/designs";
import { formatUah } from "@/lib/utils";

const HERO = "/works/advocate-card.jpg";

/** Головна сторінка будь-якою мовою. */
export function HomeView({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  return (
    <div className="overflow-x-clip">
      <SiteHeader locale={locale} home />
      <main>
        <Hero t={t} locale={locale} />
        <HowItWorks t={t} />
        <Works t={t} locale={locale} />
        <Designs t={t} locale={locale} />
        <WhoWrites t={t} locale={locale} />
        <WhyHandwritten t={t} />
        <Prices t={t} locale={locale} />
        <ForBusiness t={t} />
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}

type P = { t: Dict; locale: Locale };

function Hero({ t, locale }: P) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-10 pb-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:pt-16 md:pb-28">
      <div>
        <h1 className="font-serif text-5xl leading-[1.02] font-medium md:text-7xl">{t.home.heroTitle}</h1>
        <p className="mt-7 max-w-md text-lg leading-relaxed text-muted-foreground">{t.home.heroLead}</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={lp(locale, "/order")}>{t.common.orderCta}</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href="#works">{t.home.heroWorks}</a>
          </Button>
        </div>
      </div>
      <figure className="relative">
        <HeroCard src={HERO} label={t.home.heroAlt} />
        <figcaption className="mt-5 text-sm text-muted-foreground md:ps-2">{t.home.heroCaption}</figcaption>
      </figure>
    </section>
  );
}

function HowItWorks({ t }: { t: Dict }) {
  return (
    <section id="how" className="scroll-mt-8 border-y bg-card">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="max-w-xl font-serif text-4xl font-medium md:text-5xl">{t.home.howTitle}</h2>
        <ol className="mt-14 grid gap-10 md:grid-cols-4 md:gap-8">
          {t.home.steps.map((s, i) => (
            <li key={s.title} className="border-t border-foreground/80 pt-5">
              <span className="font-serif text-3xl text-accent tabular-nums">{i + 1}</span>
              <h3 className="mt-3 font-medium">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Works({ t, locale }: P) {
  const c = CALLIGRAPHERS[0];
  const person = t.calligrapher.people[c.slug];
  return (
    <section id="works" className="mx-auto max-w-6xl scroll-mt-8 px-6 py-24">
      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-end">
        <h2 className="font-serif text-4xl font-medium md:text-5xl">{t.home.worksTitle}</h2>
        <p className="max-w-md text-muted-foreground md:justify-self-end">{t.home.worksLead}</p>
      </div>

      <div className="mt-14 grid gap-8 md:grid-cols-12">
        <figure className="md:col-span-7">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[3px] bg-muted shadow-[0_1px_1px_rgb(29_26_51/0.06),0_18px_40px_-22px_rgb(29_26_51/0.35)] ring-1 ring-foreground/5">
            <Image src="/works/alisa-work-2.jpg" alt={t.home.worksMainAlt} fill sizes="(min-width: 768px) 640px, 100vw" className="object-cover" />
          </div>
          <figcaption className="mt-4 text-sm text-muted-foreground">{t.home.worksMainCaption}</figcaption>
        </figure>

        <div className="grid content-start gap-8 md:col-span-5">
          <figure>
            <div className="relative aspect-square overflow-hidden rounded-[3px] bg-muted">
              <Image
                src="/works/alisa-work-1.jpg"
                alt={t.home.worksMacroAlt}
                fill
                sizes="(min-width: 768px) 460px, 100vw"
                className="origin-[40%_55%] scale-[1.6] object-cover"
              />
            </div>
            <figcaption className="mt-4 text-sm text-muted-foreground">{t.home.worksMacroCaption}</figcaption>
          </figure>
          <div className="border-s-2 border-accent ps-5">
            <p className="font-serif text-2xl leading-snug italic">{t.home.worksQuote(person.nameGen)}</p>
            <Link
              href={lp(locale, `/calligraphers/${c.slug}`)}
              className="mt-3 inline-block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              {t.home.worksAll}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Designs({ t, locale }: P) {
  return (
    <section id="designs" className="scroll-mt-8 border-y bg-card">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid gap-6 md:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] md:items-end">
          <h2 className="font-serif text-4xl font-medium md:text-5xl">{t.home.designsTitle}</h2>
          <p className="max-w-md text-muted-foreground md:justify-self-end">{t.home.designsLead}</p>
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {DESIGN_CODES.map((code) => (
            <li key={code}>
              <Link href={`${lp(locale, "/order")}?design=${code}`} className="group block">
                <div className="relative aspect-[2/3] overflow-hidden rounded-[3px] bg-muted shadow-[0_1px_1px_rgb(29_26_51/0.05),0_12px_28px_-18px_rgb(29_26_51/0.35)] ring-1 ring-foreground/5 transition-transform duration-300 group-hover:-translate-y-1">
                  <Image src={designImage(code)} alt={t.catalog.designs[code]} fill sizes="(min-width: 1024px) 220px, 45vw" className="object-cover" unoptimized />
                </div>
                <p className="mt-3 text-sm">{t.catalog.designs[code]}</p>
              </Link>
            </li>
          ))}
        </ul>
        <Button asChild size="lg" className="mt-12">
          <Link href={lp(locale, "/order")}>{t.home.designsCta}</Link>
        </Button>
      </div>
    </section>
  );
}

function WhoWrites({ t, locale }: P) {
  const c = CALLIGRAPHERS[0];
  const person = t.calligrapher.people[c.slug];
  const names = c.languages.map((l) => t.calligrapher.langNames[l.lang].toLowerCase());
  const list = new Intl.ListFormat(locale, { type: "conjunction" }).format(locale === "de" || locale === "en" ? c.languages.map((l) => t.calligrapher.langNames[l.lang]) : names);
  return (
    <section id="calligrapher" className="mx-auto max-w-6xl scroll-mt-8 px-6 py-24">
      <div className="grid items-center gap-10 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <Link href={lp(locale, `/calligraphers/${c.slug}`)} className="group block max-w-[280px]">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[3px] bg-muted ring-1 ring-foreground/5">
            <Image src={c.photo} alt={t.calligrapher.photoAlt(person.displayName)} fill sizes="280px" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
          </div>
        </Link>
        <div>
          <p className="text-sm text-muted-foreground">{t.home.whoEyebrow}</p>
          <h2 className="mt-2 font-serif text-4xl font-medium md:text-5xl">{person.displayName}</h2>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">{t.home.whoLead(list)}</p>
          <Button asChild variant="outline" className="mt-7">
            <Link href={lp(locale, `/calligraphers/${c.slug}`)}>{t.home.whoAbout}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function WhyHandwritten({ t }: { t: Dict }) {
  return (
    <section className="relative isolate overflow-hidden bg-ink-night text-[#efeef6]">
      <Image src="/works/archive-ledger.jpg" alt="" fill sizes="100vw" className="-z-10 object-cover opacity-30 grayscale blur-[1px]" />
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-28 md:grid-cols-2 md:py-36">
        <h2 className="font-serif text-5xl leading-[1.05] font-medium md:text-6xl">{t.home.whyTitle}</h2>
        <div className="space-y-6 text-lg leading-relaxed text-[#cfcde0] md:pt-3">
          <p>{t.home.whyP1}</p>
          <p>{t.home.whyP2}</p>
        </div>
      </div>
    </section>
  );
}

function Prices({ t, locale }: P) {
  return (
    <section id="prices" className="mx-auto max-w-6xl scroll-mt-8 px-6 py-24">
      <div className="grid gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 className="font-serif text-4xl font-medium md:text-5xl">{t.home.pricesTitle}</h2>
          <p className="mt-5 max-w-sm text-muted-foreground">{t.home.pricesLead}</p>
        </div>
        <Suspense fallback={<div className="h-56 animate-pulse rounded-lg bg-muted" />}>
          <PriceList t={t} locale={locale} />
        </Suspense>
      </div>
    </section>
  );
}

async function PriceList({ t, locale }: P) {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let media: { code: string; title: string; price_minor: number; max_chars: number }[] = [];
  if (url && key) {
    const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
    const res = await supabase.from("media_types").select("code, title, price_minor, max_chars").eq("is_active", true).order("sort_order");
    media = res.data ?? [];
  }

  if (media.length === 0) {
    return (
      <p className="self-center text-muted-foreground">
        {t.home.pricesFallback}{" "}
        <Link href={lp(locale, "/order")} className="text-foreground underline underline-offset-4">
          {t.common.orderCta}
        </Link>
      </p>
    );
  }

  return (
    <ul className="divide-y border-y">
      {media.map((m) => (
        <li key={m.code} className="flex items-baseline justify-between gap-6 py-5">
          <div>
            <p className="font-medium">{t.catalog.media[m.code]?.title ?? m.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t.home.upToChars(m.max_chars)}</p>
          </div>
          <p dir="ltr" className="font-serif text-3xl tabular-nums">{formatUah(m.price_minor)}</p>
        </li>
      ))}
    </ul>
  );
}

function ForBusiness({ t }: { t: Dict }) {
  return (
    <section id="business" className="scroll-mt-8 border-t bg-card">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="grid gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-end">
          <h2 className="font-serif text-4xl font-medium md:text-5xl">{t.home.bizTitle}</h2>
          <p className="max-w-md text-muted-foreground">{t.home.bizLead}</p>
        </div>
        <ul className="mt-14 grid gap-8 md:grid-cols-3">
          {t.home.bizPoints.map((p) => (
            <li key={p.title} className="border-s-2 border-accent ps-5">
              <p className="font-medium">{p.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-12 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/register/business">{t.home.bizRegister}</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <Link href="/login">{t.home.bizCabinet}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
