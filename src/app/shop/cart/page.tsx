"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/shop/cart";
import { ProductImage } from "@/components/shop/product-image";
import { useQuote } from "@/components/shop/use-quote";
import { formatUah } from "@/lib/utils";

export default function CartPage() {
  const cart = useCart();
  const { rows, total, loading, problems } = useQuote(cart.lines, cart.ready);

  if (cart.ready && cart.lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-serif text-3xl">Кошик порожній</h1>
        <Button asChild className="mt-6">
          <Link href="/shop">До магазину</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-serif text-3xl">Кошик</h1>
      <ul className="mt-8 divide-y border-y">
        {rows.map(({ line, item }) => (
          <li key={line.sku} className="flex gap-4 py-5">
            <Link href={item ? `/shop/p/${item.slug}` : "/shop"} className="w-20 shrink-0">
              <ProductImage src={item?.image ?? null} alt={item?.title ?? line.sku} category={item?.category ?? null} className="rounded-lg" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
              <div className="flex justify-between gap-4">
                <p className="text-sm">{item?.title ?? (loading ? "…" : "Товар більше недоступний")}</p>
                <p className="text-sm font-medium tabular-nums">{item ? formatUah(item.price * line.quantity) : ""}</p>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center rounded-full border">
                  <Button variant="ghost" size="icon" className="size-8" aria-label="Менше" onClick={() => cart.setQuantity(line.sku, line.quantity - 1)}>
                    <Minus />
                  </Button>
                  <span className="w-7 text-center text-sm tabular-nums">{line.quantity}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label="Більше"
                    disabled={!!item && line.quantity >= item.available}
                    onClick={() => cart.setQuantity(line.sku, line.quantity + 1)}
                  >
                    <Plus />
                  </Button>
                </div>
                <Button variant="ghost" size="sm" onClick={() => cart.remove(line.sku)}>
                  <Trash2 /> Видалити
                </Button>
              </div>
              {item && item.available < line.quantity && (
                <p className="text-xs text-destructive">В наявності лише {item.available} шт.</p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-baseline justify-between">
        <span className="text-muted-foreground">Разом без доставки</span>
        <span className="text-xl font-semibold tabular-nums">{formatUah(total)}</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Доставка Новою Поштою за тарифами перевізника, оплата при отриманні посилки.</p>
      <div className="mt-8 flex flex-wrap justify-end gap-2">
        <Button asChild variant="outline">
          <Link href="/shop">Продовжити покупки</Link>
        </Button>
        {problems.length === 0 && !loading ? (
          <Button asChild variant="accent">
            <Link href="/shop/checkout">Оформити замовлення</Link>
          </Button>
        ) : (
          <Button variant="accent" disabled>
            Оформити замовлення
          </Button>
        )}
      </div>
    </div>
  );
}
