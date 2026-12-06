import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { currentAppUser } from "@/lib/auth";
import { signedPhotoUrl } from "@/lib/photos";
import { ORDER_STATUS_LABEL, ORDER_STATUS_VARIANT, WAX_LABEL } from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatUah } from "@/lib/utils";

const PHOTO_VISIBLE = ["photo_ready", "ready_to_ship", "shipped", "delivered"];

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));

export default function BusinessOrderPage(props: PageProps<"/business/orders/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
      <OrderDetail {...props} />
    </Suspense>
  );
}

async function OrderDetail({ params }: PageProps<"/business/orders/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const user = await currentAppUser();

  // RLS: мерчант бачить лише замовлення свого партнера.
  const { data: o } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, is_sandbox, created_at, occasion, card_text, wax_seal_color, recipient_name, recipient_phone, delivery_city_name, delivery_warehouse_name, total_minor, partner_commission_minor, qa_photo_path, pii_anonymized_at, media_types(title), calligraphy_styles(title), shipments(ttn_number, status), order_status_logs(new_status, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!o) notFound();

  const photoUrl = PHOTO_VISIBLE.includes(o.status) ? await signedPhotoUrl(o.qa_photo_path) : null;
  const history = [...(o.order_status_logs ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const isOwner = user?.merchant_subrole === "owner";

  return (
    <div>
      <Link href="/business/orders" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Усі замовлення
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl">Замовлення №{o.order_number}</h1>
        <Badge variant={ORDER_STATUS_VARIANT[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
        {o.is_sandbox && <Badge variant="warning">тест</Badge>}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <section className="space-y-6">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt="Фото готової листівки" className="w-full rounded-xl border bg-muted object-contain" />
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
              {o.pii_anonymized_at ? "Фото видалено через 14 днів після доставки" : "Фото зʼявиться, коли листівку буде написано і перевірено"}
            </div>
          )}
          {o.card_text && (
            <blockquote className="rounded-xl border bg-card p-6 font-serif text-lg italic leading-relaxed">{o.card_text}</blockquote>
          )}
        </section>

        <section className="space-y-6">
          <dl className="divide-y rounded-xl border bg-card text-sm">
            <Row label="Оформлено" value={fmt(o.created_at)} />
            <Row label="Папір і почерк" value={`${o.media_types?.title ?? ""}, ${o.calligraphy_styles?.title ?? ""}`} />
            <Row label="Сургуч" value={o.wax_seal_color ? WAX_LABEL[o.wax_seal_color] ?? o.wax_seal_color : "без сургучу"} />
            <Row label="Отримувач" value={o.recipient_name ? `${o.recipient_name}, ${o.recipient_phone ?? ""}` : "дані видалено"} />
            <Row label="Доставка" value={[o.delivery_city_name, o.delivery_warehouse_name].filter(Boolean).join(", ")} />
            <Row label="ТТН" value={o.shipments?.[0]?.ttn_number ?? "-"} mono />
            <Row label="Сума" value={formatUah(o.total_minor)} />
            {isOwner && <Row label="Ваша комісія" value={formatUah(o.partner_commission_minor)} />}
          </dl>

          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm font-medium">Історія</p>
            <ol className="mt-3 space-y-2 text-sm">
              {history.map((h, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>{ORDER_STATUS_LABEL[h.new_status] ?? h.new_status}</span>
                  <span className="text-muted-foreground">{fmt(h.created_at)}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "text-right font-mono" : "text-right"}>{value || "-"}</dd>
    </div>
  );
}
