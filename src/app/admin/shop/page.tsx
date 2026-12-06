import { Suspense } from "react";
import { DispatchForm, ImageForm, StockForm, VariantForm } from "@/components/admin/shop-forms";
import { ProductImage } from "@/components/shop/product-image";
import { Badge } from "@/components/ui/badge";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn, formatUah } from "@/lib/utils";

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));

export default function AdminShopPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Магазин</h1>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <ToShip />
      </Suspense>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <Products />
      </Suspense>
    </>
  );
}

async function ToShip() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("orders")
    .select("id, order_number, created_at, total_minor, delivery_city_name, delivery_warehouse_name, recipient_name, order_items(title_snapshot, sku_snapshot, quantity)")
    .eq("has_handwritten", false)
    .eq("status", "paid")
    .order("created_at");

  return (
    <section className="mt-6">
      <h2 className="font-medium">До відправки {data?.length ? <Badge variant="accent">{data.length}</Badge> : null}</h2>
      {!data?.length ? (
        <p className="mt-2 text-sm text-muted-foreground">Оплачених товарних замовлень, що чекають на відправку, немає.</p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {data.map((o) => (
            <li key={o.id} className="rounded-xl border bg-card p-5">
              <div className="flex items-baseline justify-between">
                <p className="font-semibold">№{o.order_number}</p>
                <p className="text-xs text-muted-foreground">{fmt(o.created_at)}</p>
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {o.order_items.map((it, i) => (
                  <li key={i} className="flex justify-between gap-4">
                    <span>{it.title_snapshot}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {it.sku_snapshot} × {it.quantity}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                {o.recipient_name}, {o.delivery_city_name}, {o.delivery_warehouse_name} · {formatUah(o.total_minor)}
              </p>
              <div className="mt-4">
                <DispatchForm orderId={o.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function Products() {
  const supabase = await createSupabaseServerClient();
  const [products, stock] = await Promise.all([
    supabase
      .from("products")
      .select("id, title, slug, is_active, product_categories(slug, title), product_images(url, sort_order), product_variants(id, sku, title, price_minor, is_active, low_stock_threshold)")
      .order("title"),
    supabase.from("stock_levels").select("variant_id, on_hand, available"),
  ]);
  const stockBy = new Map((stock.data ?? []).map((s) => [s.variant_id, s]));

  return (
    <section className="mt-12">
      <h2 className="font-medium">Товари</h2>
      <ul className="mt-4 divide-y rounded-xl border bg-card">
        {(products.data ?? []).map((p) => {
          const image = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null;
          return (
            <li key={p.id} className="flex flex-col gap-4 p-5 md:flex-row">
              <div className="w-20 shrink-0">
                <ProductImage src={image} alt={p.title} category={p.product_categories?.slug ?? null} className="rounded-lg" />
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium">{p.title}</p>
                  <span className="text-xs text-muted-foreground">{p.product_categories?.title}</span>
                </div>
                <ImageForm productId={p.id} />
                {p.product_variants.map((v) => {
                  const s = stockBy.get(v.id);
                  const available = s?.available ?? 0;
                  const low = available < v.low_stock_threshold;
                  return (
                    <div key={v.id} className="flex flex-col gap-2 rounded-lg bg-muted/50 p-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="text-sm">
                        <span className="font-mono text-xs">{v.sku}</span>
                        {v.title !== "Стандарт" && <span className="ml-2">{v.title}</span>}
                        <span className={cn("ml-3 tabular-nums", low ? "text-destructive" : "text-muted-foreground")}>
                          доступно {available} / на складі {s?.on_hand ?? 0}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-4">
                        <VariantForm variantId={v.id} priceMinor={v.price_minor} isActive={v.is_active} />
                        <StockForm variantId={v.id} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
