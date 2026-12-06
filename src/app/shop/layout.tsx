import type { Metadata } from "next";
import { CartProvider } from "@/components/shop/cart";
import { ShopHeader } from "@/components/shop/shop-header";

export const metadata: Metadata = {
  title: { default: "Магазин", template: "%s · Магазин Теплопису" },
  description: "Поштові листівки, конверти, сургуч і маленькі поштові подарунки.",
};

export default function ShopLayout({ children }: LayoutProps<"/shop">) {
  return (
    <CartProvider>
      <ShopHeader />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-8">{children}</main>
    </CartProvider>
  );
}
