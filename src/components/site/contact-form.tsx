"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { getDict, type Locale } from "@/i18n";
import { CONTACT_MESSAGE_MAX } from "@/lib/contact-schema";

type Field = "name" | "contact" | "message";
const EMPTY = { name: "", contact: "", message: "", website: "" };

export function ContactForm({ locale }: { locale: Locale }) {
  const t = getDict(locale).contact;
  const id = useId();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  const set = (k: keyof typeof EMPTY, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function validate() {
    const e: Partial<Record<Field, string>> = {};
    if (!form.name.trim()) e.name = t.fieldErr.name;
    if (form.contact.trim().length < 3) e.contact = t.fieldErr.contact;
    if (form.message.trim().length < 2) e.message = t.fieldErr.message;
    return e;
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      setFormError(t.err.fields);
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, locale }),
      });
      if (res.ok) {
        setState("sent");
        setForm(EMPTY);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { code?: string; fields?: string[] };
      if (data.code === "fields" && data.fields) {
        const fe: Partial<Record<Field, string>> = {};
        for (const f of data.fields) if (f === "name" || f === "contact" || f === "message") fe[f] = t.fieldErr[f];
        setErrors(fe);
        setFormError(t.err.fields);
      } else setFormError(data.code === "tooMany" ? t.err.tooMany : t.err.failed);
      setState("idle");
    } catch {
      setFormError(t.err.network);
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-xl border bg-card p-8">
        <CheckCircle2 className="size-8 text-accent" aria-hidden />
        <p className="mt-4 font-serif text-2xl font-medium">{t.success}</p>
        <p className="mt-2 text-muted-foreground">{t.successNote}</p>
        <Button variant="ghost" className="mt-6 -ms-3" onClick={() => setState("idle")}>
          {t.another}
        </Button>
      </div>
    );
  }

  const err = (f: Field) =>
    errors[f] ? (
      <p id={`${id}-${f}-err`} className="mt-1.5 text-sm text-destructive">
        {errors[f]}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div>
        <Label htmlFor={`${id}-name`}>{t.name}</Label>
        <Input
          id={`${id}-name`}
          className="mt-1.5"
          autoComplete="name"
          maxLength={100}
          dir="auto"
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? `${id}-name-err` : undefined}
        />
        {err("name")}
      </div>
      <div>
        <Label htmlFor={`${id}-contact`}>{t.contactField}</Label>
        <Input
          id={`${id}-contact`}
          className="mt-1.5"
          autoComplete="email"
          maxLength={200}
          dir="ltr"
          value={form.contact}
          onChange={(e) => set("contact", e.target.value)}
          aria-invalid={!!errors.contact}
          aria-describedby={errors.contact ? `${id}-contact-err` : `${id}-contact-hint`}
        />
        {errors.contact ? err("contact") : <p id={`${id}-contact-hint`} className="mt-1.5 text-sm text-muted-foreground">{t.contactHint}</p>}
      </div>
      <div>
        <Label htmlFor={`${id}-message`}>{t.message}</Label>
        <Textarea
          id={`${id}-message`}
          className="mt-1.5"
          rows={6}
          maxLength={CONTACT_MESSAGE_MAX}
          dir="auto"
          value={form.message}
          onChange={(e) => set("message", e.target.value)}
          aria-invalid={!!errors.message}
          aria-describedby={errors.message ? `${id}-message-err` : `${id}-message-hint`}
        />
        {errors.message ? err("message") : <p id={`${id}-message-hint`} className="mt-1.5 text-sm text-muted-foreground">{t.orderNote}</p>}
      </div>

      {/* Пастка для ботів: прихована від людей і від читачів екрана. */}
      <div aria-hidden className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} />
        </label>
      </div>

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <Button type="submit" size="lg" disabled={state === "sending"}>
          {state === "sending" ? t.sending : t.send}
        </Button>
        <p className="text-xs text-muted-foreground sm:max-w-64">
          {t.privacy}{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
            {t.privacyLink}
          </Link>
          .
        </p>
      </div>
    </form>
  );
}
