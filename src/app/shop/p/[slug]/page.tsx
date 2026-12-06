import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AddToCart } from "@/components/shop/add-to-cart";
import { ProductImage } from "@/components/shop/product-image";
import { loadCatalog } from "@/lib/shop";

export default function ProductPage(props: PageProps<"/shop/p/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-xl bg-muted" />}>
      <ProductDetail {...props} />
    </Suspense>
  );
}

async function ProductDetail({ params }: PageProps<"/shop/p/[slug]">) {
  const { slug } = await params;
  const product = (await loadCatalog()).find((p) => p.slug === slug);
  if (!product) notFound();

  return (
    <>
      <Link href={product.categorySlug ? `/shop?c=${product.categorySlug}` : "/shop"} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {product.categoryTitle ?? "Магазин"}
      </Link>
      <div className="mt-6 grid gap-10 md:grid-cols-2">
        <ProductImage src={product.image} alt={product.title} category={product.categorySlug} />
        <div className="md:pt-6">
          <h1 className="font-serif text-3xl leading-tight md:text-4xl">{product.title}</h1>
          {product.description && <p className="mt-4 text-muted-foreground">{product.description}</p>}
          <AddToCart variants={product.variants} />
          <dl className="mt-10 space-y-2 border-t pt-6 text-sm text-muted-foreground">
            <div className="flex justify-between">
              <dt>Доставка</dt>
              <dd>Нова Пошта, за тарифами перевізника</dd>
            </div>
            <div className="flex justify-between">
              <dt>Відправка</dt>
              <dd>протягом 1-2 робочих днів після оплати</dd>
            </div>
          </dl>
        </div>
      </div>
    </>
  );
}
