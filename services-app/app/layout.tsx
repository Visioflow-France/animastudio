import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

/* Manrope, la police de l'animation d'origine — variable, donc tous les
   poids (light et semibold des titres) sont couverts. */
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Nos services — Anima Studio",
  description:
    "Création de contenu, gestion des réseaux sociaux, contenu événementiel, photoshoots & direction artistique : choisissez votre fenêtre.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${manrope.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
