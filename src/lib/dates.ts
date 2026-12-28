/**
 * Дати й час за Києвом. Календарні дати зберігаються як рядки YYYY-MM-DD,
 * арифметика днів - через UTC-полудень, щоб перехід на літній час не зсував дату.
 */
export const KYIV_TZ = "Europe/Kyiv";

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: KYIV_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Поточна київська дата (YYYY-MM-DD) і хвилини від початку доби. */
export function kyivNow(at: Date = new Date()): { ymd: string; minutes: number } {
  const p = Object.fromEntries(partsFmt.formatToParts(at).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** День тижня за ISO: 1 - понеділок, 7 - неділя. */
export function isoDow(ymd: string): number {
  const d = new Date(`${ymd}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

/** "16:00" або "16:00:00" -> хвилини від початку доби. */
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** Київський місцевий час дати -> момент в ISO (UTC), з урахуванням літнього часу. */
export function kyivToIso(ymd: string, minutes: number): string {
  const [y, mo, d] = ymd.split("-").map(Number);
  const guess = Date.UTC(y, mo - 1, d, Math.floor(minutes / 60), minutes % 60);
  const wall = kyivNow(new Date(guess));
  const [wy, wmo, wd] = wall.ymd.split("-").map(Number);
  const wallUtc = Date.UTC(wy, wmo - 1, wd, Math.floor(wall.minutes / 60), wall.minutes % 60);
  const offset = wallUtc - guess;
  return new Date(guess - offset).toISOString();
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(locale: string, kind: "day" | "moment") {
  const key = `${locale}:${kind}`;
  let f = fmtCache.get(key);
  if (!f) {
    f =
      kind === "day"
        ? new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" })
        : new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: KYIV_TZ });
    fmtCache.set(key, f);
  }
  return f;
}

/** "чт, 24 грудня" (мова Intl, за замовчуванням українська). */
export function formatDay(ymd: string, locale = "uk-UA"): string {
  return fmt(locale, "day").format(new Date(`${ymd}T12:00:00Z`));
}

/** "чт, 24 грудня о 13:00" */
export function formatMoment(iso: string, locale = "uk-UA"): string {
  return fmt(locale, "moment").format(new Date(iso));
}
