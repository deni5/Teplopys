import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AppRole = "admin" | "merchant" | "calligrapher";

export const HOME_BY_ROLE: Record<AppRole, string> = {
  admin: "/admin",
  merchant: "/business",
  calligrapher: "/master",
};

/** Поточний користувач застосунку (з таблиці app_users через RLS) або null. */
export async function currentAppUser() {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return null;
  const { data } = await supabase
    .from("app_users")
    .select("id, role, full_name, partner_id, merchant_subrole, is_active")
    .eq("auth_uid", uid)
    .maybeSingle();
  if (!data || !data.is_active) return null;
  return { ...data, role: data.role as AppRole };
}

/** Для layout розділу: пускає лише потрібну роль, інших - на їхню сторінку або на вхід. */
export async function requireRole(role: AppRole) {
  const user = await currentAppUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect(HOME_BY_ROLE[user.role]);
  return user;
}
