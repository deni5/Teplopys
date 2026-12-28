/** Мови публічної частини. Українська - за замовчуванням, без префікса в адресі. */
export const LOCALES = ["uk", "ru", "he", "de", "en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "uk";
export const PREFIXED_LOCALES = LOCALES.filter((l) => l !== DEFAULT_LOCALE);

export const LOCALE_NAMES: Record<Locale, string> = {
  uk: "Українська",
  ru: "Русский",
  he: "עברית",
  de: "Deutsch",
  en: "English",
  fr: "Français",
};

/** Мова для Intl (дати). */
export const INTL_LOCALE: Record<Locale, string> = {
  uk: "uk-UA",
  ru: "ru-RU",
  he: "he-IL",
  de: "de-DE",
  en: "en-GB",
  fr: "fr-FR",
};

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);
export const dirOf = (l: Locale) => (l === "he" ? "rtl" : "ltr");

/** Адреса сторінки в потрібній мові: lp("en", "/order") -> "/en/order", lp("uk", "") -> "/". */
export function lp(locale: Locale, path = "") {
  const p = path === "/" ? "" : path;
  if (locale === DEFAULT_LOCALE) return p || "/";
  return `/${locale}${p}`;
}
