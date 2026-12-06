import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Теплопис - живі рукописні листівки",
  description: "Платформа рукописних листівок, каліграфії та поштових подарунків для бізнесу і людей.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uk">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">{children}</body>
    </html>
  );
}
