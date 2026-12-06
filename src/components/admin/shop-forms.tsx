"use client";

import { useActionState } from "react";
import { ImagePlus, Loader2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dispatchShopOrder, receiveStock, updateVariant, uploadProductImage } from "@/app/admin/actions";

const inputCls = "h-9 rounded-lg border border-input bg-card px-2 text-sm";

function Msg({ state }: { state: { ok: boolean; message: string } | null }) {
  return state ? <span className={`text-xs ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</span> : null;
}

export function DispatchForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(dispatchShopOrder, null);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <Button size="sm" type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Truck />} Зібрано і відправлено
      </Button>
      <Msg state={state} />
    </form>
  );
}

export function VariantForm({ variantId, priceMinor, isActive }: { variantId: string; priceMinor: number; isActive: boolean }) {
  const [state, action, pending] = useActionState(updateVariant, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="variantId" value={variantId} />
      <input name="price" defaultValue={(priceMinor / 100).toFixed(2)} inputMode="decimal" className={`${inputCls} w-24 text-right tabular-nums`} aria-label="Ціна, грн" />
      <label className="flex items-center gap-1.5 text-xs">
        <input type="checkbox" name="isActive" defaultChecked={isActive} className="size-4" /> у продажу
      </label>
      <Button size="sm" variant="outline" type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Зберегти
      </Button>
      <Msg state={state} />
    </form>
  );
}

export function StockForm({ variantId }: { variantId: string }) {
  const [state, action, pending] = useActionState(receiveStock, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="variantId" value={variantId} />
      <input name="quantity" type="number" defaultValue={10} min={-10000} max={10000} className={`${inputCls} w-20`} aria-label="Кількість" />
      <Button size="sm" variant="outline" type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Надходження
      </Button>
      <Msg state={state} />
    </form>
  );
}

export function ImageForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(uploadProductImage, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="productId" value={productId} />
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ImagePlus className="size-4" />
        <input
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          disabled={pending}
        />
        {pending ? "Завантаження…" : "Додати фото"}
      </label>
      <Msg state={state} />
    </form>
  );
}
