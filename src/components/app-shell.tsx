import Link from "next/link";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

type NavItem = { href: string; label: string };

export function AppShell({
  section,
  userName,
  nav,
  children,
  wide = false,
}: {
  section: string;
  userName: string;
  nav: NavItem[];
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur print:hidden">
        <div className={`mx-auto flex h-14 items-center gap-6 px-5 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
          <Link href="/" className="font-serif text-lg italic">
            Теплопис
          </Link>
          <span className="hidden text-sm text-muted-foreground sm:inline">{section}</span>
          <nav className="flex flex-1 gap-4 text-sm">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="text-muted-foreground transition-colors hover:text-foreground">
                {n.label}
              </Link>
            ))}
          </nav>
          <span className="hidden text-sm sm:inline">{userName}</span>
          <form action="/api/auth/signout" method="post">
            <Button variant="ghost" size="icon" aria-label="Вийти" type="submit">
              <LogOut />
            </Button>
          </form>
        </div>
      </header>
      <main className={`mx-auto px-5 py-8 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>{children}</main>
    </div>
  );
}
