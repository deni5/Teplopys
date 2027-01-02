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

/** Товарне замовлення зібрано: тестова ТТН + статус «Відправлено». */
export async function dispatchShopOrder(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const me = await currentAppUser();
  if (me?.role !== "admin") return { ok: false, message: "Доступ лише для адміністратора" };
  const orderId = String(formData.get("orderId") ?? "");
  const supabase = await createSupabaseServerClient();
  const { data: order } = await supabase.from("orders").select("id, status, has_handwritten").eq("id", orderId).maybeSingle();
  if (!order || order.has_handwritten || order.status !== "paid") return { ok: false, message: "Замовлення не готове до відправки" };
  try {
    const { createShipmentForOrder } = await import("@/lib/shipping/create");
    await createShipmentForOrder(orderId);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Не вдалося створити ТТН" };
  }
  const { error } = await supabase.rpc("admin_shop_dispatch", { p_order_id: orderId });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/shop");
  return { ok: true, message: "Відправлено" };
}

export async function receiveStock(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const variantId = String(formData.get("variantId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 0);
  if (!Number.isInteger(quantity) || quantity === 0) return { ok: false, message: "Вкажіть кількість" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_receive_stock", { p_variant_id: variantId, p_quantity: quantity, p_comment: "Надходження (адмінка)" });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/shop");
  return { ok: true, message: `Доступно: ${data}` };
}

export async function updateVariant(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const variantId = String(formData.get("variantId") ?? "");
  const price = Math.round(Number(String(formData.get("price") ?? "").replace(",", ".")) * 100);
  const isActive = formData.get("isActive") === "on";
  if (!Number.isFinite(price) || price < 0) return { ok: false, message: "Некоректна ціна" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_update_variant", { p_variant_id: variantId, p_price_minor: price, p_is_active: isActive });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/shop");
  return { ok: true, message: "Збережено" };
}

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Фото товару: перевірка типу й розміру, публічне сховище product-images. */
export async function uploadProductImage(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const me = await currentAppUser();
  if (me?.role !== "admin") return { ok: false, message: "Доступ лише для адміністратора" };
  const productId = String(formData.get("productId") ?? "");
  const file = formData.get("file");
  if (!/^[0-9a-f-]{36}$/.test(productId)) return { ok: false, message: "Товар не знайдено" };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Оберіть файл" };
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return { ok: false, message: "Формат: JPG, PNG або WebP" };
  if (file.size > 4 * 1024 * 1024) return { ok: false, message: "Файл до 4 МБ" };

  const admin = createSupabaseAdminClient();
  const path = `${productId}/${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
  const up = await admin.storage.from("product-images").upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) return { ok: false, message: "Не вдалося завантажити фото" };
  const url = admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  const { error } = await admin.from("product_images").insert({ product_id: productId, url, sort_order: -Math.floor(Date.now() / 1000), alt: null });
  if (error) return { ok: false, message: "Фото завантажено, але не привʼязано до товару" };
  revalidatePath("/admin/shop");
  revalidatePath("/shop");
  return { ok: true, message: "Фото додано" };
}

/** Графік каліграфа: місто відправки, робочі дні, денний ліміт, відсічка і запас часу. */
export async function setCalligrapherSchedule(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const calligrapherId = String(formData.get("calligrapherId") ?? "");
  const cityRef = String(formData.get("cityRef") ?? "");
  const cityName = String(formData.get("cityName") ?? "").trim();
  const workDays = formData.getAll("workDays").map(Number).filter((d) => d >= 1 && d <= 7);
  const cutoff = String(formData.get("shipCutoff") ?? "");
  const lead = Number(formData.get("leadMinutes") ?? 0);
  const capacity = Number(formData.get("capacity") ?? 0);
  const available = formData.get("available") === "on";

  if (!/^\d{2}:\d{2}$/.test(cutoff)) return { ok: false, message: "Вкажіть годину відсічки" };
  if (!Number.isInteger(capacity) || capacity < 0) return { ok: false, message: "Ліміт - ціле число" };
  if (!Number.isInteger(lead)) return { ok: false, message: "Запас часу - ціле число хвилин" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_set_calligrapher_schedule", {
    p_calligrapher_id: calligrapherId,
    p_city_np_ref: cityRef,
    p_city_name: cityName,
    p_work_days: workDays,
    p_ship_cutoff: cutoff,
    p_same_day_lead_minutes: lead,
    p_daily_capacity: capacity,
    p_is_available: available,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/calligraphers");
  return { ok: true, message: "Графік збережено" };
}

const CANCEL_RESULT: Record<string, string> = {
  cancelled: "Замовлення скасовано",
  refunded: "Повернення зафіксовано",
  already_cancelled: "Замовлення вже скасоване",
  already_refunded: "Повернення вже зафіксоване",
};

/** Скасування або повернення: облік коштів і сторнування комісії партнера виконує функція бази. */
export async function cancelOrder(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const orderId = String(formData.get("orderId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  const refund = formData.get("refund") === "on";
  if (!reason) return { ok: false, message: "Вкажіть причину" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_cancel_order", { p_order_id: orderId, p_reason: reason, p_refund: refund });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin");
  revalidatePath("/admin/partners", "layout");
  return { ok: true, message: CANCEL_RESULT[data ?? ""] ?? "Готово" };
}
