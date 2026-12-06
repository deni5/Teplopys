"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type NpValue = { cityRef?: string; cityName?: string; warehouseRef?: string; warehouseName?: string };

/** Вибір міста і відділення Нової Пошти (у тестовому режимі - вигаданий довідник). */
export function NpPicker({
  value,
  onChange,
  errors = {},
}: {
  value: NpValue;
  onChange: (v: NpValue) => void;
  errors?: { cityRef?: string; warehouseRef?: string };
}) {
  const [query, setQuery] = useState(value.cityName ?? "");
  const [open, setOpen] = useState(false);
  const [cities, setCities] = useState<{ ref: string; name: string; region: string }[]>([]);
  const [warehouses, setWarehouses] = useState<{ ref: string; name: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/np/cities?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setCities(d.cities ?? []))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, open]);

  useEffect(() => {
    if (!value.cityRef) return;
    fetch(`/api/np/warehouses?city=${encodeURIComponent(value.cityRef)}`)
      .then((r) => r.json())
      .then((d) => setWarehouses(d.warehouses ?? []))
      .catch(() => setWarehouses([]));
  }, [value.cityRef]);

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">Місто</legend>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-10"
            value={query}
            placeholder="Почніть вводити назву"
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              onChange({});
            }}
            aria-invalid={!!errors.cityRef}
          />
          {open && cities.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border bg-card shadow-sm">
              {cities.map((c) => (
                <li key={c.ref}>
                  <button
                    type="button"
                    className="flex w-full items-baseline justify-between px-4 py-2.5 text-left text-sm hover:bg-secondary"
                    onClick={() => {
                      onChange({ cityRef: c.ref, cityName: c.name });
                      setQuery(c.name);
                      setOpen(false);
                    }}
                  >
                    {c.name}
                    <span className="text-xs text-muted-foreground">{c.region} обл.</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {errors.cityRef && <p className="mt-2 text-sm text-destructive">{errors.cityRef}</p>}
      </fieldset>

      {value.cityRef && (
        <fieldset>
          <legend className="mb-3 text-sm font-medium">Відділення Нової Пошти</legend>
          <div className="grid max-h-72 gap-2 overflow-y-auto">
            {warehouses.map((w) => (
              <button
                key={w.ref}
                type="button"
                aria-pressed={value.warehouseRef === w.ref}
                onClick={() => onChange({ ...value, warehouseRef: w.ref, warehouseName: w.name })}
                className={cn(
                  "w-full rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors",
                  value.warehouseRef === w.ref ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/30",
                )}
              >
                {w.name}
              </button>
            ))}
          </div>
          {errors.warehouseRef && <p className="mt-2 text-sm text-destructive">{errors.warehouseRef}</p>}
        </fieldset>
      )}
    </div>
  );
}
