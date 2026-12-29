"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const input = z.object({ id: z.uuid(), status: z.enum(["new", "done"]) });

/** Позначає повідомлення опрацьованим або повертає в нові. Права перевіряє RLS (лише адміністратор). */
export async function setMessageStatus(formData: FormData) {
  const parsed = input.safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("contact_messages").update({ status: parsed.data.status }).eq("id", parsed.data.id);
  revalidatePath("/admin/messages");
}
