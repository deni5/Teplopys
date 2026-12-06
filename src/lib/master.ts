import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Замовлення з черги поточного каліграфа (через calligrapher_queue: без телефону й адреси).
 * Повертає null, якщо замовлення не належить каліграфу.
 */
export async function getMyOrder(orderId: string) {
  if (!/^[0-9a-f-]{36}$/.test(orderId)) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("calligrapher_queue");
  if (error) return null;
  return data?.find((o) => o.id === orderId) ?? null;
}

export async function getMyShipment(orderId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("calligrapher_shipment", { p_order_id: orderId });
  return data?.[0] ?? null;
}
