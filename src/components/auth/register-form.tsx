"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Field = "companyName" | "fullName" | "email" | "phone" | "password" | "termsAccepted";

export function RegisterForm() {
  const [v, setV] = useState({ companyName: "", fullName: "", email: "", phone: "+380", password: "" });
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = k === "phone" ? `+380${e.target.value.replace(/\D/g, "").replace(/^380/, "").slice(0, 9)}` : e.target.value;
    setV((s) => ({ ...s, [k]: value }));
    setErrors((s) => ({ ...s, [k]: undefined }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!terms) {
      setErrors((s) => ({ ...s, termsAccepted: "Потрібно прийняти умови оферти" }));
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/business/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...v, termsAccepted: terms }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Не вдалося зареєструватися");
      if (data.fieldErrors) setErrors(data.fieldErrors);
      setBusy(false);
      return;
    }
    const supabase = createSupabaseBrowserClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: v.email.trim(), password: v.password });
    window.location.assign(signInError ? "/login" : "/business");
  }

  const field = (k: Exclude<Field, "termsAccepted">, label: string, props: React.ComponentProps<"input"> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={v[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="text-sm text-destructive">{errors[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {field("companyName", "Назва компанії або бренду", { autoComplete: "organization", required: true })}
      {field("fullName", "Ваше імʼя та прізвище", { autoComplete: "name", required: true })}
      {field("email", "Робочий email", { type: "email", autoComplete: "email", required: true })}
      {field("phone", "Контактний телефон", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
      {field("password", "Пароль (щонайменше 10 символів)", { type: "password", autoComplete: "new-password", required: true })}

      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <span
          className={cn(
            "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border",
            terms ? "border-foreground bg-foreground text-background" : "bg-card",
            errors.termsAccepted && "border-destructive",
          )}
        >
          {terms && <Check className="size-3.5" strokeWidth={3} />}
        </span>
        <input type="checkbox" className="sr-only" checked={terms} onChange={(e) => { setTerms(e.target.checked); setErrors((s) => ({ ...s, termsAccepted: undefined })); }} />
        <span>
          Приймаю умови{" "}
          <a href="/offer" target="_blank" className="underline underline-offset-4">Договору приєднання (публічної оферти)</a> і
          ознайомлений з{" "}
          <a href="/privacy" target="_blank" className="underline underline-offset-4">Повідомленням про обробку персональних даних</a>
        </span>
      </label>
      {errors.termsAccepted && <p className="text-sm text-destructive">{errors.termsAccepted}</p>}

      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />} Зареєструватися
      </Button>
    </form>
  );
}
