import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CONTACT_EMAIL } from "@/lib/contact-schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { setMessageStatus } from "./actions";

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export default function MessagesPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Повідомлення з сайту</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        Форма на сторінці «Контакти». Кожне нове повідомлення також надходить у Telegram. На сайті вказана адреса {CONTACT_EMAIL}.
      </p>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-xl bg-muted" />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  const supabase = await createSupabaseServerClient();
  const { data: rows } = await supabase
    .from("contact_messages")
    .select("id, name, contact, message, locale, status, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  if (!rows?.length) return <p className="mt-6 text-sm text-muted-foreground">Повідомлень поки немає.</p>;

  const fresh = rows.filter((r) => r.status === "new").length;
  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-muted-foreground">Нових: {fresh}</p>
      {rows.map((m) => (
        <article key={m.id} className={`rounded-xl border bg-card p-5 ${m.status === "done" ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{m.name}</p>
              {isEmail(m.contact) ? (
                <a href={`mailto:${m.contact}`} className="text-sm underline underline-offset-2">{m.contact}</a>
              ) : (
                <a href={`tel:${m.contact.replace(/[^\d+]/g, "")}`} className="text-sm underline underline-offset-2">{m.contact}</a>
              )}
              {m.locale !== "uk" && <Badge variant="outline">{m.locale}</Badge>}
              {m.status === "new" && <Badge>Нове</Badge>}
            </div>
            <time className="text-sm text-muted-foreground" dateTime={m.created_at}>{fmt(m.created_at)}</time>
          </div>
          <p className="mt-3 text-sm whitespace-pre-wrap" dir="auto">{m.message}</p>
          <form action={setMessageStatus} className="mt-4">
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="status" value={m.status === "new" ? "done" : "new"} />
            <Button type="submit" size="sm" variant={m.status === "new" ? "default" : "ghost"}>
              {m.status === "new" ? "Опрацьовано" : "Повернути в нові"}
            </Button>
          </form>
        </article>
      ))}
    </div>
  );
}
