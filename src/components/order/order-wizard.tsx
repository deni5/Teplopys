"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarX, Check, Loader2, MapPin } from "lucide-react";
import { LanguageSwitcher } from "@/components/site/chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { getDict, INTL_LOCALE, lp, type Dict, type Locale } from "@/i18n";
import { addDays, formatDay, formatMoment, kyivNow } from "@/lib/dates";
import { OCCASIONS, WAX_COLORS, type CheckoutInput } from "@/lib/order-schema";
import { cn, formatUah } from "@/lib/utils";

export type WizardMedia = { code: string; title: string; description: string | null; max_chars: number; price_minor: number };
export type WizardStyle = { code: string; title: string; tool_name: string; extra_price_minor: number };
export type WizardTemplate = { occasion: string; title: string; body: string };
export type WizardDesign = { code: string; title: string; image_path: string; price_minor: number };
type City = { ref: string; name: string; region: string };
type Warehouse = { ref: string; name: string };
type ErrCode = keyof Dict["order"]["err"];
type Quote =
  | { ok: false; reason: string; code?: ErrCode }
  | {
      ok: true;
      earliestDelivery: string;
      desiredDate: string | null;
      desiredFeasible: boolean | null;
      latestOrderAt: string | null;
      promisedDelivery: string;
    };
type QuoteState = { loading: boolean; data: Quote | null };
type SetField = <K extends keyof CheckoutInput>(key: K, value: CheckoutInput[K]) => void;

type Props = {
  locale?: Locale;
  partner: { slug: string; company_name: string; is_sandbox: boolean } | null;
  qrCode?: string;
  initialDesign?: string;
  media: WizardMedia[];
  styles: WizardStyle[];
  templates: WizardTemplate[];
  designs: WizardDesign[];
};

/** Дизайни друкуються лише на листівках формату A6. */
const supportsDesign = (mediaCode?: string) => !!mediaCode?.endsWith("_a6");

export function OrderWizard({ locale = "uk", partner, qrCode, initialDesign, media, styles, templates, designs }: Props) {
  const t = getDict(locale);
  const o = t.order;
  const intl = INTL_LOCALE[locale];
  const day = (ymd: string) => formatDay(ymd, intl);
  const errText = (code: string | undefined, fallback: string) => (code && code in o.err ? (o.err[code as ErrCode] as string) : fallback);

  const [step, setStep] = useState(0);
  const firstA6 = media.find((m) => supportsDesign(m.code))?.code;
  const startDesign = designs.find((d) => d.code === initialDesign)?.code;
  const [form, setForm] = useState<Partial<CheckoutInput>>({
    occasion: "birthday",
    mediaCode: startDesign && firstA6 ? firstA6 : media[0]?.code,
    designCode: startDesign,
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
    const timer = setTimeout(() => {
      setQuote((q) => ({ ...q, loading: true }));
      fetch(`/api/schedule/quote?${params}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: Quote & { error?: string; code?: ErrCode }) =>
          setQuote({ loading: false, data: d.error ? { ok: false, reason: d.error, code: d.code } : d }),
        )
        .catch((e) => {
          if (e?.name !== "AbortError") setQuote({ loading: false, data: { ok: false, reason: "", code: "checkFailed" } });
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [step, form.cityRef, form.mediaCode, form.styleCode, form.desiredDeliveryDate]);

  const set: SetField = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const selectedMedia = media.find((m) => m.code === form.mediaCode);
  const selectedStyle = styles.find((s) => s.code === form.styleCode);
  const designAllowed = supportsDesign(form.mediaCode);
  const selectedDesign = designAllowed ? designs.find((d) => d.code === form.designCode) : undefined;
  const total = (selectedMedia?.price_minor ?? 0) + (selectedStyle?.extra_price_minor ?? 0) + (selectedDesign?.price_minor ?? 0);
  const textLength = form.cardText?.trim().length ?? 0;
  const maxChars = selectedMedia?.max_chars ?? 220;
  const mediaTitle = (m?: WizardMedia) => (m ? (t.catalog.media[m.code]?.title ?? m.title) : "");
  const styleTitle = (s?: WizardStyle) => (s ? (t.catalog.styles[s.code]?.title ?? s.title) : "");
  const designTitle = (d?: WizardDesign) => (d ? (t.catalog.designs[d.code] ?? d.title) : o.designNone);
  const quoteReason = (q: Extract<Quote, { ok: false }>) => errText(q.code, q.reason);

  function validate(current: number) {
    const e: Record<string, string> = {};
    if (current === 0 && !form.mediaCode) e.mediaCode = o.err.paper;
    if (current === 1 && !form.styleCode) e.styleCode = o.err.style;
    if (current === 2) {
      if (!textLength) e.cardText = o.err.text;
      else if (textLength > maxChars) e.cardText = o.err.tooLong(maxChars);
    }
    if (current === 3) {
      if (!form.recipientName || form.recipientName.trim().length < 2) e.recipientName = o.err.name;
      if (!/^\+380\d{9}$/.test(form.recipientPhone ?? "")) e.recipientPhone = o.err.phone;
      if (!form.cityRef) e.cityRef = o.err.city;
      if (!form.warehouseRef) e.warehouseRef = o.err.warehouse;
      if (form.cityRef && quote.loading) e.desiredDeliveryDate = o.err.wait;
      else if (quote.data && !quote.data.ok) e.desiredDeliveryDate = quoteReason(quote.data);
      else if (quote.data?.ok && quote.data.desiredFeasible === false) e.desiredDeliveryDate = o.err.late;
    }
    if (current === 4 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.customerEmail ?? "")) {
      e.customerEmail = o.err.email;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function next() {
    if (!validate(step)) return;
    setStep((s) => Math.min(s + 1, o.steps.length - 1));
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
        body: JSON.stringify({
          ...form,
          designCode: designAllowed ? form.designCode : undefined,
          locale,
          partnerSlug: partner?.slug,
          qrCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(errText(data.code, locale === "uk" ? (data.error ?? o.err.create) : o.err.create));
        if (data.fieldErrors && locale === "uk") setErrors(data.fieldErrors);
        setSubmitting(false);
        return;
      }
      window.location.assign(data.payUrl);
    } catch {
      setSubmitError(o.err.network);
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pb-36 pt-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <Link href={lp(locale)} className="font-serif text-lg italic">
            {t.common.brand}
          </Link>
          {partner && <p className="text-xs text-muted-foreground">{partner.company_name}</p>}
        </div>
        <div className="flex items-center gap-1">
          <LanguageSwitcher locale={locale} path={partner ? `/order/${partner.slug}` : "/order"} />
          {partner?.is_sandbox ? <Badge variant="warning">Sandbox</Badge> : <Badge variant="accent">{o.test}</Badge>}
        </div>
      </header>

      <nav aria-label={o.stepsLabel} className="mt-8">
        <div className="flex gap-1.5">
          {o.steps.map((label, i) => (
            <div key={label} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-foreground" : "bg-border")} />
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {o.stepOf(step + 1, o.steps.length)} · <span className="text-foreground">{o.steps[step]}</span>
        </p>
      </nav>

      <section className="mt-8 flex-1">
        {step === 0 && (
          <div className="space-y-8">
            <Fieldset legend={o.occasion}>
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((oc) => (
                  <Chip key={oc.value} active={form.occasion === oc.value} onClick={() => set("occasion", oc.value)}>
                    {t.catalog.occasions[oc.value]}
                  </Chip>
                ))}
              </div>
            </Fieldset>

            <Fieldset legend={o.paper} error={errors.mediaCode}>
              <div className="grid gap-2">
                {media.map((m) => (
                  <Option key={m.code} active={form.mediaCode === m.code} onClick={() => set("mediaCode", m.code)}>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-medium">{mediaTitle(m)}</span>
                      <span dir="ltr" className="tabular-nums">{formatUah(m.price_minor)}</span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t.catalog.media[m.code]?.desc ?? m.description ?? ""} · {o.upToChars(m.max_chars)}
                    </p>
                  </Option>
                ))}
              </div>
            </Fieldset>

            {designs.length > 0 && (
              <Fieldset legend={o.design}>
                {designAllowed ? (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                    <DesignTile active={!form.designCode} onClick={() => set("designCode", undefined)} title={o.designNone} price={o.designIncluded}>
                      <span className="flex size-full items-center justify-center p-2 text-center text-xs text-muted-foreground">{o.designNoneHint}</span>
                    </DesignTile>
                    {designs.map((d) => (
                      <DesignTile
                        key={d.code}
                        active={form.designCode === d.code}
                        onClick={() => set("designCode", d.code)}
                        title={designTitle(d)}
                        price={d.price_minor ? `+${formatUah(d.price_minor)}` : o.designIncluded}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={d.image_path} alt="" className="size-full object-cover" />
                      </DesignTile>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg bg-secondary px-4 py-3 text-sm text-muted-foreground">{o.designA6Only}</p>
                )}
              </Fieldset>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-8">
            <Fieldset legend={o.handwriting} error={errors.styleCode}>
              <div className="grid gap-2">
                {styles.map((s) => (
                  <Option key={s.code} active={form.styleCode === s.code} onClick={() => set("styleCode", s.code)}>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-medium">{styleTitle(s)}</span>
                      <span dir={s.extra_price_minor ? "ltr" : undefined} className="text-sm text-muted-foreground">
                        {s.extra_price_minor ? `+${formatUah(s.extra_price_minor)}` : o.noExtra}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{t.catalog.styles[s.code]?.tool ?? s.tool_name}</p>
                  </Option>
                ))}
              </div>
            </Fieldset>
            <Fieldset legend={o.wax}>
              <div className="flex flex-wrap gap-2">
                {WAX_COLORS.map((w) => (
                  <Chip key={w.value} active={form.waxSealColor === w.value} onClick={() => set("waxSealColor", w.value)}>
                    <span
                      className={cn("size-3.5 rounded-full", w.value === "none" && "border border-dashed border-muted-foreground")}
                      style={{ background: w.swatch }}
                    />
                    {t.catalog.wax[w.value]}
                  </Chip>
                ))}
              </div>
            </Fieldset>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <Fieldset legend={o.text} error={errors.cardText}>
              <Textarea
                value={form.cardText}
                onChange={(e) => set("cardText", e.target.value)}
                rows={6}
                dir="auto"
                placeholder={o.textPlaceholder}
                aria-invalid={!!errors.cardText}
              />
              <div className="mt-2 flex justify-between gap-4 text-xs">
                <span className="text-muted-foreground">{o.textHint}</span>
                <span className={cn("shrink-0 whitespace-nowrap ps-4 tabular-nums", textLength > maxChars ? "text-destructive" : "text-muted-foreground")}>
                  {textLength} / {maxChars}
                </span>
              </div>
            </Fieldset>
            {locale === "uk" && templates.filter((tp) => tp.occasion === form.occasion).length > 0 && (
              <Fieldset legend={o.hints}>
                <div className="flex flex-wrap gap-2">
                  {templates
                    .filter((tp) => tp.occasion === form.occasion)
                    .map((tp) => (
                      <Chip key={tp.title} onClick={() => set("cardText", tp.body)}>
                        {tp.title}
                      </Chip>
                    ))}
                </div>
              </Fieldset>
            )}
            {textLength > 0 && (
              <figure className="flex gap-5 rounded-xl border bg-card p-6">
                {selectedDesign && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedDesign.image_path} alt="" className="hidden aspect-[2/3] w-24 shrink-0 rounded-[3px] object-cover ring-1 ring-foreground/5 sm:block" />
                )}
                <div className="min-w-0">
                  <blockquote dir="auto" className="whitespace-pre-wrap font-serif text-xl italic leading-relaxed">
                    {form.cardText}
                  </blockquote>
                  <figcaption className="mt-4 text-xs text-muted-foreground">
                    {o.preview} · {selectedDesign ? `${designTitle(selectedDesign)} · ` : ""}
                    {mediaTitle(selectedMedia)} · {styleTitle(selectedStyle)}
                  </figcaption>
                </div>
              </figure>
            )}
          </div>
        )}

        {step === 3 && <RecipientStep t={t} day={day} intl={intl} form={form} errors={errors} set={set} setForm={setForm} quote={quote} quoteReason={quoteReason} />}

        {step === 4 && (
          <div className="space-y-8">
            <Fieldset legend={o.email} error={errors.customerEmail}>
              <Input
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                value={form.customerEmail ?? ""}
                onChange={(e) => set("customerEmail", e.target.value)}
                placeholder="you@example.com"
                aria-invalid={!!errors.customerEmail}
              />
            </Fieldset>

            <dl className="divide-y rounded-xl border bg-card text-sm">
              {designAllowed && <SummaryRow label={o.sumDesign} value={designTitle(selectedDesign)} />}
              <SummaryRow label={o.sumPaper} value={mediaTitle(selectedMedia)} />
              <SummaryRow label={o.sumStyle} value={styleTitle(selectedStyle)} />
              <SummaryRow label={o.sumWax} value={form.waxSealColor ? t.catalog.wax[form.waxSealColor] : undefined} />
              <SummaryRow label={o.sumRecipient} value={`${form.recipientName ?? ""}, ${form.cityName ?? ""}`} />
              <SummaryRow label={o.sumDelivery} value={form.warehouseName} />
              {quote.data?.ok && <SummaryRow label={o.sumAtBranch} value={o.sumBy(day(quote.data.promisedDelivery))} />}
              <div className="flex items-baseline justify-between px-4 py-4">
                <dt className="font-medium">{o.toPay}</dt>
                <dd dir="ltr" className="text-lg font-semibold tabular-nums">{formatUah(total)}</dd>
              </div>
            </dl>

            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                {o.legal}{" "}
                <Link href="/privacy" className="underline underline-offset-4">{o.privacyLink}</Link>
              </p>
              <Checkbox checked={!!form.consentDateReminders} onChange={(v) => set("consentDateReminders", v)} label={o.consentDates} />
              <Checkbox checked={!!form.consentMarketing} onChange={(v) => set("consentMarketing", v)} label={o.consentNews} />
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
            <p className="text-xs text-muted-foreground">{o.total}</p>
            <p dir="ltr" className="font-semibold tabular-nums">{formatUah(total)}</p>
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="ghost" size="icon" aria-label={o.back} onClick={() => setStep((s) => s - 1)} disabled={submitting}>
                <ArrowLeft className="rtl:rotate-180" />
              </Button>
            )}
            {step < o.steps.length - 1 ? (
              <Button onClick={next}>
                {o.next} <ArrowRight className="rtl:rotate-180" />
              </Button>
            ) : (
              <Button variant="accent" onClick={submit} disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" /> : null}
                {o.pay}
              </Button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

function RecipientStep({
  t,
  day,
  intl,
  form,
  errors,
  set,
  setForm,
  quote,
  quoteReason,
}: {
  t: Dict;
  day: (ymd: string) => string;
  intl: string;
  form: Partial<CheckoutInput>;
  errors: Record<string, string>;
  set: SetField;
  setForm: React.Dispatch<React.SetStateAction<Partial<CheckoutInput>>>;
  quote: QuoteState;
  quoteReason: (q: Extract<Quote, { ok: false }>) => string;
}) {
  const o = t.order;
  const [cityQuery, setCityQuery] = useState(form.cityName ?? "");
  const [cities, setCities] = useState<City[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [cityOpen, setCityOpen] = useState(false);

  useEffect(() => {
    if (!cityOpen) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/np/cities?q=${encodeURIComponent(cityQuery)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setCities(d.cities ?? []))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(timer);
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
      <Fieldset legend={o.recipientName} error={errors.recipientName}>
        <Input
          autoComplete="name"
          dir="auto"
          value={form.recipientName ?? ""}
          onChange={(e) => set("recipientName", e.target.value)}
          aria-invalid={!!errors.recipientName}
        />
      </Fieldset>
      <Fieldset legend={o.recipientPhone} error={errors.recipientPhone}>
        <Input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          value={form.recipientPhone ?? "+380"}
          onChange={(e) => {
            const digits = e.target.value.replace(/[^\d]/g, "").replace(/^380/, "");
            set("recipientPhone", `+380${digits.slice(0, 9)}`);
          }}
          aria-invalid={!!errors.recipientPhone}
        />
        <p className="mt-2 text-xs text-muted-foreground">{o.phoneHint}</p>
      </Fieldset>

      <Fieldset legend={o.city} error={errors.cityRef}>
        <div className="relative">
          <MapPin className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="ps-10"
            value={cityQuery}
            placeholder={o.cityPlaceholder}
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
                    className="flex w-full items-baseline justify-between px-4 py-2.5 text-start text-sm hover:bg-secondary"
                    onClick={() => {
                      setForm((f) => ({ ...f, cityRef: c.ref, cityName: c.name, warehouseRef: undefined, warehouseName: undefined }));
                      setCityQuery(c.name);
                      setCityOpen(false);
                    }}
                  >
                    {c.name}
                    <span className="text-xs text-muted-foreground">{o.region(c.region)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Fieldset>

      {form.cityRef && (
        <Fieldset legend={o.warehouse} error={errors.warehouseRef}>
          <div className="grid max-h-72 gap-2 overflow-y-auto">
            {warehouses.map((w) => (
              <Option key={w.ref} active={form.warehouseRef === w.ref} onClick={() => setForm((f) => ({ ...f, warehouseRef: w.ref, warehouseName: w.name }))}>
                <span className="text-sm">{w.name}</span>
              </Option>
            ))}
          </div>
        </Fieldset>
      )}

      {form.cityRef && <DeliveryDate t={t} day={day} intl={intl} form={form} set={set} quote={quote} quoteReason={quoteReason} error={errors.desiredDeliveryDate} />}
    </div>
  );
}

function DeliveryDate({
  t,
  day,
  intl,
  form,
  set,
  quote,
  quoteReason,
  error,
}: {
  t: Dict;
  day: (ymd: string) => string;
  intl: string;
  form: Partial<CheckoutInput>;
  set: SetField;
  quote: QuoteState;
  quoteReason: (q: Extract<Quote, { ok: false }>) => string;
  error?: string;
}) {
  const o = t.order;
  const today = kyivNow().ymd;
  const q = quote.data;
  return (
    <Fieldset legend={o.when}>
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
            {o.anyDate}
          </Button>
        )}
      </div>
      <div id="delivery-quote" aria-live="polite" className="mt-3 text-sm">
        {quote.loading && !q && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> {o.checking}
          </p>
        )}
        {q && !q.ok && <p className="rounded-lg bg-destructive/10 px-4 py-3 text-destructive">{quoteReason(q)}</p>}
        {q?.ok && q.desiredFeasible === true && (
          <p className="flex gap-3 rounded-lg bg-success/10 px-4 py-3">
            <CalendarCheck className="mt-0.5 size-4 shrink-0 text-success" />
            <span>
              {o.feasible(day(q.promisedDelivery))}
              {q.latestOrderAt && <> {o.orderBy(formatMoment(q.latestOrderAt, intl))}</>}
            </span>
          </p>
        )}
        {q?.ok && q.desiredFeasible === false && (
          <div className="flex gap-3 rounded-lg bg-destructive/10 px-4 py-3">
            <CalendarX className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div>
              <p>{o.infeasible(day(q.desiredDate!), day(q.earliestDelivery))}</p>
              <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => set("desiredDeliveryDate", q.earliestDelivery)}>
                {o.pick(day(q.earliestDelivery))}
              </Button>
            </div>
          </div>
        )}
        {q?.ok && q.desiredFeasible === null && <p className="text-muted-foreground">{o.earliestOnly(day(q.earliestDelivery))}</p>}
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
        "relative w-full rounded-xl border bg-card px-4 py-3.5 text-start transition-colors",
        active ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/30",
      )}
    >
      {children}
    </button>
  );
}

function DesignTile({
  active,
  onClick,
  title,
  price,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  price: string;
  children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="group text-start">
      <span
        className={cn(
          "relative block aspect-[2/3] overflow-hidden rounded-[3px] bg-card ring-1 transition-shadow",
          active ? "ring-2 ring-foreground" : "ring-foreground/10 group-hover:ring-foreground/30",
        )}
      >
        {children}
        {active && (
          <span className="absolute end-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background">
            <Check className="size-3" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="mt-1.5 block text-xs leading-tight">{title}</span>
      <span dir="auto" className="block text-xs text-muted-foreground">{price}</span>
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
      <dd className="text-end">{value || "-"}</dd>
    </div>
  );
}
