import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const QA_BUCKET = "qa-photos";

/** Тимчасове посилання на фото листівки (10 хвилин). Доступ перевіряє код, що викликає. */
export async function signedPhotoUrl(path: string | null | undefined, seconds = 600) {
  if (!path) return null;
  const admin = createSupabaseAdminClient();
  const { data } = await admin.storage.from(QA_BUCKET).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}
