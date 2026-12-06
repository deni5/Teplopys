"use client";

import { useEffect, useState } from "react";
import type { CartLine } from "@/components/shop/cart";

export type QuoteItem = { sku: string; title: string; slug: string; image: string | null; category: string | null; price: number; available: number };

/** Актуальні ціни й наявність для рядків кошика (із сервера). */
export function useQuote(lines: CartLine[], ready: boolean) {
  const [items, setItems] = useState<Record<string, QuoteItem>>({});
  const [loading, setLoading] = useState(true);
  const key = lines.map((l) => l.sku).sort().join(",");

  useEffect(() => {
    if (!ready) return;
    if (!key) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- порожній кошик: нічого запитувати
      setItems({});
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    fetch(`/api/shop/quote?skus=${encodeURIComponent(key)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: { items: QuoteItem[] }) => {
        setItems(Object.fromEntries(d.items.map((i) => [i.sku, i])));
        setLoading(false);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [key, ready]);

  const rows = lines.map((l) => ({ line: l, item: items[l.sku] as QuoteItem | undefined }));
  const total = rows.reduce((s, r) => s + (r.item ? r.item.price * r.line.quantity : 0), 0);
  const problems = rows.filter((r) => !loading && (!r.item || r.item.available < r.line.quantity));
  return { rows, total, loading, problems };
}
