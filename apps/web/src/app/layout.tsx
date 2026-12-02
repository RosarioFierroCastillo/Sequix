import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sequence Web — Open Source",
  description: "Juega Sequence en tiempo real con tus amigos",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
