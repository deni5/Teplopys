import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Адміністрування", robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={null}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const user = await requireRole("admin");
  return (
    <AppShell
      section="Адміністрування"
      userName={user.full_name}
      wide
      nav={[
        { href: "/admin", label: "Замовлення" },
        { href: "/admin/qa", label: "Перевірка фото" },
        { href: "/admin/shop", label: "Магазин" },
        { href: "/admin/calligraphers", label: "Каліграфи" },
        { href: "/admin/partners", label: "Партнери" },
        { href: "/admin/partners/qr", label: "QR-коди" },
        { href: "/admin/messages", label: "Повідомлення" },
        { href: "/admin/notifications", label: "Telegram" },
      ]}
    >
      {children}
    </AppShell>
  );
}
