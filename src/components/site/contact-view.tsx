import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { ContactForm } from "@/components/site/contact-form";
import { getDict, lp, LOCALES, type Locale } from "@/i18n";
import { CONTACT_EMAIL } from "@/lib/contact-schema";

export function contactMetadata(locale: Locale): Metadata {
  const t = getDict(locale).contact;
  return {
    title: t.metaTitle,
    description: t.intro,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, lp(l, "/contacts")])) },
  };
}

/** Сторінка «Контакти»: адреса пошти і форма зворотного звʼязку. */
export function ContactView({ locale }: { locale: Locale }) {
  const t = getDict(locale).contact;
  return (
    <div className="overflow-x-clip">
      <SiteHeader locale={locale} path="/contacts" />
      <main className="mx-auto grid max-w-6xl gap-14 px-6 pt-12 pb-24 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:pt-20">
        <div>
          <h1 className="font-serif text-5xl leading-[1.05] font-medium md:text-6xl">{t.title}</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">{t.intro}</p>

          <div className="mt-10 border-s-2 border-accent ps-5">
            <p className="text-sm text-muted-foreground">{t.emailLabel}</p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              dir="ltr"
              className="mt-1 inline-flex items-center gap-2 font-serif text-3xl italic underline-offset-4 hover:underline"
            >
              <Mail className="size-5 shrink-0 not-italic" aria-hidden />
              {CONTACT_EMAIL}
            </a>
          </div>
        </div>

        <section aria-labelledby="contact-form" className="relative">
          <h2 id="contact-form" className="font-serif text-2xl font-medium">
            {t.formTitle}
          </h2>
          <div className="mt-6">
            <ContactForm locale={locale} />
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
