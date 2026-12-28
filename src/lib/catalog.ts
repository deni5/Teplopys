import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Каталог для конструктора: лише активні позиції, лише публічні поля. */
export async function loadOrderCatalog() {
  const admin = createSupabaseAdminClient();
  const [media, styles, templates, designs] = await Promise.all([
    admin.from("media_types").select("code, title, description, max_chars, price_minor").eq("is_active", true).order("sort_order"),
    admin.from("calligraphy_styles").select("code, title, tool_name, extra_price_minor").eq("is_active", true).order("title"),
    admin.from("text_templates").select("occasion, title, body").eq("is_active", true).order("sort_order"),
    admin.from("card_designs").select("code, title, image_path, price_minor").eq("is_active", true).order("sort_order"),
  ]);
  const error = media.error ?? styles.error ?? templates.error ?? designs.error;
  if (error) throw new Error(`Каталог недоступний: ${error.message}`);
  return { media: media.data ?? [], styles: styles.data ?? [], templates: templates.data ?? [], designs: designs.data ?? [] };
}

export async function loadOrderPartner(slug: string) {
  const admin = createSupabaseAdminClient();
  const { data } = await admin.rpc("order_page_partner", { p_slug: slug });
  return data?.[0] ?? null;
}
