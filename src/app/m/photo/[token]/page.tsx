import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PhotoUploader } from "@/components/master/photo-uploader";
import { hashToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Фото листівки", robots: { index: false } };

/** Сторінка для телефона каліграфа (QR-міст): без входу, лише за одноразовим посиланням. */
export default function BridgePage(props: PageProps<"/m/photo/[token]">) {
  return (
    <Suspense fallback={null}>
      <Bridge {...props} />
    </Suspense>
  );
}

async function Bridge({ params }: PageProps<"/m/photo/[token]">) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) notFound();
  const admin = createSupabaseAdminClient();
  const { data } = await admin.rpc("bridge_token_info", { p_token_hash: hashToken(token) });
  const order = data?.[0];

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 py-8">
      <p className="font-serif text-lg italic">Теплопис</p>
      {!order ? (
        <div className="mt-16">
          <h1 className="text-xl font-semibold">Посилання прострочене</h1>
          <p className="mt-2 text-muted-foreground">Відскануйте новий QR-код на екрані компʼютера.</p>
        </div>
      ) : (
        <>
          <div className="mt-12">
            <p className="text-sm text-muted-foreground">Замовлення №{order.order_number}</p>
            <h1 className="mt-1 text-2xl font-semibold">Фото готової листівки</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Покладіть листівку на рівну світлу поверхню, без тіней і відблисків. Текст має бути різким і повністю в кадрі.
            </p>
          </div>
          <div className="mt-auto pb-4">
            <PhotoUploader token={token} variant="phone" />
            <p className="mt-4 text-center text-xs text-muted-foreground">Фото одразу зʼявиться на екрані компʼютера.</p>
          </div>
        </>
      )}
    </main>
  );
}
