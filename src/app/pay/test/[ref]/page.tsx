import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { MockPayForm } from "@/components/payments/mock-pay-form";
import { serverEnv } from "@/lib/env";
import { MOCK_CARDS } from "@/lib/payments";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatUah } from "@/lib/utils";

export const metadata: Metadata = { title: "Тестова оплата", robots: { index: false } };

export default function MockPayPage(props: PageProps<"/pay/test/[ref]">) {
  return (
    <Suspense fallback={null}>
      <MockPay {...props} />
    </Suspense>
  );
}

async function MockPay({ params, searchParams }: PageProps<"/pay/test/[ref]">) {
  const { ref } = await params;
  const sp = await searchParams;
  if (serverEnv().PAYMENT_PROVIDER !== "mock") notFound();
  const returnPath = typeof sp.return === "string" && sp.return.startsWith("/s/") ? sp.return : "/";

  const admin = createSupabaseAdminClient();
  const { data } = await admin.rpc("payment_page_info", { p_provider: "mock", p_provider_ref: ref });
  const payment = data?.[0];
  if (!payment) notFound();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <div className="rounded-lg border border-dashed border-warning bg-warning/10 px-4 py-3 text-sm">
        <strong>Тестовий платіж</strong> - кошти не списуються. Це вбудований тестовий еквайринг Теплопису.
      </div>

      <div className="mt-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{payment.partner_name ?? "Теплопис"}</p>
          <h1 className="mt-1 text-xl font-semibold">Замовлення №{payment.order_number}</h1>
          <p className="text-sm text-muted-foreground">{payment.media_title}, рукописна листівка</p>
        </div>
        <p className="text-2xl font-semibold tabular-nums">{formatUah(payment.amount_minor)}</p>
      </div>

      {payment.status === "success" ? (
        <div className="mt-8">
          <Badge variant="success">Уже оплачено</Badge>
          <a href={returnPath} className="mt-4 block text-sm underline underline-offset-4">
            До статусу замовлення
          </a>
        </div>
      ) : (
        <MockPayForm providerRef={ref} returnPath={returnPath} />
      )}

      <details className="mt-10 text-sm text-muted-foreground">
        <summary className="cursor-pointer">Тестові картки</summary>
        <ul className="mt-3 space-y-1.5">
          {Object.entries(MOCK_CARDS).map(([card, v]) => (
            <li key={card} className="flex justify-between gap-4">
              <span className="font-mono tabular-nums">{card.replace(/(\d{4})(?=\d)/g, "$1 ")}</span>
              <span className="text-right">{v.label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3">Термін дії - будь-яка майбутня дата, CVV - будь-які 3 цифри.</p>
      </details>
    </main>
  );
}
