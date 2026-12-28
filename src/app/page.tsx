import type { Metadata } from "next";
import { HomeView } from "@/components/site/home-view";
import { lp, LOCALES } from "@/i18n";

export const metadata: Metadata = {
  alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, lp(l)])) },
};

export default function Home() {
  return <HomeView locale="uk" />;
}
