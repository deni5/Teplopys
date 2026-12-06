"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { myPartner } from "@/lib/merchant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ActionResult = { ok: boolean; message: string };

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // без схожих символів 0/O, 1/I

function shortCode(length = 8) {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Новий QR-код партнера. Вставка через RLS: лише для свого партнера. */
export async function createQrCode(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const label = String(formData.get("label") ?? "").trim();
  if (label.length < 2 || label.length > 120) return { ok: false, message: "Назва точки - від 2 до 120 символів" };
  const partner = await myPartner();
  if (!partner) return { ok: false, message: "Партнера не знайдено" };
  const supabase = await createSupabaseServerClient();
  for (let attempt = 0; attempt < 3; attempt++) {
    const { error } = await supabase.from("partner_qr_links").insert({ partner_id: partner.id, short_code: shortCode(), label });
    if (!error) {
      revalidatePath("/business/qr");
      return { ok: true, message: "QR-код створено" };
    }
    if (error.code !== "23505") return { ok: false, message: "Не вдалося створити QR-код" };
  }
  return { ok: false, message: "Спробуйте ще раз" };
}
