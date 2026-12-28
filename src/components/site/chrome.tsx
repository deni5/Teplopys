import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CALLIGRAPHERS } from "@/lib/calligraphers-public";

/** Шапка публічних сторінок. На головній посилання ведуть на розділи цієї ж сторінки. */
export function SiteHeader({ home = false }: { home?: boolean }) {
  const at = (id: string) => (home ? `#${id}` : `/#${id}`);
  return (
    <header className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
      <Link href="/" className="font-serif text-2xl font-semibold italic tracking-tight">
        Теплопис
      </Link>
      <nav aria-label="Розділи" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
        <a href={at("how")} className="hover:text-foreground">Як це працює</a>
        <a href={at("works")} className="hover:text-foreground">Роботи</a>
        <Link href={`/calligraphers/${CALLIGRAPHERS[0].slug}`} className="hover:text-foreground">Каліграф</Link>
        <a href={at("prices")} className="hover:text-foreground">Ціни</a>
        <a href={at("business")} className="hover:text-foreground">Для бізнесу</a>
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

export function SiteFooter() {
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
