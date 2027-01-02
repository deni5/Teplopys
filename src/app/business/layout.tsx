import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Кабінет партнера", robots: { index: false } };

export default function BusinessLayout({ children }: LayoutProps<"/business">) {
  return (
    <Suspense fallback={null}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const user = await requireRole("merchant");
  return (
    <AppShell
      section="Кабінет партнера"
      userName={user.full_name}
      wide
      nav={[
        { href: "/business", label: "Огляд" },
        { href: "/business/orders", label: "Замовлення" },
        { href: "/business/qr", label: "QR-коди" },
        { href: "/business/commission", label: "Комісія" },
      ]}
    >
      {children}
    </AppShell>
  );
}
