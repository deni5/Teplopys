"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { setCalligrapherSchedule } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

const DAYS = [
  { n: 1, label: "Пн" },
  { n: 2, label: "Вт" },
  { n: 3, label: "Ср" },
  { n: 4, label: "Чт" },
  { n: 5, label: "Пт" },
  { n: 6, label: "Сб" },
  { n: 7, label: "Нд" },
];

const fieldCls = "h-9 rounded-lg border border-input bg-card px-2 text-sm";

type Props = {
  calligrapherId: string;
  cities: { ref: string; name: string }[];
  value: {
    cityRef: string | null;
    cityName: string;
    workDays: number[];
    shipCutoff: string;
    leadMinutes: number;
    capacity: number;
    available: boolean;
  };
};

/** Налаштування графіка: з цих даних рахується, на яку дату встигаємо. */
export function ScheduleForm({ calligrapherId, cities, value }: Props) {
  const [state, action, pending] = useActionState(setCalligrapherSchedule, null);
  const [cityRef, setCityRef] = useState(value.cityRef ?? "");
  const cityName = cities.find((c) => c.ref === cityRef)?.name ?? value.cityName;

  return (
    <form action={action} className="space-y-3 rounded-lg border bg-background p-4 text-sm">
      <input type="hidden" name="calligrapherId" value={calligrapherId} />
      <input type="hidden" name="cityName" value={cityName} />
      <p className="font-medium">Графік і відправка</p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid gap-1">
          <span className="text-xs text-muted-foreground">Місто відправки</span>
          <select name="cityRef" value={cityRef} onChange={(e) => setCityRef(e.target.value)} className={fieldCls}>
            {!cityRef && <option value="">{value.cityName} (не вибрано в довіднику)</option>}
            {cities.map((c) => (
              <option key={c.ref} value={c.ref}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-xs text-muted-foreground">Листівок на день</span>
          <input name="capacity" type="number" min={0} max={500} defaultValue={value.capacity} className={`${fieldCls} w-24`} />
        </label>
        <label className="grid gap-1">
          <span className="text-xs text-muted-foreground">Здає на НП до</span>
          <input name="shipCutoff" type="time" defaultValue={value.shipCutoff.slice(0, 5)} className={fieldCls} />
        </label>
        <label className="grid gap-1">
          <span className="text-xs text-muted-foreground">Запас на день замовлення, хв</span>
          <input name="leadMinutes" type="number" min={30} max={1440} step={15} defaultValue={value.leadMinutes} className={`${fieldCls} w-28`} />
        </label>
      </div>
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-1 text-xs text-muted-foreground">Робочі дні</legend>
        {DAYS.map((d) => (
          <label key={d.n} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1">
            <input type="checkbox" name="workDays" value={d.n} defaultChecked={value.workDays.includes(d.n)} />
            {d.label}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" name="available" defaultChecked={value.available} />
          Приймає замовлення
        </label>
        <Button size="sm" type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Зберегти графік
        </Button>
        {state && <span className={state.ok ? "text-success" : "text-destructive"}>{state.message}</span>}
      </div>
    </form>
  );
}
