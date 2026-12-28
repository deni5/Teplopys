import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { Button } from "@/components/ui/button";
import { CALLIGRAPHERS, calligrapherBySlug } from "@/lib/calligraphers-public";

export function generateStaticParams() {
  return CALLIGRAPHERS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/calligraphers/[slug]">): Promise<Metadata> {
  const c = calligrapherBySlug((await params).slug);
  if (!c) return {};
  return {
    title: `${c.displayName} - каліграф Теплопису`,
    description: `${c.displayName} пише рукописні листівки українською, російською та німецькою мовами.`,
  };
}

const WORKS = [
  { src: "/works/alisa-work-1.jpg", alt: "Рецепт, написаний від руки синім чорнилом на старій картці", caption: "Рецепт на картці" },
  { src: "/works/alisa-work-2.jpg", alt: "Інший рецепт на пожовклій картці, рівний похилий почерк", caption: "Рецепт на картці" },
  { src: "/works/alisa-work-3.jpg", alt: "Сторінка зошита в лінійку із записами від руки", caption: "Записи в зошиті" },
  { src: "/works/alisa-work-4.jpg", alt: "Сторінка зошита: рецепт, записаний поверх розлініювання", caption: "Записи в зошиті" },
];

export default async function CalligrapherPage({ params }: PageProps<"/calligraphers/[slug]">) {
  const c = calligrapherBySlug((await params).slug);
  if (!c) notFound();

  return (
    <div className="overflow-x-clip">
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pt-12 pb-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-center md:pt-20">
          <figure className="mx-auto w-full max-w-[400px] md:mx-0">
            <div className="relative aspect-[4/5] -rotate-[1deg] overflow-hidden rounded-[3px] bg-muted shadow-[0_1px_1px_rgb(29_26_51/0.06),0_24px_50px_-26px_rgb(29_26_51/0.45)] ring-1 ring-foreground/5">
              <Image src={c.photo} alt={c.photoAlt} fill priority sizes="(min-width: 768px) 400px, 90vw" className="object-cover" />
            </div>
          </figure>

          <div>
            <p className="text-sm text-muted-foreground">Каліграф Теплопису</p>
            <h1 className="mt-3 font-serif text-5xl leading-[1.05] font-medium md:text-7xl">{c.displayName}</h1>
            <p className="mt-3 text-muted-foreground">{c.fullName}</p>
            <p className="mt-8 max-w-xl text-lg leading-relaxed">
              {c.firstName} переписує ваш текст від руки слово в слово, справжнім чорнилом на справжньому папері. Перед відправкою кожну
              листівку перевіряють за фото.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/order">Замовити листівку</Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <Link href="/#prices">Ціни</Link>
              </Button>
            </div>
          </div>
        </section>

        <section aria-labelledby="langs" className="border-y bg-card/60">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 id="langs" className="font-serif text-3xl font-medium">Мови листівок</h2>
            <p className="mt-2 max-w-lg text-muted-foreground">Пише текст тією мовою, якою ви його надіслали. Переклад не робимо: слова мають бути ваші.</p>
            <ul className="mt-10 grid gap-8 sm:grid-cols-3">
              {c.languages.map((l) => (
                <li key={l.lang} className="border-l-2 border-accent pl-5">
                  <p lang={l.lang} className="font-serif text-4xl leading-tight italic">
                    {l.sample}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{l.name}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="works" className="mx-auto max-w-6xl px-6 py-20">
          <h2 id="works" className="font-serif text-3xl font-medium">Роботи</h2>
          <p className="mt-2 max-w-lg text-muted-foreground">Рецепти й записи, написані рукою {c.firstNameGen}.</p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKS.map((w) => (
              <figure key={w.src}>
                <div className="relative aspect-[3/4] overflow-hidden rounded-[3px] bg-muted ring-1 ring-foreground/5">
                  <Image src={w.src} alt={w.alt} fill sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 100vw" className="object-cover" />
                </div>
                <figcaption className="mt-3 text-sm text-muted-foreground">{w.caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-24">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-ink-night px-8 py-10 text-[#efeef6] md:flex-row md:items-center">
            <p className="max-w-xl font-serif text-3xl leading-snug">Напишіть кілька рядків, а {c.firstName} перепише їх від руки.</p>
            <Button asChild size="lg" className="bg-[#efeef6] text-ink-night hover:bg-white">
              <Link href="/order">Замовити листівку</Link>
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
