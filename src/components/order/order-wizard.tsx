"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarX, Check, Loader2, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { addDays, formatDay, formatMoment, kyivNow } from "@/lib/dates";
import { OCCASIONS, WAX_COLORS, type CheckoutInput } from "@/lib/order-schema";
import { cn, formatUah } from "@/lib/utils";

export type WizardMedia = { code: string; title: string; description: string | null; max_chars: number; price_minor: number };
export type WizardStyle = { code: string; title: string; tool_name: string; extra_price_minor: number };
export type WizardTemplate = { occasion: string; title: string; body: string };
type City = { ref: string; name: string; region: string };
type Warehouse = { ref: string; name: string };
type Quote =
  | { ok: false; reason: string }
  | {
      ok: true;
      earliestDelivery: string;
      desiredDate: string | null;
      desiredFeasible: boolean | null;
      latestOrderAt: string | null;
      promisedDelivery: string;
    };
type QuoteState = { loading: boolean; data: Quote | null };

const STEPS = ["Привід і папір", "Почерк", "Текст", "Отримувач", "Оплата"] as const;

type Props = {
  partner: { slug: string; company_name: string; is_sandbox: boolean } | null;
  qrCode?: string;
  media: WizardMedia[];
  styles: WizardStyle[];
  templates: WizardTemplate[];
};

export function OrderWizard({ partner, qrCode, media, styles, templates }: Props) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Partial<CheckoutInput>>({
    occasion: "birthday",
    mediaCode: media[0]?.code,
    styleCode: styles[0]?.code,
    waxSealColor: "red",
    cardText: "",
    recipientPhone: "+380",
    consentMarketing: false,
    consentDateReminders: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteState>({ loading: false, data: null });

  // Перевірка строку: щойно відомі місто, папір і почерк, а також після зміни бажаної дати.
  useEffect(() => {
    if (step < 3 || !form.cityRef || !form.mediaCode || !form.styleCode) return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({ media: form.mediaCode, style: form.styleCode, city: form.cityRef });
    if (form.desiredDeliveryDate) params.set("date", form.desiredDeliveryDate);
    const t = setTimeout(() => {
      setQuote((q) => ({ ...q, loading: true }));
      fetch(`/api/schedule/quote?${params}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: Quote & { error?: string }) =>
          setQuote({ loading: false, data: d.error ? { ok: false, reason: d.error } : d }),
        )
        .catch((e) => {
          if (e?.name !== "AbortError") setQuote({ loading: false, data: { ok: false, reason: "Не вдалося перевірити строк" } });
        });
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [step, form.cityRef, form.mediaCode, form.styleCode, form.desiredDeliveryDate]);

  const set = <K extends keyof CheckoutInput>(key: K, value: CheckoutInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const selectedMedia = media.find((m) => m.code === form.mediaCode);
  const selectedStyle = styles.find((s) => s.code === form.styleCode);
  const total = (selectedMedia?.price_minor ?? 0) + (selectedStyle?.extra_price_minor ?? 0);
  const textLength = form.cardText?.trim().length ?? 0;
  const maxChars = selectedMedia?.max_chars ?? 220;

  function validate(current: number) {
    const e: Record<string, string> = {};
    if (current === 0 && !form.mediaCode) e.mediaCode = "Оберіть папір";
    if (current === 1 && !form.styleCode) e.styleCode = "Оберіть почерк";
    if (current === 2) {
      if (!textLength) e.cardText = "Напишіть текст листівки";
      else if (textLength > maxChars) e.cardText = `Не більше ${maxChars} символів для цього паперу`;
    }
    if (current === 3) {
      if (!form.recipientName || form.recipientName.trim().length < 2) e.recipientName = "Вкажіть ім'я отримувача";
      if (!/^\+380\d{9}$/.test(form.recipientPhone ?? "")) e.recipientPhone = "Телефон у форматі +380XXXXXXXXX";
      if (!form.cityRef) e.cityRef = "Оберіть місто";
      if (!form.warehouseRef) e.warehouseRef = "Оберіть відділення";
      if (form.cityRef && quote.loading) e.desiredDeliveryDate = "Зачекайте, перевіряємо строк";
      else if (quote.data && !quote.data.ok) e.desiredDeliveryDate = quote.data.reason;
      else if (quote.data?.ok && quote.data.desiredFeasible === false) e.desiredDeliveryDate = "На цю дату вже не встигаємо";
    }
    if (current === 4 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.customerEmail ?? "")) {
      e.customerEmail = "Вкажіть коректний email";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function next() {
    if (!validate(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    if (!validate(4)) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, partnerSlug: partner?.slug, qrCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Не вдалося створити замовлення");
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setSubmitting(false);
        return;
      }
      window.location.assign(data.payUrl);
    } catch {
      setSubmitError("Немає зв'язку з сервером. Спробуйте ще раз.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pb-36 pt-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="font-serif text-lg italic">Теплопис</p>
          {partner && <p className="text-xs text-muted-foreground">{partner.company_name}</p>}
        </div>
        {partner?.is_sandbox ? <Badge variant="warning">Sandbox</Badge> : <Badge variant="accent">Тест</Badge>}
      </header>

      <nav aria-label="Кроки замовлення" className="mt-8">
        <div className="flex gap-1.5">
          {STEPS.map((label, i) => (
            <div key={label} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-foreground" : "bg-border")} />
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Крок {step + 1} з {STEPS.length} · <span className="text-foreground">{STEPS[step]}</span>
        </p>
      </nav>

      <section className="mt-8 flex-1">
        {step === 0 && (
          <div className="space-y-8">
            <Fieldset legend="Привід">
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((o) => (
                  <Chip key={o.value} active={form.occasion === o.value} onClick={() => set("occasion", o.value)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </Fieldset>
            <Fieldset legend="Папір" error={errors.mediaCode}>
              <div className="grid gap-2">
                {media.map((m) => (
                  <Option key={m.code} active={form.mediaCode === m.code} onClick={() => set("mediaCode", m.code)}>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-medium">{m.title}</span>
                      <span className="tabular-nums">{formatUah(m.price_minor)}</span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {m.description ? `${m.description} · ` : ""}до {m.max_chars} символів
                    </p>
                  </Option>
                ))}
              </div>
            </Fieldset>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-8">
            <Fieldset legend="Почерк" error={errors.styleCode}>
              <div className="grid gap-2">
                {styles.map((s) => (
                  <Option key={s.code} active={form.styleCode === s.code} onClick={() => set("styleCode", s.code)}>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-medium">{s.title}</span>
                      <span className="text-sm text-muted-foreground">
                        {s.extra_price_minor ? `+${formatUah(s.extra_price_minor)}` : "без доплати"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{s.tool_name}</p>
                  </Option>
                ))}
              </div>
            </Fieldset>
            <Fieldset legend="Сургучева печатка">
              <div className="flex flex-wrap gap-2">
                {WAX_COLORS.map((w) => (
                  <Chip key={w.value} active={form.waxSealColor === w.value} onClick={() => set("waxSealColor", w.value)}>
                    <span
                      className={cn("size-3.5 rounded-full", w.value === "none" && "border border-dashed border-muted-foreground")}
                      style={{ background: w.swatch }}
                    />
                    {w.label}
                  </Chip>
                ))}
              </div>
            </Fieldset>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <Fieldset legend="Текст листівки" error={errors.cardText}>
              <Textarea
                value={form.cardText}
                onChange={(e) => set("cardText", e.target.value)}
                rows={6}
                placeholder="Напишіть так, як сказали б особисто…"
                aria-invalid={!!errors.cardText}
              />
              <div className="mt-2 flex justify-between gap-4 text-xs">
                <span className="text-muted-foreground">Каліграф перепише текст дослівно, з вашою пунктуацією.</span>
                <span className={cn("shrink-0 whitespace-nowrap pl-4 tabular-nums", textLength > maxChars ? "text-destructive" : "text-muted-foreground")}>
                  {textLength} / {maxChars}
                </span>
              </div>
            </Fieldset>
            {templates.filter((t) => t.occasion === form.occasion).length > 0 && (
              <Fieldset legend="Підказки">
                <div className="flex flex-wrap gap-2">
                  {templates
                    .filter((t) => t.occasion === form.occasion)
                    .map((t) => (
                      <Chip key={t.title} onClick={() => set("cardText", t.body)}>
                        {t.title}
                      </Chip>
                    ))}
                </div>
              </Fieldset>
            )}
            {textLength > 0 && (
              <figure className="rounded-xl border bg-card p-8">
                <blockquote className="whitespace-pre-wrap font-serif text-xl italic leading-relaxed">{form.cardText}</blockquote>
                <figcaption className="mt-4 text-xs text-muted-foreground">
                  Попередній перегляд · {selectedMedia?.title} · {selectedStyle?.title}
                </figcaption>
              </figure>
            )}
          </div>
        )}

        {step === 3 && (
          <RecipientStep form={form} errors={errors} set={set} setForm={setForm} quote={quote} />
        )}

        {step === 4 && (
          <div className="space-y-8">
            <Fieldset legend="Ваш email для чека і статусу" error={errors.customerEmail}>
              <Input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={form.customerEmail ?? ""}
                onChange={(e) => set("customerEmail", e.target.value)}
                placeholder="you@example.com"
                aria-invalid={!!errors.customerEmail}
              />
            </Fieldset>

            <dl className="divide-y rounded-xl border bg-card text-sm">
              <SummaryRow label="Папір" value={selectedMedia?.title} />
              <SummaryRow label="Почерк" value={selectedStyle?.title} />
              <SummaryRow label="Сургуч" value={WAX_COLORS.find((w) => w.value === form.waxSealColor)?.label} />
              <SummaryRow label="Отримувач" value={`${form.recipientName ?? ""}, ${form.cityName ?? ""}`} />
              <SummaryRow label="Доставка" value={form.warehouseName} />
              {quote.data?.ok && (
                <SummaryRow label="У відділенні" value={`до ${formatDay(quote.data.promisedDelivery)}`} />
              )}
              <div className="flex items-baseline justify-between px-4 py-4">
                <dt className="font-medium">До сплати</dt>
                <dd className="text-lg font-semibold tabular-nums">{formatUah(total)}</dd>
              </div>
            </dl>

            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                Оформлюючи замовлення, ви погоджуєтесь з Офертою і підтверджуєте, що ознайомлені з{" "}
                <a href="/privacy" className="underline underline-offset-4">Повідомленням про обробку персональних даних</a>.
                Дані отримувача використовуються лише для доставки і видаляються через 14 днів після неї.
              </p>
              <Checkbox
                checked={!!form.consentDateReminders}
                onChange={(v) => set("consentDateReminders", v)}
                label="Нагадувати мені про важливі дати, які я збережу (можна вимкнути будь-коли)"
              />
              <Checkbox
                checked={!!form.consentMarketing}
                onChange={(v) => set("consentMarketing", v)}
                label="Надсилати мені новини та пропозиції Теплопису"
              />
            </div>

            {submitError && (
              <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {submitError}
              </p>
            )}
          </div>
        )}
      </section>

      <footer className="fixed inset-x-0 bottom-0 border-t bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-xs text-muted-foreground">Разом</p>
            <p className="font-semibold tabular-nums">{formatUah(total)}</p>
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="ghost" size="icon" aria-label="Назад" onClick={() => setStep((s) => s - 1)} disabled={submitting}>
                <ArrowLeft />
              </Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button onClick={next}>
                Далі <ArrowRight />
              </Button>
            ) : (
              <Button variant="accent" onClick={submit} disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" /> : null}
                Перейти до оплати
              </Button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

function RecipientStep({
  form,
  errors,
  set,
  setForm,
  quote,
}: {
  form: Partial<CheckoutInput>;
  errors: Record<string, string>;
  set: <K extends keyof CheckoutInput>(key: K, value: CheckoutInput[K]) => void;
  setForm: React.Dispatch<React.SetStateAction<Partial<CheckoutInput>>>;
  quote: QuoteState;
}) {
  const [cityQuery, setCityQuery] = useState(form.cityName ?? "");
  const [cities, setCities] = useState<City[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [cityOpen, setCityOpen] = useState(false);

  useEffect(() => {
    if (!cityOpen) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/np/cities?q=${encodeURIComponent(cityQuery)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setCities(d.cities ?? []))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [cityQuery, cityOpen]);

  useEffect(() => {
    if (!form.cityRef) return;
    fetch(`/api/np/warehouses?city=${encodeURIComponent(form.cityRef)}`)
      .then((r) => r.json())
      .then((d) => setWarehouses(d.warehouses ?? []))
      .catch(() => setWarehouses([]));
  }, [form.cityRef]);

  return (
    <div className="space-y-6">
      <Fieldset legend="Ім'я та прізвище отримувача" error={errors.recipientName}>
        <Input
          autoComplete="name"
          value={form.recipientName ?? ""}
          onChange={(e) => set("recipientName", e.target.value)}
          aria-invalid={!!errors.recipientName}
        />
      </Fieldset>
      <Fieldset legend="Телефон отримувача" error={errors.recipientPhone}>
        <Input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={form.recipientPhone ?? "+380"}
          onChange={(e) => {
            const digits = e.target.value.replace(/[^\d]/g, "").replace(/^380/, "");
            set("recipientPhone", `+380${digits.slice(0, 9)}`);
          }}
          aria-invalid={!!errors.recipientPhone}
        />
        <p className="mt-2 text-xs text-muted-foreground">Потрібен Новій Пошті для отримання. Каліграф його не бачить.</p>
      </Fieldset>

      <Fieldset legend="Місто" error={errors.cityRef}>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-10"
            value={cityQuery}
            placeholder="Почніть вводити назву"
            onFocus={() => setCityOpen(true)}
            onChange={(e) => {
              setCityQuery(e.target.value);
              setCityOpen(true);
              setForm((f) => ({ ...f, cityRef: undefined, cityName: undefined, warehouseRef: undefined, warehouseName: undefined }));
            }}
            aria-invalid={!!errors.cityRef}
          />
          {cityOpen && cities.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border bg-card shadow-sm">
              {cities.map((c) => (
                <li key={c.ref}>
                  <button
                    type="button"
                    className="flex w-full items-baseline justify-between px-4 py-2.5 text-left text-sm hover:bg-secondary"
                    onClick={() => {
                      setForm((f) => ({ ...f, cityRef: c.ref, cityName: c.name, warehouseRef: undefined, warehouseName: undefined }));
                      setCityQuery(c.name);
                      setCityOpen(false);
                    }}
                  >
                    {c.name}
                    <span className="text-xs text-muted-foreground">{c.region} обл.</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Fieldset>

      {form.cityRef && (
        <Fieldset legend="Відділення Нової Пошти" error={errors.warehouseRef}>
          <div className="grid max-h-72 gap-2 overflow-y-auto">
            {warehouses.map((w) => (
              <Option
                key={w.ref}
                active={form.warehouseRef === w.ref}
                onClick={() => setForm((f) => ({ ...f, warehouseRef: w.ref, warehouseName: w.name }))}
              >
                <span className="text-sm">{w.name}</span>
              </Option>
            ))}
          </div>
        </Fieldset>
      )}

      {form.cityRef && <DeliveryDate form={form} set={set} quote={quote} error={errors.desiredDeliveryDate} />}
    </div>
  );
}

function DeliveryDate({
  form,
  set,
  quote,
  error,
}: {
  form: Partial<CheckoutInput>;
  set: <K extends keyof CheckoutInput>(key: K, value: CheckoutInput[K]) => void;
  quote: QuoteState;
  error?: string;
}) {
  const today = kyivNow().ymd;
  const q = quote.data;
  return (
    <Fieldset legend="Коли листівка потрібна отримувачу">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          className="w-auto"
          min={today}
          max={addDays(today, 60)}
          value={form.desiredDeliveryDate ?? ""}
          onChange={(e) => set("desiredDeliveryDate", e.target.value || undefined)}
          aria-describedby="delivery-quote"
        />
        {form.desiredDeliveryDate && (
          <Button type="button" variant="ghost" size="sm" onClick={() => set("desiredDeliveryDate", undefined)}>
            Будь-коли
          </Button>
        )}
      </div>
      <div id="delivery-quote" aria-live="polite" className="mt-3 text-sm">
        {quote.loading && !q && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Перевіряємо графік каліграфа…
          </p>
        )}
        {q && !q.ok && <p className="rounded-lg bg-destructive/10 px-4 py-3 text-destructive">{q.reason}</p>}
        {q?.ok && q.desiredFeasible === true && (
          <p className="flex gap-3 rounded-lg bg-success/10 px-4 py-3">
            <CalendarCheck className="mt-0.5 size-4 shrink-0 text-success" />
            <span>
              Встигаємо: листівка буде у відділенні до {formatDay(q.promisedDelivery)}.
              {q.latestOrderAt && <> Оформіть замовлення до {formatMoment(q.latestOrderAt)}.</>}
            </span>
          </p>
        )}
        {q?.ok && q.desiredFeasible === false && (
          <div className="flex gap-3 rounded-lg bg-destructive/10 px-4 py-3">
            <CalendarX className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div>
              <p>
                На {formatDay(q.desiredDate!)} вже не встигаємо. Найраніше листівка буде у відділенні{" "}
                {formatDay(q.earliestDelivery)}.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => set("desiredDeliveryDate", q.earliestDelivery)}
              >
                Обрати {formatDay(q.earliestDelivery)}
              </Button>
            </div>
          </div>
        )}
        {q?.ok && q.desiredFeasible === null && (
          <p className="text-muted-foreground">
            Найраніше листівка буде у відділенні {formatDay(q.earliestDelivery)}. Вкажіть дату, якщо вона потрібна до
            конкретного дня.
          </p>
        )}
        {error && !(q && !q.ok) && q?.desiredFeasible !== false && <p className="mt-2 text-destructive">{error}</p>}
      </div>
    </Fieldset>
  );
}

function Fieldset({ legend, error, children }: { legend: string; error?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium">{legend}</legend>
      {children}
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </fieldset>
  );
}

function Chip({ active, onClick, children }: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
        active ? "border-foreground bg-foreground text-background" : "hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}

function Option({ active, onClick, children }: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "relative w-full rounded-xl border bg-card px-4 py-3.5 text-left transition-colors",
        active ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/30",
      )}
    >
      {children}
    </button>
  );
}

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
          checked ? "border-foreground bg-foreground text-background" : "bg-card",
        )}
      >
        {checked && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function SummaryRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value || "-"}</dd>
    </div>
  );
}
