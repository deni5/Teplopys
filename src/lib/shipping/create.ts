import "server-only";
import { randomInt } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Створення ТТН. Ідемпотентно: повторний виклик для того самого замовлення повертає наявну ТТН.
 * У тестовому режимі - вигаданий номер формату Нової Пошти (14 цифр, префікс 2045).
 */
export async function createShipmentForOrder(orderId: string) {
  const env = serverEnv();
  if (env.SHIPPING_PROVIDER !== "mock") throw new Error("Інтеграцію з Новою Поштою ще не підключено");
  const admin = createSupabaseAdminClient();
  const key = `order:${orderId}`;

  const existing = await admin.from("shipments").select("ttn_number, status").eq("idempotency_key", key).maybeSingle();
  if (existing.data?.ttn_number) return existing.data;

  const ttn = `2045${String(randomInt(0, 1e10)).padStart(10, "0")}`;
  const { error } = await admin.from("shipments").insert({
    order_id: orderId,
    provider: "mock",
    idempotency_key: key,
    ttn_number: ttn,
    status: "created",
    attempts: 1,
  });
  if (error && error.code !== "23505") throw new Error(`Не вдалося створити ТТН: ${error.message}`);
  const created = await admin.from("shipments").select("ttn_number, status").eq("idempotency_key", key).single();
  return created.data!;
}
