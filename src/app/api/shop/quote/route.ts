import { NextResponse, type NextRequest } from "next/server";
import { loadCatalog } from "@/lib/shop";

/** Поточні назви, ціни й наявність для артикулів із кошика браузера. */
export async function GET(request: NextRequest) {
  const skus = (request.nextUrl.searchParams.get("skus") ?? "").split(",").filter(Boolean).slice(0, 30);
  if (skus.length === 0) return NextResponse.json({ items: [] });
  const catalog = await loadCatalog();
  const items = catalog.flatMap((p) =>
    p.variants
      .filter((v) => skus.includes(v.sku))
      .map((v) => ({
        sku: v.sku,
        title: p.variants.length > 1 ? `${p.title} · ${v.title}` : p.title,
        slug: p.slug,
        image: p.image,
        category: p.categorySlug,
        price: v.price,
        available: v.available,
      })),
  );
  return NextResponse.json({ items });
}
