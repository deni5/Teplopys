import { Suspense } from "react";
import { CreateCalligrapherForm } from "@/components/admin/create-calligrapher-form";
import { InventoryForm } from "@/components/admin/small-forms";
import { Badge } from "@/components/ui/badge";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export default function CalligraphersPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Каліграфи</h1>
      <p className="mt-1 text-sm text-muted-foreground">Облікові записи майстрів, їхні стилі та залишки бланків.</p>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const supabase = await createSupabaseServerClient();
  const [cal, media, styles] = await Promise.all([
    supabase
      .from("calligraphers")
      .select("id, city_name, is_available, qa_required, daily_capacity, rating, app_users(full_name, email, phone), calligrapher_styles(calligraphy_styles(title)), calligrapher_inventory(quantity_available, low_stock_threshold, media_types(title))")
      .order("created_at"),
    supabase.from("media_types").select("id, title").eq("is_active", true).order("sort_order"),
    supabase.from("calligraphy_styles").select("code, title").eq("is_active", true).order("title"),
  ]);

  return (
    <div className="mt-6 space-y-8">
      <ul className="space-y-4">
        {(cal.data ?? []).map((c) => (
          <li key={c.id} className="rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="font-medium">{c.app_users?.full_name}</p>
                <p className="text-sm text-muted-foreground">
                  {c.city_name} · {c.app_users?.email ?? c.app_users?.phone} · до {c.daily_capacity} листівок на день
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {!c.is_available && <Badge variant="destructive">недоступний</Badge>}
                {c.qa_required && <Badge variant="warning">перевірка фото</Badge>}
                {c.calligrapher_styles.map((s, i) => (
                  <Badge key={i} variant="outline">{s.calligraphy_styles?.title}</Badge>
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              {c.calligrapher_inventory.length === 0 && <span className="text-muted-foreground">Бланків немає</span>}
              {c.calligrapher_inventory.map((inv, i) => (
                <span key={i} className={cn(inv.quantity_available < inv.low_stock_threshold && "text-destructive")}>
                  {inv.media_types?.title}: <span className="tabular-nums">{inv.quantity_available}</span>
                </span>
              ))}
            </div>
            <div className="mt-4">
              <InventoryForm calligrapherId={c.id} media={media.data ?? []} />
            </div>
          </li>
        ))}
      </ul>
      <CreateCalligrapherForm styles={styles.data ?? []} />
    </div>
  );
}
