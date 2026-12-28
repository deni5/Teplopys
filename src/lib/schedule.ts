import "server-only";
import { addDays, isoDow, kyivNow, kyivToIso, timeToMinutes } from "@/lib/dates";
import { shipping } from "@/lib/shipping";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** На скільки днів уперед шукаємо вільний день у графіку каліграфа. */
const HORIZON_DAYS = 30;

export type SchedulePlan = {
  calligrapherId: string;
  shipDate: string; // YYYY-MM-DD, день, коли каліграф пише і здає посилку
  shipBy: string; // ISO, відсічка відправки цього дня
  promisedDelivery: string; // YYYY-MM-DD, коли посилка буде у відділенні
};

export type ScheduleQuote =
  | { ok: false; reason: string; code: "checkFailed" | "noCalligrapher" | "full" }
  | {
      ok: true;
      earliestDelivery: string;
      desiredDate: string | null;
      desiredFeasible: boolean | null;
      /** До якого моменту можна оформити, щоб встигнути на бажану дату. */
      latestOrderAt: string | null;
      plan: SchedulePlan;
    };

type Input = { mediaCode: string; styleCode: string; cityRef: string; desiredDate?: string | null };

/**
 * Перевірка «встигаємо чи ні».
 * Для кожного каліграфа з потрібним почерком і папером шукаємо дні відправки:
 * робочий день, денний ліміт не вичерпано, а сьогодні - лише якщо до відсічки лишається достатньо часу.
 * Дата доставки = день відправки + час у дорозі Новою Поштою.
 */
export async function quoteSchedule({ mediaCode, styleCode, cityRef, desiredDate }: Input, at = new Date()): Promise<ScheduleQuote> {
  const now = kyivNow(at);
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("schedule_candidates", {
    p_media_code: mediaCode,
    p_style_code: styleCode,
    p_from: now.ymd,
    p_days: HORIZON_DAYS,
  });
  if (error) {
    console.error("schedule_candidates failed", error.code, error.message);
    return { ok: false, code: "checkFailed", reason: "Не вдалося перевірити графік. Спробуйте ще раз." };
  }
  if (!data?.length) {
    return { ok: false, code: "noCalligrapher", reason: "Зараз немає вільного каліграфа з цим почерком і папером. Оберіть інший почерк або папір." };
  }

  const transits = new Map<string, number>();
  for (const c of data) transits.set(c.calligrapher_id, await shipping().estimateTransitDays(c.city_np_ref, cityRef));
  return computeQuote(data, (id) => transits.get(id) ?? 2, desiredDate ?? null, now);
}

export type Candidate = {
  calligrapher_id: string;
  city_np_ref: string | null;
  work_days: number[];
  ship_cutoff: string;
  same_day_lead_minutes: number;
  daily_capacity: number;
  loads: unknown;
};

/** Чистий розрахунок (без бази і мережі), окремо для перевірки тестами. */
export function computeQuote(
  data: Candidate[],
  transitOf: (calligrapherId: string) => number,
  desiredDate: string | null,
  now: { ymd: string; minutes: number },
): ScheduleQuote {
  const desired = desiredDate && desiredDate >= now.ymd ? desiredDate : null;
  type Option = SchedulePlan & { loadRatio: number; latestOrderAt: string | null };
  const earliestOptions: Option[] = [];
  const desiredOptions: Option[] = [];

  for (const c of data) {
    const transit = transitOf(c.calligrapher_id);
    const cutoff = timeToMinutes(c.ship_cutoff);
    const loads = (c.loads ?? {}) as Record<string, number>;
    const shipDays: string[] = [];
    for (let i = 0; i < HORIZON_DAYS; i++) {
      const day = addDays(now.ymd, i);
      if (!c.work_days.includes(isoDow(day))) continue;
      if ((loads[day] ?? 0) >= c.daily_capacity) continue;
      if (i === 0 && now.minutes + c.same_day_lead_minutes > cutoff) continue;
      shipDays.push(day);
    }
    if (!shipDays.length) continue;

    const toOption = (day: string, latestOrderAt: string | null): Option => ({
      calligrapherId: c.calligrapher_id,
      shipDate: day,
      shipBy: kyivToIso(day, cutoff),
      promisedDelivery: addDays(day, transit),
      loadRatio: (loads[day] ?? 0) / c.daily_capacity,
      latestOrderAt,
    });

    earliestOptions.push(toOption(shipDays[0], null));
    if (desired) {
      const fits = shipDays.filter((d) => addDays(d, transit) <= desired);
      if (fits.length) {
        const last = fits[fits.length - 1];
        desiredOptions.push(toOption(fits[0], kyivToIso(last, cutoff - c.same_day_lead_minutes)));
      }
    }
  }

  if (!earliestOptions.length) {
    return { ok: false, code: "full", reason: `Графік каліграфів заповнений на найближчі ${HORIZON_DAYS} днів. Напишіть нам, і ми щось придумаємо.` };
  }

  const byDelivery = (a: Option, b: Option) =>
    a.promisedDelivery.localeCompare(b.promisedDelivery) || a.loadRatio - b.loadRatio;
  const earliest = [...earliestOptions].sort(byDelivery)[0];

  if (desired && desiredOptions.length) {
    const best = [...desiredOptions].sort(byDelivery)[0];
    const latest = desiredOptions.map((o) => o.latestOrderAt!).sort().at(-1)!;
    return {
      ok: true,
      earliestDelivery: earliest.promisedDelivery,
      desiredDate: desired,
      desiredFeasible: true,
      latestOrderAt: latest,
      plan: pickPlan(best),
    };
  }

  return {
    ok: true,
    earliestDelivery: earliest.promisedDelivery,
    desiredDate: desired,
    desiredFeasible: desired ? false : null,
    latestOrderAt: null,
    plan: pickPlan(earliest),
  };
}

function pickPlan(o: SchedulePlan): SchedulePlan {
  return { calligrapherId: o.calligrapherId, shipDate: o.shipDate, shipBy: o.shipBy, promisedDelivery: o.promisedDelivery };
}
