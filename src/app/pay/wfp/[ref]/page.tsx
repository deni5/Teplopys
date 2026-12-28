import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AutoSubmitForm } from "@/components/payments/auto-submit-form";
import { serverEnv } from "@/lib/env";
import { wfpPurchaseForm, type WfpPaymentMeta } from "@/lib/payments/wayforpay";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatUah } from "@/lib/utils";

export const metadata: Metadata = { title: "Оплата замовлення", robots: { index: false } };

export default function WfpPayPage(props: PageProps<"/pay/wfp/[ref]">) {
  return (
    <Suspense fallback={null}>
      <WfpPay {...props} />
    </Suspense>
  );
}

async function WfpPay({ params }: PageProps<"/pay/wfp/[ref]">) {
  const { ref } = await params;
  if (serverEnv().PAYMENT_PROVIDER !== "wayforpay" || !/^tp_[A-Za-z0-9_-]{8,40}$/.test(ref)) notFound();

  const admin = createSupabaseAdminClient();
  const { data: payment } = await admin
    .from("payments")
    .select("amount_minor, status, is_test, raw_last_payload")
    .eq("provider", "wayforpay")
    .eq("provider_ref", ref)
    .maybeSingle();
  if (!payment) notFound();

  const meta = payment.raw_last_payload as WfpPaymentMeta | null;
  const returnPath = meta?.kind === "wfp_meta" && meta.returnPath.startsWith("/s/") ? meta.returnPath : "/";
  const open = (payment.status === "created" || payment.status === "processing") && meta?.kind === "wfp_meta";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <p className="font-serif text-lg italic">Теплопис</p>
      {payment.is_test && (
        <div className="mt-6 rounded-lg border border-dashed border-warning bg-warning/10 px-4 py-3 text-sm">
          <strong>Тестовий платіж WayForPay</strong> - кошти не списуються. Картка 4111 1111 1111 1111, будь-яка майбутня дата і CVV.
        </div>
      )}
      <div className="mt-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Оплата замовлення</h1>
          {meta?.kind === "wfp_meta" && <p className="mt-1 text-sm text-muted-foreground">{meta.productName}</p>}
        </div>
        <p className="text-2xl font-semibold tabular-nums">{formatUah(payment.amount_minor)}</p>
      </div>

      {open ? (
        <>
          <AutoSubmitForm {...wfpPurchaseForm(ref, payment.amount_minor, meta)} />
          <p className="mt-3 text-sm text-muted-foreground">Переходимо на захищену сторінку оплати WayForPay.</p>
        </>
      ) : (
        <div className="mt-8 rounded-xl border bg-card p-5 text-sm">
          <p>{payment.status === "success" ? "Замовлення вже оплачено." : "Час на оплату минув. Оформіть замовлення ще раз."}</p>
          <a href={returnPath} className="mt-3 inline-block font-medium underline underline-offset-4">
            До статусу замовлення
          </a>
        </div>
      )}
    </main>
  );
}
