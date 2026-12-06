import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type CatalogRow = {
  product_id: string;
  slug: string;
  title: string;
  description: string | null;
  occasions: string[];
  category_slug: string | null;
  category_title: string | null;
  variant_id: string;
  sku: string;
  variant_title: string;
  price_minor: number;
  compare_at_price_minor: number | null;
  available: number;
  image_url: string | null;
};

export type Product = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  occasions: string[];
  categorySlug: string | null;
  categoryTitle: string | null;
  image: string | null;
  variants: { id: string; sku: string; title: string; price: number; compareAt: number | null; available: number }[];
};

/** Каталог магазину з наявністю (функція shop_catalog: лише активні товари й публічні поля). */
export async function loadCatalog(): Promise<Product[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("shop_catalog");
  if (error) throw new Error(`Каталог недоступний: ${error.message}`);
  const byId = new Map<string, Product>();
  for (const r of (data ?? []) as CatalogRow[]) {
    const p =
      byId.get(r.product_id) ??
      byId
        .set(r.product_id, {
          id: r.product_id,
          slug: r.slug,
          title: r.title,
          description: r.description,
          occasions: r.occasions,
          categorySlug: r.category_slug,
          categoryTitle: r.category_title,
          image: r.image_url,
          variants: [],
        })
        .get(r.product_id)!;
    p.variants.push({ id: r.variant_id, sku: r.sku, title: r.variant_title, price: r.price_minor, compareAt: r.compare_at_price_minor, available: r.available });
  }
  return [...byId.values()];
}

export const minPrice = (p: Product) => Math.min(...p.variants.map((v) => v.price));
export const totalAvailable = (p: Product) => p.variants.reduce((s, v) => s + v.available, 0);
