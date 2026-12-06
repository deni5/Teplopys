import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_LABEL, ORDER_STATUS_VARIANT, WAX_LABEL, slaLeft } from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export default function MasterQueuePage() {
  return (
    <>
      <h1 className="font-serif text-3xl">Черга</h1>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <Queue />
      </Suspense>
    </>
  );
}

async function Queue() {
  const supabase = await createSupabaseServerClient();
  const [queueRes, stockRes] = await Promise.all([
    supabase.rpc("calligrapher_queue"),
    supabase.from("calligrapher_inventory").select("quantity_available, low_stock_threshold, media_types(title)"),
  ]);
  const queue = queueRes.data ?? [];
  const stock = stockRes.data ?? [];

  return (
    <>
      <p className="mt-1 text-sm text-muted-foreground">
        {queue.length ? `Замовлень у роботі: ${queue.length}. Спочатку - найближчий дедлайн.` : "Нових замовлень немає."}
      </p>

      <ul className="mt-6 space-y-3">
        {queue.map((o) => {
          const sla = slaLeft(o.sla_deadline_at);
          return (
            <li key={o.id}>
              <Link
                href={`/master/work/${o.id}`}
                className="group flex items-center gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-foreground/30"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums">№{o.order_number}</span>
                    <Badge variant={ORDER_STATUS_VARIANT[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                    {o.is_sandbox && <Badge variant="warning">sandbox</Badge>}
                  </div>
                  <p className="mt-2 text-sm">
                    {o.media_title} · {o.style_title}
                    {o.wax_seal_color ? ` · сургуч ${WAX_LABEL[o.wax_seal_color] ?? o.wax_seal_color}` : ""}
                  </p>
                  <p className={cn("mt-1 text-xs", sla.overdue ? "text-destructive" : sla.urgent ? "text-foreground" : "text-muted-foreground")}>
                    {sla.text}
                  </p>
                </div>
                <ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>

      {stock.length > 0 && (
        <section className="mt-12">
          <h2 className="text-sm font-medium">Мої бланки</h2>
          <ul className="mt-3 divide-y rounded-xl border bg-card text-sm">
            {stock.map((s, i) => (
              <li key={i} className="flex justify-between px-4 py-3">
                <span>{s.media_types?.title}</span>
                <span className={cn("tabular-nums", s.quantity_available < s.low_stock_threshold && "text-destructive")}>
                  {s.quantity_available} шт.
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
