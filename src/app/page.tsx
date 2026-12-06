import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ArrowRight, Feather, PenLine, Stamp } from "lucide-react";
import type { Database } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatUah } from "@/lib/utils";

const steps = [
  { icon: PenLine, title: "Текст і стиль", text: "Обираєте папір, почерк і пишете привітання." },
  { icon: Feather, title: "Пише каліграф", text: "Живе перо, чорнило, фото готової листівки до відправки." },
  { icon: Stamp, title: "Конверт і сургуч", text: "Пакуємо й відправляємо Новою Поштою або курʼєром." },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6">
      <header className="flex h-16 items-center justify-between">
        <span className="font-serif text-xl italic">Теплопис</span>
        <div className="flex items-center gap-3">
          <Badge variant="accent" className="hidden sm:inline-flex">Тестове середовище</Badge>
          <Button asChild variant="ghost" size="sm">
            <Link href="/shop">Магазин</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Увійти</Link>
          </Button>
        </div>
      </header>

      <section className="py-20 md:py-28">
        <h1 className="max-w-3xl font-serif text-4xl leading-tight md:text-6xl">
          Листівки, написані <em className="text-accent">живим пером</em>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Рукописні листівки від професійних каліграфів - для магазинів, квіткових студій, HR і подій.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/order">
              Замовити листівку <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/register/business">Для бізнесу</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-3">
        {steps.map(({ icon: Icon, title, text }) => (
          <div key={title} className="bg-background p-6">
            <Icon className="size-5 text-accent" strokeWidth={1.5} />
            <h2 className="mt-4 font-medium">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>

      <section className="py-16">
        <Suspense fallback={<StatusSkeleton />}>
          <DatabaseStatus />
        </Suspense>
      </section>
    </main>
  );
}

async function DatabaseStatus() {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  let error: string | null = null;
  let media: { code: string; title: string; price_minor: number; max_chars: number }[] = [];

  if (!url || !key) {
    error = "Не задано NEXT_PUBLIC_SUPABASE_URL або NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY у .env.local";
  } else {
    const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
    const res = await supabase.from("media_types").select("code, title, price_minor, max_chars").order("sort_order");
    error = res.error?.message ?? null;
    media = res.data ?? [];
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle>Підключення до бази</CardTitle>
          {error ? <Badge variant="destructive">Помилка</Badge> : <Badge variant="success">Підключено</Badge>}
        </div>
        <CardDescription>{error ?? `Носіїв у каталозі: ${media.length}`}</CardDescription>
      </CardHeader>
      {media.length > 0 && (
        <CardContent>
          <ul className="divide-y">
            {media.map((m) => (
              <li key={m.code} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                <span>{m.title}</span>
                <span className="flex items-baseline gap-6">
                  <span className="text-muted-foreground">до {m.max_chars} символів</span>
                  <span className="w-16 text-right font-medium tabular-nums">{formatUah(m.price_minor)}</span>
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}

function StatusSkeleton() {
  return <div className="h-64 animate-pulse rounded-xl border bg-muted" />;
}
