import type { Metadata } from "next";
import { Figtree, Gabarito } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

// next/font descarga las fuentes al compilar y las sirve desde el propio dominio:
// el navegador no le pide nada a Google.
const gabarito = Gabarito({
  variable: "--font-gabarito",
  subsets: ["latin"],
  weight: ["500", "600", "900"],
  display: "swap",
});

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lomito · Peluquería y veterinaria canina",
  description: "Peluquería y veterinaria canina en Quito.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // El CSP lleva un nonce distinto en cada petición (src/proxy.ts), así que la
  // página se genera en cada visita y no se guarda ya armada.
  await connection();

  return (
    <html lang="es" className={`${gabarito.variable} ${figtree.variable}`}>
      <body>{children}</body>
    </html>
  );
}
