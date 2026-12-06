import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Майстерня", robots: { index: false } };

export default function MasterLayout({ children }: LayoutProps<"/master">) {
  return (
    <Suspense fallback={null}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const user = await requireRole("calligrapher");
  return (
    <AppShell section="Майстерня" userName={user.full_name} nav={[{ href: "/master", label: "Черга" }]}>
      {children}
    </AppShell>
  );
}
