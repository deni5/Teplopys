import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Теплопис - живі рукописні листівки", template: "%s · Теплопис" },
  description: "Рукописні листівки від професійних каліграфів для магазинів, квіткових студій, HR і подій.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1d21" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
