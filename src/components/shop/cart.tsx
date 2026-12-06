"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { sku: string; quantity: number };

type CartContextValue = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  add: (sku: string, quantity?: number) => void;
  setQuantity: (sku: string, quantity: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
};

const KEY = "tp_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

function read(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
    return Array.isArray(parsed)
      ? parsed.filter((l) => typeof l.sku === "string" && Number.isInteger(l.quantity) && l.quantity > 0).slice(0, 30)
      : [];
  } catch {
    return [];
  }
}

/** Кошик у браузері. Ціни й наявність завжди перевіряє сервер під час оформлення. */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- читання localStorage лише в браузері
    setLines(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && setLines(read());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persist = useCallback((next: CartLine[]) => {
    setLines(next);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // приватний режим браузера: кошик живе лише до перезавантаження
    }
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      ready,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      add: (sku, quantity = 1) => {
        const existing = lines.find((l) => l.sku === sku);
        persist(
          existing
            ? lines.map((l) => (l.sku === sku ? { ...l, quantity: Math.min(l.quantity + quantity, 100) } : l))
            : [...lines, { sku, quantity: Math.min(quantity, 100) }].slice(0, 30),
        );
      },
      setQuantity: (sku, quantity) =>
        persist(quantity <= 0 ? lines.filter((l) => l.sku !== sku) : lines.map((l) => (l.sku === sku ? { ...l, quantity: Math.min(quantity, 100) } : l))),
      remove: (sku) => persist(lines.filter((l) => l.sku !== sku)),
      clear: () => persist([]),
    }),
    [lines, ready, persist],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart поза CartProvider");
  return ctx;
}
