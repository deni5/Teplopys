"use client";

import { useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

type Result = "success" | "failure" | "pending" | "three_ds_required";

export function MockPayForm({ providerRef, returnPath }: { providerRef: string; returnPath: string }) {
  const [card, setCard] = useState("4111 1111 1111 1111");
  const [exp, setExp] = useState("12/30");
  const [cvc, setCvc] = useState("123");
  const [code, setCode] = useState("");
  const [needs3ds, setNeeds3ds] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function pay() {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/pay/test/${providerRef}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ card, code: needs3ds ? code : undefined }),
    });
    const data = (await res.json().catch(() => ({}))) as { result?: Result; message?: string };

    if (data.result === "three_ds_required") {
      setNeeds3ds(true);
      setBusy(false);
      return;
    }
    if (data.result === "success" || data.result === "pending") {
      if (data.message) setMessage({ kind: "info", text: data.message });
      setTimeout(() => window.location.assign(returnPath), data.message ? 1500 : 300);
      return;
    }
    setMessage({ kind: "error", text: data.message ?? "Оплату не проведено" });
    setNeeds3ds(false);
    setBusy(false);
  }

  return (
    <form
      className="mt-8 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        pay();
      }}
    >
      {!needs3ds ? (
        <>
          <div className="space-y-2">
            <Label htmlFor="card">Номер картки</Label>
            <Input
              id="card"
              inputMode="numeric"
              autoComplete="cc-number"
              value={card}
              onChange={(e) => setCard(e.target.value.replace(/[^\d ]/g, "").slice(0, 19))}
              className="font-mono tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="exp">Термін дії</Label>
              <Input id="exp" inputMode="numeric" autoComplete="cc-exp" value={exp} onChange={(e) => setExp(e.target.value.slice(0, 5))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cvc">CVV</Label>
              <Input id="cvc" inputMode="numeric" autoComplete="cc-csc" value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 3))} />
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-2 rounded-xl border bg-card p-5">
          <p className="font-medium">Підтвердження 3-D Secure</p>
          <p className="text-sm text-muted-foreground">Тестовий банк надіслав код. У тестовому режимі код - 123.</p>
          <Input inputMode="numeric" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
        </div>
      )}

      {message && (
        <p role="alert" className={message.kind === "error" ? "rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive" : "rounded-lg bg-secondary px-4 py-3 text-sm"}>
          {message.text}
        </p>
      )}

      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <Lock />}
        {needs3ds ? "Підтвердити" : "Оплатити"}
      </Button>
      <Button type="button" variant="outline" size="lg" className="w-full" disabled={busy} onClick={() => window.location.assign(returnPath)}>
        Скасувати
      </Button>
    </form>
  );
}
