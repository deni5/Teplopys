import { dirOf, type Locale } from "@/i18n";
import { HtmlLang } from "./html-lang";

/** Обгортка сторінки потрібною мовою: lang і напрям письма (іврит - справа наліво). */
export function LocaleRoot({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <div lang={locale} dir={dirOf(locale)} className="contents">
      <HtmlLang locale={locale} />
      {children}
    </div>
  );
}
