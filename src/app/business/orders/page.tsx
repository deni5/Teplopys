import { Suspense } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_LABEL, ORDER_STATUS_VARIANT } from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatUah } from "@/lib/utils";

export default function BusinessOrdersPage() {
  return (
    <>
      <h1 className="font-serif text-3xl">Замовлення</h1>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <Orders />
      </Suspense>
    </>
  );
}

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));

async function Orders() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, order_number, created_at, status, is_sandbox, total_minor, recipient_name, delivery_city_name, media_types(title), shipments(ttn_number)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return <p className="mt-6 text-destructive">{error.message}</p>;
  if (!data?.length) return <p className="mt-6 text-muted-foreground">Замовлень ще немає. Поділіться QR-кодом або посиланням на сторінку замовлення.</p>;

  return (
    <div className="mt-6 overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">№</th>
            <th className="px-4 py-3 font-medium">Дата</th>
            <th className="px-4 py-3 font-medium">Листівка</th>
            <th className="px-4 py-3 font-medium">Отримувач</th>
            <th className="px-4 py-3 font-medium">Статус</th>
            <th className="px-4 py-3 font-medium">ТТН</th>
            <th className="px-4 py-3 text-right font-medium">Сума</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.map((o) => (
            <tr key={o.id} className="hover:bg-secondary/50">
              <td className="px-4 py-3 font-medium tabular-nums">
                <Link href={`/business/orders/${o.id}`} className="underline-offset-4 hover:underline">
                  {o.order_number}
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">{fmt(o.created_at)}</td>
              <td className="px-4 py-3">{o.media_types?.title}</td>
              <td className="px-4 py-3">
                {o.recipient_name ? `${o.recipient_name.split(" ")[0]}, ${o.delivery_city_name ?? ""}` : "дані видалено"}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  <Badge variant={ORDER_STATUS_VARIANT[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                  {o.is_sandbox && <Badge variant="warning">тест</Badge>}
                </div>
              </td>
              <td className="px-4 py-3 font-mono text-xs">{o.shipments?.[0]?.ttn_number ?? "-"}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatUah(o.total_minor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
