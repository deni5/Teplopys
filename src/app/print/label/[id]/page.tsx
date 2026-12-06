import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { PrintButton } from "@/components/master/print-button";
import { currentAppUser } from "@/lib/auth";
import { getMyOrder, getMyShipment } from "@/lib/master";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Наліпка 100×100", robots: { index: false } };

/**
 * Термоналіпка 100×100 мм (тестовий макет). Дані отримувача беруться на сервері лише
 * для власного замовлення каліграфа; телефон частково приховано.
 */
export default function LabelPage(props: PageProps<"/print/label/[id]">) {
  return (
    <Suspense fallback={null}>
      <Label {...props} />
    </Suspense>
  );
}

async function Label({ params }: PageProps<"/print/label/[id]">) {
  const { id } = await params;
  const user = await currentAppUser();
  if (!user) redirect("/login");
  if (user.role !== "calligrapher") notFound();

  const order = await getMyOrder(id);
  const shipment = await getMyShipment(id);
  if (!order || !shipment?.ttn_number) notFound();

  const admin = createSupabaseAdminClient();
  const { data: r } = await admin
    .from("orders")
    .select("recipient_name, recipient_phone, delivery_city_name, delivery_warehouse_name")
    .eq("id", id)
    .single();
  const phone = r?.recipient_phone ? `${r.recipient_phone.slice(0, 6)} ••• •• ${r.recipient_phone.slice(-2)}` : "";
  const ttn = shipment.ttn_number;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-muted p-6 print:bg-white print:p-0">
      <style>{`@page { size: 100mm 100mm; margin: 0 } @media print { body { background: #fff } }`}</style>
      <div className="flex h-[100mm] w-[100mm] flex-col justify-between border border-black bg-white p-[5mm] text-black print:border-0">
        <div className="flex items-start justify-between text-[3mm]">
          <span className="font-semibold">НОВА ПОШТА · ТЕСТ</span>
          <span>№{order.order_number}</span>
        </div>
        <div>
          <p className="text-[2.6mm] uppercase">ТТН</p>
          <p className="font-mono text-[6.5mm] font-bold tracking-wider">{ttn.replace(/(\d{4})(?=\d)/g, "$1 ")}</p>
          <div className="mt-[1.5mm] flex h-[12mm] items-end gap-[0.4mm]" aria-hidden>
            {ttn.split("").map((d, i) => (
              <span key={i} className="flex gap-[0.3mm]">
                <span className="bg-black" style={{ width: `${0.3 + (Number(d) % 3) * 0.35}mm`, height: "12mm" }} />
                <span className="bg-black" style={{ width: `${0.3 + ((Number(d) + i) % 2) * 0.35}mm`, height: "12mm" }} />
              </span>
            ))}
          </div>
        </div>
        <div className="space-y-[1mm] text-[3.2mm] leading-tight">
          <p className="text-[2.6mm] uppercase">Отримувач</p>
          <p className="font-semibold">{r?.recipient_name}</p>
          <p>{phone}</p>
          <p>
            {r?.delivery_city_name}, {r?.delivery_warehouse_name}
          </p>
        </div>
        <div className="flex justify-between border-t border-black pt-[1.5mm] text-[2.6mm]">
          <span>Відправник: Теплопис (тест)</span>
          <span>Документи · 0,1 кг</span>
        </div>
      </div>
      <PrintButton />
    </main>
  );
}
