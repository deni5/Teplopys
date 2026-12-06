"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useCart } from "@/components/shop/cart";
import { useQuote } from "@/components/shop/use-quote";
import { NpPicker, type NpValue } from "@/components/shared/np-picker";
import { cn, formatUah } from "@/lib/utils";

export default function CheckoutPage() {
  const cart = useCart();
  const { rows, total, loading, problems } = useQuote(cart.lines, cart.ready);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+380");
  const [np, setNp] = useState<NpValue>({});
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [consentDates, setConsentDates] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errs.customerEmail = "Вкажіть коректний email";
    if (name.trim().length < 2) errs.recipientName = "Вкажіть імʼя отримувача";
    if (!/^\+380\d{9}$/.test(phone)) errs.recipientPhone = "Телефон у форматі +380XXXXXXXXX";
    if (!np.cityRef) errs.cityRef = "Оберіть місто";
    if (!np.warehouseRef) errs.warehouseRef = "Оберіть відділення";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setError(null);
    const res = await fetch("/api/shop/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: cart.lines,
        customerEmail: email,
        recipientName: name,
        recipientPhone: phone,
        ...np,
        consentMarketing,
        consentDateReminders: consentDates,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Не вдалося оформити замовлення");
      if (data.fieldErrors) setErrors(data.fieldErrors);
      setBusy(false);
      return;
    }
    cart.clear();
    window.location.assign(data.payUrl);
  }

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <h1 className="font-serif text-3xl">Оформлення</h1>

        <section className="space-y-4">
          <h2 className="font-medium">Контакти</h2>
          <Field label="Ваш email для чека і статусу" error={errors.customerEmail}>
            <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </section>

        <section className="space-y-4">
          <h2 className="font-medium">Отримувач</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Імʼя та прізвище" error={errors.recipientName}>
              <Input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Телефон" error={errors.recipientPhone}>
              <Input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(`+380${e.target.value.replace(/\D/g, "").replace(/^380/, "").slice(0, 9)}`)}
              />
            </Field>
          </div>
          <NpPicker value={np} onChange={setNp} errors={{ cityRef: errors.cityRef, warehouseRef: errors.warehouseRef }} />
        </section>

        <section className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            Оформлюючи замовлення, ви погоджуєтесь з Офертою і підтверджуєте, що ознайомлені з{" "}
            <a href="/privacy" target="_blank" className="underline underline-offset-4">Повідомленням про обробку персональних даних</a>.
          </p>
          <Tick checked={consentDates} onChange={setConsentDates} label="Нагадувати мені про важливі дати, які я збережу (можна вимкнути будь-коли)" />
          <Tick checked={consentMarketing} onChange={setConsentMarketing} label="Надсилати мені новини та пропозиції Теплопису" />
        </section>
      </div>

      <aside className="h-fit space-y-4 rounded-xl border bg-card p-6 lg:sticky lg:top-20">
        <h2 className="font-medium">Ваше замовлення</h2>
        <ul className="space-y-2 text-sm">
          {rows.map(({ line, item }) => (
            <li key={line.sku} className="flex justify-between gap-4">
              <span className={cn(!item && "text-muted-foreground")}>
                {item?.title ?? "…"} × {line.quantity}
              </span>
              <span className="tabular-nums">{item ? formatUah(item.price * line.quantity) : ""}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between border-t pt-4">
          <span>До сплати</span>
          <span className="text-xl font-semibold tabular-nums">{formatUah(total)}</span>
        </div>
        <p className="text-xs text-muted-foreground">Доставку Новою Поштою оплачує отримувач за тарифами перевізника.</p>
        {problems.length > 0 && (
          <p className="text-sm text-destructive">
            Деяких товарів бракує на складі.{" "}
            <Link href="/shop/cart" className="underline underline-offset-4">
              Змінити кошик
            </Link>
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy || loading || problems.length > 0}>
          {busy && <Loader2 className="animate-spin" />} Перейти до оплати
        </Button>
      </aside>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function Tick({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border", checked ? "border-foreground bg-foreground text-background" : "bg-card")}>
        {checked && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
