import { Suspense } from "react";
import { TelegramConnect } from "@/components/admin/telegram-connect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { telegramConfigured } from "@/lib/notify/telegram";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { setSubscriberActive } from "./actions";

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));

export default function NotificationsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Сповіщення в Telegram</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        Бот надсилає повідомлення про кожне нове й оплачене замовлення: номер, суму, носій, місто і строки. Імʼя та телефон отримувача в
        повідомлення не потрапляють. Telegram не дозволяє писати за номером телефону, тому кожен, хто хоче отримувати сповіщення, один раз
        відкриває посилання підключення на своєму телефоні.
      </p>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-xl bg-muted" />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  if (!telegramConfigured()) {
    return (
      <div className="mt-6 rounded-xl border bg-card p-5 text-sm">
        <p className="font-medium">Бот ще не підключений</p>
        <ol className="mt-3 list-decimal space-y-1 ps-5 text-muted-foreground">
          <li>У Telegram відкрийте @BotFather, надішліть /newbot і створіть бота.</li>
          <li>Токен бота додайте у Vercel як TELEGRAM_BOT_TOKEN (не надсилайте його в чат).</li>
          <li>Додайте TELEGRAM_WEBHOOK_SECRET: довільний рядок з латинських літер і цифр, 32-64 символи.</li>
          <li>Зробіть Redeploy і поверніться на цю сторінку.</li>
        </ol>
      </div>
    );
  }
  const supabase = await createSupabaseServerClient();
  const { data: subs } = await supabase
    .from("telegram_subscribers")
    .select("chat_id, display_name, is_active, linked_at")
    .order("linked_at", { ascending: false });

  return (
    <div className="mt-6 space-y-8">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-medium">Підключити телефон</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          Відкрийте посилання на телефоні, де встановлено Telegram, і натисніть «Start» у боті.
        </p>
        <TelegramConnect />
      </section>

      <section>
        <h2 className="font-medium">Підключені чати</h2>
        {!subs?.length ? (
          <p className="mt-2 text-sm text-muted-foreground">Поки нікого. Створіть посилання вище.</p>
        ) : (
          <ul className="mt-3 divide-y rounded-xl border bg-card text-sm">
            {subs.map((s) => (
              <li key={s.chat_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{s.display_name ?? "Без імені"}</p>
                  <p className="text-xs text-muted-foreground">підключено {fmt(s.linked_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={s.is_active ? "success" : "warning"}>{s.is_active ? "Отримує" : "Вимкнено"}</Badge>
                  <form action={setSubscriberActive}>
                    <input type="hidden" name="chatId" value={String(s.chat_id)} />
                    <input type="hidden" name="active" value={s.is_active ? "false" : "true"} />
                    <Button size="sm" variant="ghost" type="submit">
                      {s.is_active ? "Вимкнути" : "Увімкнути"}
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
