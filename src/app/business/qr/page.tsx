import { Suspense } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";
import { NewQrForm } from "@/components/business/new-qr-form";
import { Button } from "@/components/ui/button";
import { siteOrigin } from "@/lib/merchant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function QrPage() {
  return (
    <>
      <h1 className="font-serif text-3xl">QR-коди</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Окремий код для кожної точки: каса, вітрина, вкладення в коробку. Так видно, звідки приходять замовлення.
      </p>
      <div className="mt-6">
        <NewQrForm />
      </div>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />}>
        <QrList />
      </Suspense>
    </>
  );
}

async function QrList() {
  const supabase = await createSupabaseServerClient();
  const origin = await siteOrigin();
  const { data } = await supabase
    .from("partner_qr_links")
    .select("id, short_code, label, scans_count, is_active, created_at")
    .order("created_at", { ascending: false });
  if (!data?.length) return null;

  const items = await Promise.all(
    data.map(async (q) => {
      const url = `${origin}/q/${q.short_code}`;
      const [png, svg] = await Promise.all([
        QRCode.toDataURL(url, { width: 1200, margin: 2, errorCorrectionLevel: "M" }),
        QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" }),
      ]);
      return { ...q, url, png, svgHref: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
    }),
  );

  return (
    <ul className="mt-8 grid gap-4 md:grid-cols-2">
      {items.map((q) => (
        <li key={q.id} className="flex gap-5 rounded-xl border bg-card p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={q.png} alt={`QR-код «${q.label}»`} className="size-32 shrink-0 rounded-lg border" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{q.label}</p>
            <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{q.url}</p>
            <p className="mt-3 text-sm">
              Сканувань: <span className="font-semibold tabular-nums">{q.scans_count}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <a href={q.png} download={`teplopys-qr-${q.short_code}.png`}>
                  <Download /> PNG
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={q.svgHref} download={`teplopys-qr-${q.short_code}.svg`}>
                  <Download /> SVG
                </a>
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
