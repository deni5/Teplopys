import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { Button } from "@/components/ui/button";
import { getDict, lp, LOCALES, type Locale } from "@/i18n";
import { calligrapherBySlug, type PublicCalligrapher } from "@/lib/calligraphers-public";

const WORKS = ["/works/alisa-work-1.jpg", "/works/alisa-work-2.jpg", "/works/alisa-work-3.jpg", "/works/alisa-work-4.jpg"];

export function calligrapherMetadata(slug: string, locale: Locale): Metadata {
  const c = calligrapherBySlug(slug);
  if (!c) return {};
  const t = getDict(locale);
  const name = t.calligrapher.people[c.slug]?.displayName ?? c.displayName;
  return {
    title: t.calligrapher.metaTitle(name),
    description: t.calligrapher.metaDesc(name),
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, lp(l, `/calligraphers/${c.slug}`)])) },
  };
}

export function CalligrapherView({ c, locale }: { c: PublicCalligrapher; locale: Locale }) {
  const t = getDict(locale);
  const person = t.calligrapher.people[c.slug] ?? { displayName: c.displayName, fullName: c.fullName, firstName: c.firstName, firstNameGen: c.firstNameGen, nameGen: c.displayName };
  const path = `/calligraphers/${c.slug}`;

  return (
    <div className="overflow-x-clip">
      <SiteHeader locale={locale} path={path} />
      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pt-12 pb-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-center md:pt-20">
          <figure className="mx-auto w-full max-w-[400px] md:mx-0">
            <div className="relative aspect-[4/5] -rotate-[1deg] overflow-hidden rounded-[3px] bg-muted shadow-[0_1px_1px_rgb(29_26_51/0.06),0_24px_50px_-26px_rgb(29_26_51/0.45)] ring-1 ring-foreground/5">
              <Image src={c.photo} alt={t.calligrapher.photoAlt(person.displayName)} fill priority sizes="(min-width: 768px) 400px, 90vw" className="object-cover" />
            </div>
          </figure>

          <div>
            <p className="text-sm text-muted-foreground">{t.calligrapher.role}</p>
            <h1 className="mt-3 font-serif text-5xl leading-[1.05] font-medium md:text-7xl">{person.displayName}</h1>
            {person.fullName && <p className="mt-3 text-muted-foreground">{person.fullName}</p>}
            <p className="mt-8 max-w-xl text-lg leading-relaxed">{t.calligrapher.intro(person.firstName)}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={lp(locale, "/order")}>{t.common.orderCta}</Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <Link href={`${lp(locale)}#prices`}>{t.calligrapher.prices}</Link>
              </Button>
            </div>
          </div>
        </section>

        <section aria-labelledby="langs" className="border-y bg-card/60">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 id="langs" className="font-serif text-3xl font-medium">{t.calligrapher.langsTitle}</h2>
            <p className="mt-2 max-w-lg text-muted-foreground">{t.calligrapher.langsLead}</p>
            <ul className="mt-10 grid gap-8 sm:grid-cols-3">
              {c.languages.map((l) => (
                <li key={l.lang} className="border-s-2 border-accent ps-5">
                  <p lang={l.lang} dir="ltr" className="font-serif text-4xl leading-tight italic">
                    {l.sample}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{t.calligrapher.langNames[l.lang]}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="works" className="mx-auto max-w-6xl px-6 py-20">
          <h2 id="works" className="font-serif text-3xl font-medium">{t.calligrapher.worksTitle}</h2>
          <p className="mt-2 max-w-lg text-muted-foreground">{t.calligrapher.worksLead(person.firstNameGen)}</p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKS.map((src, i) => (
              <figure key={src}>
                <div className="relative aspect-[3/4] overflow-hidden rounded-[3px] bg-muted ring-1 ring-foreground/5">
                  <Image src={src} alt={t.calligrapher.works[i].alt} fill sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 100vw" className="object-cover" />
                </div>
                <figcaption className="mt-3 text-sm text-muted-foreground">{t.calligrapher.works[i].caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-24">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-ink-night px-8 py-10 text-[#efeef6] md:flex-row md:items-center">
            <p className="max-w-xl font-serif text-3xl leading-snug">{t.calligrapher.cta(person.firstName)}</p>
            <Button asChild size="lg" className="bg-[#efeef6] text-ink-night hover:bg-white">
              <Link href={lp(locale, "/order")}>{t.common.orderCta}</Link>
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
