"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { assignCalligrapher } from "@/app/admin/actions";

type Option = { id: string; label: string };

export function AssignForm({ orderId, options, currentId }: { orderId: string; options: Option[]; currentId: string | null }) {
  const [state, action, pending] = useActionState(assignCalligrapher, null);
  if (options.length === 0) {
    return <span className="text-xs text-muted-foreground">Немає каліграфа з цим стилем</span>;
  }
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <select
        name="calligrapherId"
        defaultValue={currentId ?? ""}
        className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
        aria-label="Каліграф"
      >
        <option value="" disabled>
          Каліграф…
        </option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <Button size="sm" type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {currentId ? "Змінити" : "Призначити"}
      </Button>
      {state && !state.ok && <span className="text-xs text-destructive">{state.message}</span>}
    </form>
  );
}
