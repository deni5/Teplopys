import { Suspense } from "react";
import { QaForm } from "@/components/admin/qa-form";
import { signedPhotoUrl } from "@/lib/photos";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function QaPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Перевірка фото</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Фото від каліграфів з обовʼязковою перевіркою: різкість, відсутність плям, текст збігається із замовленням.
      </p>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <QaList />
      </Suspense>
    </>
  );
}

async function QaList() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, order_number, card_text, qa_photo_path, wax_seal_color, media_types(title), calligraphy_styles(title), calligraphers!orders_calligrapher_id_fkey(city_name, app_users(full_name))")
    .eq("status", "qa_review")
    .order("updated_at");
  if (error) return <p className="mt-6 text-destructive">{error.message}</p>;
  if (!data?.length) return <p className="mt-6 text-muted-foreground">Немає фото на перевірці.</p>;

  const items = await Promise.all(data.map(async (o) => ({ ...o, photoUrl: await signedPhotoUrl(o.qa_photo_path) })));

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-2">
      {items.map((o) => (
        <article key={o.id} className="overflow-hidden rounded-xl border bg-card">
          {o.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={o.photoUrl} alt={`Фото листівки до замовлення ${o.order_number}`} className="aspect-[4/3] w-full bg-muted object-contain" />
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center bg-muted text-sm text-muted-foreground">Фото недоступне</div>
          )}
          <div className="space-y-3 p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Замовлення №{o.order_number}</h2>
              <span className="text-xs text-muted-foreground">
                {o.calligraphers?.app_users?.full_name} · {o.calligraphers?.city_name}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {o.media_types?.title} · {o.calligraphy_styles?.title}
            </p>
            <blockquote className="rounded-lg bg-muted p-3 font-serif text-sm italic">{o.card_text}</blockquote>
            <QaForm orderId={o.id} />
          </div>
        </article>
      ))}
    </div>
  );
}
