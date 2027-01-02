import { Suspense } from "react";
import { AssignForm } from "@/components/admin/assign-form";
import { CancelOrderForm, DeliveredForm } from "@/components/admin/small-forms";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_LABEL, ORDER_STATUS_VARIANT, slaLeft } from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn, formatUah } from "@/lib/utils";

const ACTIVE = ["awaiting_text", "paid", "assigned", "in_progress", "qa_review", "photo_ready", "ready_to_ship", "shipped"];

export default function AdminOrdersPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Замовлення</h1>
      <p className="mt-1 text-sm text-muted-foreground">Активні замовлення рукописних листівок. Тестові (sandbox) позначені і не розподіляються. Товари з магазину - у розділі «Магазин».</p>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <OrdersTable />
      </Suspense>
    </>
  );
}

async function OrdersTable() {
  const supabase = await createSupabaseServerClient();
  const [ordersRes, calligraphersRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_number, status, payment_status, is_sandbox, sla_deadline_at, total_minor, style_id, calligrapher_id, delivery_city_name, partners(company_name), media_types(title), calligraphy_styles(title)",
      )
      .in("status", ACTIVE)
      .eq("has_handwritten", true)
      .order("sla_deadline_at"),
    supabase
      .from("calligraphers")
      .select("id, city_name, is_available, app_users(full_name), calligrapher_styles(style_id)")
      .eq("is_available", true),
  ]);

  if (ordersRes.error) return <p className="mt-6 text-destructive">{ordersRes.error.message}</p>;
  const orders = ordersRes.data ?? [];
  const calligraphers = calligraphersRes.data ?? [];

  if (orders.length === 0) return <p className="mt-6 text-muted-foreground">Активних замовлень немає.</p>;

  return (
    <div className="mt-6 overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">№</th>
            <th className="px-4 py-3 font-medium">Партнер</th>
            <th className="px-4 py-3 font-medium">Листівка</th>
            <th className="px-4 py-3 font-medium">Статус</th>
            <th className="px-4 py-3 font-medium">SLA</th>
            <th className="px-4 py-3 font-medium">Каліграф</th>
            <th className="px-4 py-3 font-medium"><span className="sr-only">Дії</span></th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {orders.map((o) => {
            const sla = slaLeft(o.sla_deadline_at);
            const options = calligraphers
              .filter((c) => c.calligrapher_styles.some((s) => s.style_id === o.style_id))
              .map((c) => ({ id: c.id, label: `${c.app_users?.full_name ?? "Каліграф"} · ${c.city_name}` }));
            const canAssign = !o.is_sandbox && (o.status === "paid" || o.status === "assigned");
            return (
              <tr key={o.id} className="align-middle">
                <td className="px-4 py-3 font-medium tabular-nums">{o.order_number}</td>
                <td className="px-4 py-3">
                  {o.partners?.company_name ?? "Пряме замовлення"}
                  {o.is_sandbox && <Badge variant="warning" className="ml-2">sandbox</Badge>}
                </td>
                <td className="px-4 py-3">
                  {o.media_types?.title}
                  <span className="block text-xs text-muted-foreground">
                    {o.calligraphy_styles?.title} · {o.delivery_city_name} · {formatUah(o.total_minor)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={ORDER_STATUS_VARIANT[o.status]}>{ORDER_STATUS_LABEL[o.status] ?? o.status}</Badge>
                </td>
                <td className={cn("px-4 py-3 text-xs", sla.overdue ? "text-destructive" : sla.urgent ? "text-foreground" : "text-muted-foreground")}>
                  {sla.text}
                </td>
                <td className="px-4 py-3">
                  {canAssign ? (
                    <AssignForm orderId={o.id} options={options} currentId={o.calligrapher_id} />
                  ) : o.status === "shipped" ? (
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">
                        {calligraphers.find((c) => c.id === o.calligrapher_id)?.app_users?.full_name ?? "-"}
                      </span>
                      <DeliveredForm orderId={o.id} />
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {calligraphers.find((c) => c.id === o.calligrapher_id)?.app_users?.full_name ?? "-"}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <CancelOrderForm orderId={o.id} shipped={o.status === "shipped"} paid={o.payment_status === "paid"} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
