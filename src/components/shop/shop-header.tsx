"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/components/shop/cart";

export function ShopHeader() {
  const { count, ready } = useCart();
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-5">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-serif text-lg italic">
            Теплопис
          </Link>
          <Link href="/shop" className="text-sm text-muted-foreground hover:text-foreground">
            Магазин
          </Link>
          <Link href="/order" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">
            Рукописна листівка
          </Link>
        </div>
        <Link href="/shop/cart" className="relative inline-flex items-center gap-2 text-sm" aria-label={`Кошик, товарів: ${count}`}>
          <ShoppingBag className="size-5" strokeWidth={1.5} />
          {ready && count > 0 && (
            <span className="absolute -right-2 -top-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground tabular-nums">
              {count > 99 ? "99" : count}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}
