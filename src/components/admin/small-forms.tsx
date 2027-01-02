"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addInventory, cancelOrder, markDelivered, setPartnerStatus } from "@/app/admin/actions";

const selectCls = "h-9 rounded-lg border border-input bg-card px-2 text-sm";

export function DeliveredForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(markDelivered, null);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <Button size="sm" variant="outline" type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Доставлено
      </Button>
      {state && !state.ok && <span className="text-xs text-destructive">{state.message}</span>}
    </form>
  );
}

export function PartnerStatusForm({ partnerId, status }: { partnerId: string; status: string }) {
  const [state, action, pending] = useActionState(setPartnerStatus, null);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="partnerId" value={partnerId} />
      <select name="status" defaultValue={status} className={selectCls} aria-label="Статус партнера">
        <option value="sandbox_only">Тестовий режим</option>
        <option value="pending_kyc">Перевірка реквізитів</option>
        <option value="verified">Активний</option>
        <option value="suspended">Призупинено</option>
      </select>
      <Button size="sm" type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Зберегти
      </Button>
      {state && <span className={`text-xs ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</span>}
    </form>
  );
}

export function InventoryForm({ calligrapherId, media }: { calligrapherId: string; media: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState(addInventory, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="calligrapherId" value={calligrapherId} />
      <select name="mediaTypeId" className={selectCls} aria-label="Носій">
        {media.map((m) => (
          <option key={m.id} value={m.id}>
            {m.title}
          </option>
        ))}
      </select>
      <input name="quantity" type="number" defaultValue={20} min={-1000} max={1000} className={`${selectCls} w-20`} aria-label="Кількість" />
      <Button size="sm" variant="outline" type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Додати бланки
      </Button>
      {state && <span className={`text-xs ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</span>}
    </form>
  );
}

/** Скасування (до відправки) або повернення коштів (після відправки). Комісія партнера сторнується автоматично. */
export function CancelOrderForm({ orderId, shipped, paid }: { orderId: string; shipped: boolean; paid: boolean }) {
  const [state, action, pending] = useActionState(cancelOrder, null);
  if (state?.ok) return <span className="text-xs text-success">{state.message}</span>;
  return (
    <details className="group">
      <summary className="cursor-pointer list-none text-xs text-muted-foreground underline-offset-4 hover:text-destructive hover:underline [&::-webkit-details-marker]:hidden">
        {shipped ? "Повернення" : "Скасувати"}
      </summary>
      <form action={action} className="mt-2 grid w-64 gap-2 rounded-lg border bg-card p-3 shadow-sm">
        <input type="hidden" name="orderId" value={orderId} />
        <input name="reason" required maxLength={300} placeholder="Причина" aria-label="Причина" className={selectCls} />
        {paid && (
          <label className="flex items-center gap-2 text-xs">
            {shipped ? (
              <input type="hidden" name="refund" value="on" />
            ) : (
              <input type="checkbox" name="refund" defaultChecked />
            )}
            {shipped ? "Кошти повертаються покупцю" : "Повернути кошти покупцю"}
          </label>
        )}
        <p className="text-xs text-muted-foreground">
          Комісія партнера сторнується. Кошти через еквайринг повертаються окремо, у кабінеті еквайра.
        </p>
        <Button size="sm" type="submit" disabled={pending} className="bg-destructive text-white hover:bg-destructive/90">
          {pending && <Loader2 className="animate-spin" />} {shipped ? "Зафіксувати повернення" : "Скасувати замовлення"}
        </Button>
        {state && !state.ok && <span className="text-xs text-destructive">{state.message}</span>}
      </form>
    </details>
  );
}
