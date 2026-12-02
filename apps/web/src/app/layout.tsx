import type { Metadata } from "next";
import { Cinzel, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Sequix — Juego de Mesa Online",
  description: "Juega Sequence en tiempo real sobre una mesa de salón táctil con tus amigos",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${cinzel.variable} ${plusJakarta.variable}`}>
      <body className="tabletop-felt min-h-screen text-amber-50 antialiased selection:bg-gold/30 selection:text-gold-bright">
        {children}
      </body>
    </html>
  );
}
