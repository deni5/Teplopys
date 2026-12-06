"use client";

import { useActionState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createQrCode } from "@/app/business/actions";

export function NewQrForm() {
  const [state, action, pending] = useActionState(createQrCode, null);
  return (
    <form action={action} className="flex max-w-xl flex-wrap items-start gap-2">
      <Input name="label" placeholder="Назва точки, напр. «Каса на Хрещатику»" required minLength={2} maxLength={120} className="min-w-64 flex-1" />
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Plus />} Створити QR-код
      </Button>
      {state && <p className={`w-full text-sm ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</p>}
    </form>
  );
}
