import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CalligrapherView, calligrapherMetadata } from "@/components/site/calligrapher-view";
import { CALLIGRAPHERS, calligrapherBySlug } from "@/lib/calligraphers-public";

export function generateStaticParams() {
  return CALLIGRAPHERS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/calligraphers/[slug]">): Promise<Metadata> {
  return calligrapherMetadata((await params).slug, "uk");
}

export default async function CalligrapherPage({ params }: PageProps<"/calligraphers/[slug]">) {
  const c = calligrapherBySlug((await params).slug);
  if (!c) notFound();
  return <CalligrapherView c={c} locale="uk" />;
}
