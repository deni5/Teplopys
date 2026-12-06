import { Suspense } from "react";
import Link from "next/link";
import { ProductImage } from "@/components/shop/product-image";
import { loadCatalog, minPrice, totalAvailable } from "@/lib/shop";
import { cn, formatUah } from "@/lib/utils";

export default function ShopPage(props: PageProps<"/shop">) {
  return (
    <>
      <h1 className="font-serif text-4xl">Магазин</h1>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Поштові листівки, конверти, сургуч і маленькі подарунки, що вміщаються в поштове відправлення.
      </p>
      <Suspense fallback={<GridSkeleton />}>
        <Catalog {...props} />
      </Suspense>
    </>
  );
}

async function Catalog({ searchParams }: PageProps<"/shop">) {
  const sp = await searchParams;
  const active = typeof sp.c === "string" ? sp.c : null;
  const products = await loadCatalog();
  const categories = [...new Map(products.filter((p) => p.categorySlug).map((p) => [p.categorySlug!, p.categoryTitle!])).entries()];
  const shown = active ? products.filter((p) => p.categorySlug === active) : products;

  return (
    <>
      <nav className="mt-8 flex flex-wrap gap-2" aria-label="Категорії">
        <CategoryLink href="/shop" active={!active}>
          Усе
        </CategoryLink>
        {categories.map(([slug, title]) => (
          <CategoryLink key={slug} href={`/shop?c=${slug}`} active={active === slug}>
            {title}
          </CategoryLink>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="mt-10 text-muted-foreground">У цій категорії поки немає товарів.</p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
          {shown.map((p) => {
            const soldOut = totalAvailable(p) === 0;
            return (
              <li key={p.id}>
                <Link href={`/shop/p/${p.slug}`} className="group block">
                  <div className="relative overflow-hidden rounded-xl">
                    <ProductImage src={p.image} alt={p.title} category={p.categorySlug} className="transition-transform duration-500 group-hover:scale-[1.02]" />
                    {soldOut && (
                      <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-xs">Немає в наявності</span>
                    )}
                  </div>
                  <p className="mt-3 text-sm leading-snug">{p.title}</p>
                  <p className="mt-1 text-sm font-medium tabular-nums">
                    {p.variants.length > 1 ? "від " : ""}
                    {formatUah(minPrice(p))}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function CategoryLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-9 items-center rounded-full border px-4 text-sm transition-colors",
        active ? "border-foreground bg-foreground text-background" : "hover:bg-secondary",
      )}
    >
      {children}
    </Link>
  );
}

function GridSkeleton() {
  return (
    <div className="mt-16 grid grid-cols-2 gap-4 md:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
