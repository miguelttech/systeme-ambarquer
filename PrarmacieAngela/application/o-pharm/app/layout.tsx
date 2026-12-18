import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SCRIPT_THEME } from "@/lib/theme";
import "./globals.css";

// une seule famille pour toute l'application (titres, texte, chiffres) : Inter
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Pharmacie Angela — Votre croix, votre lumière",
  description: "Choisissez, créez et préparez les animations de votre croix de pharmacie LED.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
