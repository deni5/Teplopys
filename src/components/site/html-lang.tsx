"use client";

import { useEffect } from "react";

/** Оновлює lang і dir елемента html (кореневий макет спільний для всіх мов). */
export function HtmlLang({ locale }: { locale: string }) {
  useEffect(() => {
    const html = document.documentElement;
    const prev = { lang: html.lang, dir: html.dir };
    html.lang = locale;
    html.dir = locale === "he" ? "rtl" : "ltr";
    return () => {
      html.lang = prev.lang;
      html.dir = prev.dir;
    };
  }, [locale]);
  return null;
}
