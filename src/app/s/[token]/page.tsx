import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDay } from "@/lib/dates";
import { serverEnv } from "@/lib/env";
import { currentDbProvider, syncPayment } from "@/lib/payments";
import { hashToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { cn, formatUah } from "@/lib/utils";

export const metadata: Metadata = { title: "Статус замовлення", robots: { index: false } };

/** Етапи, які бачить покупець (внутрішні статуси згруповано). */
const SHOP_STAGES = [
  { key: "paid", label: "Оплачено", statuses: ["paid"] },
  { key: "packed", label: "Зібрано на складі", statuses: ["ready_to_ship"] },
  { key: "shipped", label: "Відправлено", statuses: ["shipped"] },
  { key: "delivered", label: "Доставлено", statuses: ["delivered"] },
] as const;

const STAGES = [
  { key: "paid", label: "Оплачено", statuses: ["paid", "assigned"] },
  { key: "writing", label: "Каліграф пише", statuses: ["in_progress", "qa_review"] },
  { key: "ready", label: "Листівка готова", statuses: ["photo_ready", "ready_to_ship"] },
  { key: "shipped", label: "Відправлено", statuses: ["shipped"] },
  { key: "delivered", label: "Доставлено", statuses: ["delivered"] },
] as const;

const ORDER = ["new", "awaiting_text", "paid", "assigned", "in_progress", "qa_review", "photo_ready", "ready_to_ship", "shipped", "delivered"];

export default function StatusPage(props: PageProps<"/s/[token]">) {
  return (
    <Suspense fallback={null}>
      <OrderStatus {...props} />
    </Suspense>
  );
}

async function OrderStatus({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) notFound();

  const admin = createSupabaseAdminClient();
  const tokenHash = hashToken(token);
  await reconcilePendingPayment(tokenHash);
  const [{ data }, { data: payUrl }, { data: items }, { data: sched }] = await Promise.all([
    admin.rpc("order_status_by_token", { p_token_hash: tokenHash }),
    admin.rpc("order_pending_pay_url", { p_token_hash: tokenHash }),
    admin.rpc("order_items_by_token", { p_token_hash: tokenHash }),
    admin.rpc("order_schedule_by_token", { p_token_hash: tokenHash }),
  ]);
  const schedule = sched?.[0];
  const order = data?.[0];
  if (!order) notFound();
  const isShop = !order.media_title && (items?.length ?? 0) > 0;
  const stages: readonly { key: string; label: string; statuses: readonly string[] }[] = isShop ? SHOP_STAGES : STAGES;

  const cancelled = order.status === "cancelled";
  const unpaid = order.payment_status === "pending" && !cancelled;
  const currentIndex = ORDER.indexOf(order.status);
  const fmtDate = (iso: string) =>
    new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 py-8">
      <p className="font-serif text-lg italic">Теплопис</p>

      <div className="mt-10">
        <p className="text-sm text-muted-foreground">{order.partner_name ?? (isShop ? "Магазин Теплопису" : "Рукописна листівка")}</p>
        <h1 className="mt-1 font-serif text-3xl">Замовлення №{order.order_number}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          {cancelled ? (
            <Badge variant="destructive">Скасовано</Badge>
          ) : unpaid ? (
            <Badge variant="warning">Очікує оплати</Badge>
          ) : order.status === "awaiting_text" ? (
            <Badge variant="warning">Очікуємо текст</Badge>
          ) : (
            <Badge variant="success">Оплачено</Badge>
          )}
        </div>
        {schedule?.promised_delivery_date && !cancelled && order.status !== "delivered" && (
          <p className="mt-4 text-sm">
            Листівка буде у відділенні Нової Пошти до{" "}
            <span className="font-medium">{formatDay(schedule.promised_delivery_date)}</span>
            {schedule.desired_delivery_date && (
              <span className="text-muted-foreground">, ви просили до {formatDay(schedule.desired_delivery_date)}</span>
            )}
            .
          </p>
        )}
      </div>

      {unpaid && (
        <div className="mt-8 rounded-xl border bg-card p-5 text-sm">
          <p>Оплата ще не надійшла. Якщо ви вже оплатили, оновіть сторінку за хвилину.</p>
          {payUrl && (
            <a href={payUrl} className="mt-3 inline-block font-medium underline underline-offset-4">
              Перейти до оплати
            </a>
          )}
        </div>
      )}

      {!unpaid && !cancelled && (
        <ol className="mt-10 space-y-0">
          {stages.map((stage, i) => {
            const stageIndex = ORDER.indexOf(stage.statuses[0]);
            const done = currentIndex >= stageIndex;
            const current = stage.statuses.includes(order.status);
            const reached = (order.history as { status: string; at: string }[]).find((h) => stage.statuses.includes(h.status));
            return (
              <li key={stage.key} className="relative flex gap-4 pb-8 last:pb-0">
                {i < stages.length - 1 && (
                  <span className={cn("absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-px", done ? "bg-foreground" : "bg-border")} />
                )}
                <span
                  className={cn(
                    "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border",
                    done ? "border-foreground bg-foreground text-background" : "bg-background",
                    current && "ring-4 ring-accent/15",
                  )}
                >
                  {done && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <div>
                  <p className={cn("font-medium", !done && "text-muted-foreground")}>{stage.label}</p>
                  {reached && <p className="text-sm text-muted-foreground">{fmtDate(reached.at)}</p>}
                  {stage.key === "shipped" && order.ttn_number && (
                    <p className="mt-1 text-sm">
                      ТТН <span className="font-mono">{order.ttn_number}</span>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {isShop && (
        <ul className="mt-10 divide-y rounded-xl border bg-card text-sm">
          {items!.map((it, i) => (
            <li key={i} className="flex justify-between gap-4 px-4 py-3">
              <span>
                {it.title} × {it.quantity}
              </span>
              <span className="tabular-nums">{formatUah(it.unit_price_minor * it.quantity)}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-4 divide-y rounded-xl border bg-card text-sm">
        {!isShop && <Row label="Листівка" value={`${order.media_title ?? ""}, ${order.style_title ?? ""}`} />}
        <Row label="Отримувач" value={[order.recipient_first_name, order.city_name].filter(Boolean).join(", ")} />
        <Row label="Сума" value={formatUah(order.total_minor)} />
        <Row label="Оформлено" value={fmtDate(order.created_at)} />
      </dl>

      <p className="mt-8 text-xs text-muted-foreground">
        Збережіть це посилання: за ним можна стежити за замовленням без реєстрації.
      </p>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value || "-"}</dd>
    </div>
  );
}

/**
 * Якщо вебхук ще не дійшов, звіряє статус неоплаченого платежу з провайдером напряму.
 * Помилка звірки не заважає показати сторінку.
 */
async function reconcilePendingPayment(tokenHash: string) {
  if (serverEnv().PAYMENT_PROVIDER === "mock") return;
  const provider = currentDbProvider();
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("payments")
      .select("provider_ref, orders!inner(status_token_hash)")
      .eq("provider", provider)
      .in("status", ["created", "processing"])
      .eq("orders.status_token_hash", tokenHash)
      .order("created_at", { ascending: false })
      .limit(1);
    const ref = data?.[0]?.provider_ref;
    if (ref) await syncPayment(provider, ref);
  } catch (e) {
    console.error("payment reconcile failed", e instanceof Error ? e.message : e);
  }
}
