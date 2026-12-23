import { Suspense } from "react";
import { CreateCalligrapherForm } from "@/components/admin/create-calligrapher-form";
import { ScheduleForm } from "@/components/admin/schedule-form";
import { InventoryForm } from "@/components/admin/small-forms";
import { Badge } from "@/components/ui/badge";
import { addDays, formatDay, kyivNow } from "@/lib/dates";
import { shipping } from "@/lib/shipping";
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
  const today = kyivNow().ymd;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const staleBefore = minutesAgoIso(30);
  const [cal, media, styles, planned, cities] = await Promise.all([
    supabase
      .from("calligraphers")
      .select("id, city_name, city_np_ref, work_days, ship_cutoff, same_day_lead_minutes, is_available, qa_required, daily_capacity, rating, app_users(full_name, email, phone), calligrapher_styles(calligraphy_styles(title)), calligrapher_inventory(quantity_available, low_stock_threshold, media_types(title))")
      .order("created_at"),
    supabase.from("media_types").select("id, title").eq("is_active", true).order("sort_order"),
    supabase.from("calligraphy_styles").select("code, title").eq("is_active", true).order("title"),
    supabase
      .from("orders")
      .select("planned_calligrapher_id, planned_ship_date, payment_status, created_at")
      .gte("planned_ship_date", week[0])
      .lte("planned_ship_date", week[6])
      .neq("status", "cancelled"),
    shipping().searchCities(""),
  ]);
  // Завантаження за днями, як у перевірці строку: без неоплачених замовлень, старших за 30 хвилин.
  const load = new Map<string, number>();
  for (const o of planned.data ?? []) {
    if (o.payment_status === "pending" && o.created_at < staleBefore) continue;
    const key = `${o.planned_calligrapher_id}:${o.planned_ship_date}`;
    load.set(key, (load.get(key) ?? 0) + 1);
  }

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
            <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
              {week.map((day) => {
                const used = load.get(`${c.id}:${day}`) ?? 0;
                const working = c.work_days.includes(((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1);
                return (
                  <span
                    key={day}
                    className={cn(
                      "rounded-md border px-2 py-1 tabular-nums",
                      !working && "text-muted-foreground line-through",
                      working && used >= c.daily_capacity && "border-destructive text-destructive",
                    )}
                  >
                    {formatDay(day)}: {working ? `${used}/${c.daily_capacity}` : "вихідний"}
                  </span>
                );
              })}
            </div>
            <div className="mt-4 grid gap-4">
              <ScheduleForm
                calligrapherId={c.id}
                cities={cities}
                value={{
                  cityRef: c.city_np_ref,
                  cityName: c.city_name,
                  workDays: c.work_days,
                  shipCutoff: c.ship_cutoff,
                  leadMinutes: c.same_day_lead_minutes,
                  capacity: c.daily_capacity,
                  available: c.is_available,
                }}
              />
              <InventoryForm calligrapherId={c.id} media={media.data ?? []} />
            </div>
          </li>
        ))}
      </ul>
      <CreateCalligrapherForm styles={styles.data ?? []} />
    </div>
  );
}

function minutesAgoIso(minutes: number) {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}
