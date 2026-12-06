import { NextResponse, type NextRequest } from "next/server";
import { getMyOrder, getMyShipment } from "@/lib/master";
import { signedPhotoUrl } from "@/lib/photos";
import { hashToken, randomToken } from "@/lib/security";
import { createShipmentForOrder } from "@/lib/shipping/create";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/**
 * Дії конвеєра каліграфа. Кожна дія спершу перевіряє, що замовлення належить
 * поточному каліграфу (calligrapher_queue працює через RLS-контекст користувача).
 *   GET  state  - статус, фото, ТТН (для опитування з ПК)
 *   POST start  - взяти в роботу
 *   POST bridge - одноразове посилання для телефона (QR-міст), 15 хвилин
 *   POST ready  - «Готово до відправки»: списання бланка, гонорар, ТТН
 *   POST ship   - «Передано на пошту»
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/master/orders/[id]/[action]">) {
  const { id, action } = await ctx.params;
  if (action !== "state") return fail("Невідома дія", 404);
  const order = await getMyOrder(id);
  if (!order) return fail("Замовлення не знайдено", 404);
  const shipment = await getMyShipment(id);
  return NextResponse.json({
    status: order.status,
    photoUrl: await signedPhotoUrl(order.qa_photo_path),
    ttn: shipment?.ttn_number ?? null,
  });
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/master/orders/[id]/[action]">) {
  const { id, action } = await ctx.params;
  const order = await getMyOrder(id);
  if (!order) return fail("Замовлення не знайдено", 404);
  const supabase = await createSupabaseServerClient();

  switch (action) {
    case "start": {
      const { data, error } = await supabase.rpc("calligrapher_start_order", { p_order_id: id });
      return error ? fail(error.message) : NextResponse.json({ status: data });
    }

    case "bridge": {
      if (!["in_progress", "qa_review", "photo_ready"].includes(order.status)) {
        return fail("Спершу візьміть замовлення в роботу");
      }
      const { data: me } = await supabase.from("calligraphers").select("id").single();
      if (!me) return fail("Профіль каліграфа не знайдено", 403);
      const token = randomToken(24);
      const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
      const admin = createSupabaseAdminClient();
      const { error } = await admin.from("photo_bridge_tokens").insert({
        token_hash: hashToken(token),
        order_id: id,
        calligrapher_id: me.id,
        expires_at: expiresAt,
      });
      if (error) return fail("Не вдалося створити посилання", 500);
      return NextResponse.json({ url: `${request.nextUrl.origin}/m/photo/${token}`, path: `/m/photo/${token}`, expiresAt });
    }

    case "ready": {
      const { error } = await supabase.rpc("calligrapher_mark_ready", { p_order_id: id });
      if (error) return fail(error.message);
      try {
        const shipment = await createShipmentForOrder(id);
        return NextResponse.json({ status: "ready_to_ship", ttn: shipment.ttn_number });
      } catch (e) {
        // Статус уже ready_to_ship; ТТН можна створити повторним натисканням (ідемпотентно).
        return fail(e instanceof Error ? e.message : "Не вдалося створити ТТН", 502);
      }
    }

    case "ship": {
      const { data, error } = await supabase.rpc("calligrapher_mark_shipped", { p_order_id: id });
      return error ? fail(error.message) : NextResponse.json({ status: data });
    }

    default:
      return fail("Невідома дія", 404);
  }
}
