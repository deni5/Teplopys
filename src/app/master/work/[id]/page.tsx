import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Conveyor } from "@/components/master/conveyor";
import { getMyOrder, getMyShipment } from "@/lib/master";
import { signedPhotoUrl } from "@/lib/photos";

export default function WorkPage(props: PageProps<"/master/work/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
      <Work {...props} />
    </Suspense>
  );
}

async function Work({ params }: PageProps<"/master/work/[id]">) {
  const { id } = await params;
  const order = await getMyOrder(id);
  if (!order) notFound();
  const [shipment, photoUrl] = await Promise.all([getMyShipment(id), signedPhotoUrl(order.qa_photo_path)]);
  return <Conveyor order={order} initialPhotoUrl={photoUrl} initialTtn={shipment?.ttn_number ?? null} />;
}
