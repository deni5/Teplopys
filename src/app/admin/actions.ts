"use server";

import { revalidatePath } from "next/cache";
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
