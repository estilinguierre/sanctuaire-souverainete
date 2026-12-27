import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Forge Field — Jarvis de Chantier",
  description: "Copilote terrain vocal pour artisans et PME du BTP : stock, dépenses, devis, référencement local.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#e67e22" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
