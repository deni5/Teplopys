"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { currentAppUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ActionResult = { ok: boolean; message: string };

/** Призначення каліграфа: перевірки ролі, стилю та sandbox - у функції бази. */
export async function assignCalligrapher(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const orderId = String(formData.get("orderId") ?? "");
  const calligrapherId = String(formData.get("calligrapherId") ?? "");
  if (!orderId || !calligrapherId) return { ok: false, message: "Оберіть каліграфа" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_assign_order", { p_order_id: orderId, p_calligrapher_id: calligrapherId });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin");
  return { ok: true, message: "Призначено" };
}

export async function qaDecision(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const orderId = String(formData.get("orderId") ?? "");
  const approve = formData.get("decision") === "approve";
  const comment = String(formData.get("comment") ?? "").slice(0, 300) || undefined;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_qa_decision", { p_order_id: orderId, p_approve: approve, p_comment: comment });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/qa");
  return { ok: true, message: approve ? "Фото схвалено" : "Повернуто каліграфу на доопрацювання" };
}

export async function markDelivered(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const orderId = String(formData.get("orderId") ?? "");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_mark_delivered", { p_order_id: orderId });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin");
  return { ok: true, message: "Доставлено" };
}

export async function setPartnerStatus(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const partnerId = String(formData.get("partnerId") ?? "");
  const status = String(formData.get("status") ?? "");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_set_partner_status", { p_partner_id: partnerId, p_status: status });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/partners");
  return { ok: true, message: "Збережено" };
}

export async function addInventory(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const calligrapherId = String(formData.get("calligrapherId") ?? "");
  const mediaTypeId = String(formData.get("mediaTypeId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 0);
  if (!Number.isInteger(quantity) || quantity === 0) return { ok: false, message: "Вкажіть кількість" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_add_inventory", {
    p_calligrapher_id: calligrapherId,
    p_media_type_id: mediaTypeId,
    p_quantity: quantity,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/calligraphers");
  return { ok: true, message: `Залишок: ${data} шт.` };
}

export type CreateCalligrapherResult = ActionResult & { email?: string; password?: string };

/**
 * Новий каліграф: обліковий запис Auth з тимчасовим паролем + профіль.
 * Пароль показується адміністратору один раз, щоб передати майстру особисто.
 */
export async function createCalligrapher(_prev: CreateCalligrapherResult | null, formData: FormData): Promise<CreateCalligrapherResult> {
  const me = await currentAppUser();
  if (me?.role !== "admin") return { ok: false, message: "Доступ лише для адміністратора" };

  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const styles = formData.getAll("styles").map(String);
  const qaRequired = formData.get("qaRequired") === "on";
  const capacity = Number(formData.get("capacity") ?? 15);

  if (fullName.length < 2) return { ok: false, message: "Вкажіть ім'я" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "Вкажіть коректний email" };
  if (phone && !/^\+380\d{9}$/.test(phone)) return { ok: false, message: "Телефон у форматі +380XXXXXXXXX" };
  if (city.length < 2) return { ok: false, message: "Вкажіть місто" };
  if (styles.length === 0) return { ok: false, message: "Оберіть хоча б один стиль" };

  const admin = createSupabaseAdminClient();
  const password = `Tp-${randomBytes(9).toString("base64url")}`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
  if (created.error || !created.data.user) {
    return { ok: false, message: /already|registered|exists/i.test(created.error?.message ?? "") ? "Цей email уже зайнятий" : "Не вдалося створити обліковий запис" };
  }

  const { error } = await admin.rpc("create_calligrapher", {
    p: { auth_uid: created.data.user.id, full_name: fullName, email, phone, city_name: city, style_codes: styles, qa_required: qaRequired, daily_capacity: capacity },
  });
  if (error) {
    await admin.auth.admin.deleteUser(created.data.user.id);
    return { ok: false, message: error.code === "23505" ? "Email або телефон уже використовується" : "Не вдалося створити профіль каліграфа" };
  }
  revalidatePath("/admin/calligraphers");
  return { ok: true, message: "Каліграфа створено", email, password };
}
