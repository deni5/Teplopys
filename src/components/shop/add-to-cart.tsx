"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/shop/cart";
import { cn, formatUah } from "@/lib/utils";

type Variant = { id: string; sku: string; title: string; price: number; compareAt: number | null; available: number };

export function AddToCart({ variants }: { variants: Variant[] }) {
  const cart = useCart();
  const [sku, setSku] = useState(variants.find((v) => v.available > 0)?.sku ?? variants[0].sku);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const v = variants.find((x) => x.sku === sku)!;
  const inCart = cart.lines.find((l) => l.sku === sku)?.quantity ?? 0;
  const max = Math.max(0, v.available - inCart);

  return (
    <div className="mt-8 space-y-6">
      <p className="flex items-baseline gap-3">
        <span className="text-2xl font-semibold tabular-nums">{formatUah(v.price)}</span>
        {v.compareAt && v.compareAt > v.price && <span className="text-muted-foreground line-through tabular-nums">{formatUah(v.compareAt)}</span>}
      </p>

      {variants.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {variants.map((x) => (
            <button
              key={x.sku}
              type="button"
              onClick={() => { setSku(x.sku); setQty(1); setAdded(false); }}
              aria-pressed={x.sku === sku}
              disabled={x.available === 0}
              className={cn(
                "h-9 rounded-full border px-4 text-sm transition-colors disabled:opacity-40",
                x.sku === sku ? "border-foreground bg-foreground text-background" : "hover:bg-secondary",
              )}
            >
              {x.title}
            </button>
          ))}
        </div>
      )}

      {v.available === 0 ? (
        <p className="text-sm text-muted-foreground">Немає в наявності</p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-full border">
              <Button variant="ghost" size="icon" aria-label="Менше" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>
                <Minus />
              </Button>
              <span className="w-8 text-center tabular-nums">{qty}</span>
              <Button variant="ghost" size="icon" aria-label="Більше" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max}>
                <Plus />
              </Button>
            </div>
            <span className="text-sm text-muted-foreground">в наявності: {v.available} шт.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="lg"
              disabled={max === 0}
              onClick={() => {
                cart.add(sku, Math.min(qty, max));
                setAdded(true);
              }}
            >
              {added ? <Check /> : null}
              {added ? "Додано" : max === 0 ? "Усі в кошику" : "Додати в кошик"}
            </Button>
            {added && (
              <Button asChild size="lg" variant="outline">
                <Link href="/shop/cart">До кошика</Link>
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
