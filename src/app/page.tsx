import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { Button } from "@/components/ui/button";
import { HeroCard } from "@/components/home/hero-card";
import { formatUah } from "@/lib/utils";

const HERO = "/works/advocate-card.jpg";

const steps = [
  { title: "Оберіть листівку і почерк", text: "Носій, стиль письма і привід. Ціну видно одразу, до оплати." },
  { title: "Напишіть текст", text: "Своїми словами або з готового шаблону. Каліграф перепише його без змін." },
  { title: "Каліграф пише від руки", text: "Справжнє чорнило на справжньому папері. Перед відправкою редактор перевіряє кожну листівку за фото." },
  { title: "Отримайте посилку", text: "Нова Пошта по всій Україні. Номер ТТН і статус - на сторінці вашого замовлення." },
];

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <SiteHeader />
      <main>
        <Hero />
        <HowItWorks />
        <Works />
        <WhyHandwritten />
        <Prices />
        <ForBusiness />
      </main>
      <SiteFooter />
    </div>
  );
}

function SiteHeader() {
  return (
    <header className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
      <Link href="/" className="font-serif text-2xl font-semibold italic tracking-tight">
        Теплопис
      </Link>
      <nav aria-label="Розділи" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
        <a href="#how" className="hover:text-foreground">Як це працює</a>
        <a href="#works" className="hover:text-foreground">Роботи</a>
        <a href="#prices" className="hover:text-foreground">Ціни</a>
        <a href="#business" className="hover:text-foreground">Для бізнесу</a>
        <Link href="/shop" className="hover:text-foreground">Магазин</Link>
      </nav>
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Увійти</Link>
        </Button>
        <Button asChild size="sm" className="hidden sm:inline-flex">
          <Link href="/order">Замовити листівку</Link>
        </Button>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-10 pb-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:pt-16 md:pb-28">
      <div>
        <h1 className="font-serif text-5xl leading-[1.02] font-medium md:text-7xl">
          Ви пишете слова. Каліграф пише їх рукою.
        </h1>
        <p className="mt-7 max-w-md text-lg leading-relaxed text-muted-foreground">
          Рукописні листівки справжнім чорнилом з доставкою Новою Поштою. Для родини, друзів, клієнтів і колег.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/order">Замовити листівку</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href="#works">Подивитися роботи</a>
          </Button>
        </div>
      </div>

      <figure className="relative">
        <HeroCard
          src={HERO}
          label="Рукописне привітання з Днем адвокатури та Днем Святого Миколая, написане чорним чорнилом на акварельному папері"
        />
        <figcaption className="mt-5 text-sm text-muted-foreground md:pl-2">
          Привітання для адвокатського бюро. Акварельний папір, чорне чорнило.
        </figcaption>
      </figure>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-8 border-y bg-card">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="max-w-xl font-serif text-4xl font-medium md:text-5xl">Від тексту до конверта за чотири кроки</h2>
        <ol className="mt-14 grid gap-10 md:grid-cols-4 md:gap-8">
          {steps.map((s, i) => (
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

function Works() {
  return (
    <section id="works" className="mx-auto max-w-6xl scroll-mt-8 px-6 py-24">
      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-end">
        <h2 className="font-serif text-4xl font-medium md:text-5xl">Справжні роботи наших каліграфів</h2>
        <p className="max-w-md text-muted-foreground md:justify-self-end">
          Не шрифт і не плотер. Кожну листівку пише людина, тому дві однакові не вийдуть навіть з одним текстом.
        </p>
      </div>

      <div className="mt-14 grid gap-8 md:grid-cols-12">
        <figure className="md:col-span-7">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[3px] bg-[#f6f7f8] shadow-[0_1px_1px_rgb(29_26_51/0.06),0_18px_40px_-22px_rgb(29_26_51/0.35)] ring-1 ring-foreground/5">
            <Image
              src="/works/christmas-card.jpg"
              alt="Різдвяне привітання фіолетовим чорнилом, написане українським прописом"
              fill
              sizes="(min-width: 768px) 640px, 100vw"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-4 text-sm text-muted-foreground">
            Різдвяне привітання для колективу. Фіолетове чорнило.
          </figcaption>
        </figure>

        <div className="grid content-start gap-8 md:col-span-5">
          <figure>
            <div className="relative aspect-square overflow-hidden rounded-[3px] bg-muted">
              <Image
                src={HERO}
                alt="Крупний план: рядок «Днем Святого Миколая Чудотворця», видно натиск пера і фактуру паперу"
                fill
                sizes="(min-width: 768px) 460px, 100vw"
                className="origin-[46%_27%] scale-[2.3] object-cover"
              />
            </div>
            <figcaption className="mt-4 text-sm text-muted-foreground">
              Зблизька видно натиск пера і фактуру акварельного паперу.
            </figcaption>
          </figure>
          <blockquote className="border-l-2 border-accent pl-5 font-serif text-2xl leading-snug italic">
            «Бажаємо Вам творчої та професійної наснаги, міцного здоровʼя, родинного затишку»
            <footer className="mt-3 font-sans text-sm not-italic text-muted-foreground">Рядок із замовлення на День адвокатури</footer>
          </blockquote>
        </div>
      </div>
    </section>
  );
}

function WhyHandwritten() {
  return (
    <section className="relative isolate overflow-hidden bg-ink-night text-[#efeef6]">
      <Image
        src="/works/archive-ledger.jpg"
        alt=""
        fill
        sizes="100vw"
        className="-z-10 object-cover opacity-30 grayscale blur-[1px]"
      />
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-28 md:grid-cols-2 md:py-36">
        <h2 className="font-serif text-5xl leading-[1.05] font-medium md:text-6xl">
          Друковану листівку викидають після свята. Рукописну зберігають.
        </h2>
        <div className="space-y-6 text-lg leading-relaxed text-[#cfcde0] md:pt-3">
          <p>
            Почерк - це слід людини. Тому листи й записи від руки роками лежать у шухлядах поруч зі старими зошитами, як цей.
          </p>
          <p>
            Теплопис повертає цей жест туди, де зазвичай ставлять друк: у подарунок, у букет, у корпоративне привітання.
          </p>
        </div>
      </div>
    </section>
  );
}

function Prices() {
  return (
    <section id="prices" className="mx-auto max-w-6xl scroll-mt-8 px-6 py-24">
      <div className="grid gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 className="font-serif text-4xl font-medium md:text-5xl">Носії і ціни</h2>
          <p className="mt-5 max-w-sm text-muted-foreground">
            Ціна за листівку з текстом. Доставку Новою Поштою видно окремо під час оформлення.
          </p>
        </div>
        <Suspense fallback={<div className="h-56 animate-pulse rounded-lg bg-muted" />}>
          <PriceList />
        </Suspense>
      </div>
    </section>
  );
}

async function PriceList() {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let media: { code: string; title: string; price_minor: number; max_chars: number }[] = [];
  if (url && key) {
    const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
    const res = await supabase
      .from("media_types")
      .select("code, title, price_minor, max_chars")
      .eq("is_active", true)
      .order("sort_order");
    media = res.data ?? [];
  }

  if (media.length === 0) {
    return (
      <p className="self-center text-muted-foreground">
        Ціни зараз не завантажились. Їх видно на кроці вибору листівки під час{" "}
        <Link href="/order" className="text-foreground underline underline-offset-4">оформлення замовлення</Link>.
      </p>
    );
  }

  return (
    <ul className="divide-y border-y">
      {media.map((m) => (
        <li key={m.code} className="flex items-baseline justify-between gap-6 py-5">
          <div>
            <p className="font-medium">{m.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">До {m.max_chars} символів тексту</p>
          </div>
          <p className="font-serif text-3xl tabular-nums">{formatUah(m.price_minor)}</p>
        </li>
      ))}
    </ul>
  );
}

function ForBusiness() {
  const points = [
    { title: "QR-код на касі або на сайті", text: "Покупець сканує код і оформлює листівку зі свого телефона." },
    { title: "Кабінет із замовленнями", text: "Статус кожної листівки, номер ТТН і нарахована комісія." },
    { title: "Корпоративні привітання", text: "Листівки клієнтам і партнерам до свят від імені вашої компанії." },
  ];
  return (
    <section id="business" className="scroll-mt-8 border-t bg-card">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="grid gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-end">
          <h2 className="font-serif text-4xl font-medium md:text-5xl">Для квіткових студій, магазинів і компаній</h2>
          <p className="max-w-md text-muted-foreground">
            Додайте рукописну листівку до свого сервісу. Покупець замовляє її сам, а ви отримуєте комісію з кожного замовлення.
          </p>
        </div>
        <ul className="mt-14 grid gap-8 md:grid-cols-3">
          {points.map((p) => (
            <li key={p.title} className="border-l-2 border-accent pl-5">
              <p className="font-medium">{p.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-12 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/register/business">Зареєструвати бізнес</Link>
          </Button>
          <Button asChild size="lg" variant="ghost">
            <Link href="/login">Увійти в кабінет</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
      <p>
        <span className="font-serif text-lg italic text-foreground">Теплопис</span>
        <span className="ml-3">Тестовий режим: оплата не списується.</span>
      </p>
      <nav aria-label="Документи" className="flex flex-wrap gap-6">
        <Link href="/offer" className="hover:text-foreground">Оферта</Link>
        <Link href="/privacy" className="hover:text-foreground">Конфіденційність</Link>
        <Link href="/shop" className="hover:text-foreground">Магазин</Link>
      </nav>
    </footer>
  );
}
