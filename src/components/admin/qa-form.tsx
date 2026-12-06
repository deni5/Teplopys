"use client";

import { useActionState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { qaDecision } from "@/app/admin/actions";

export function QaForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(qaDecision, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <Input name="comment" placeholder="Коментар для каліграфа (необов'язково)" maxLength={300} />
      <div className="flex gap-2">
        <Button type="submit" name="decision" value="approve" disabled={pending}>
          <Check /> Схвалити
        </Button>
        <Button type="submit" name="decision" value="reject" variant="outline" disabled={pending}>
          <RotateCcw /> На доопрацювання
        </Button>
      </div>
      {state && <p className={state.ok ? "text-sm text-success" : "text-sm text-destructive"}>{state.message}</p>}
    </form>
  );
}
