import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "CVing CI",
  description: "Competitive intelligence HR Tech di CVing",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>
        <header className="top">
          <div className="in">
            <strong>CVing CI</strong>
            <nav>
              <Link href="/">Panoramica</Link>
              <Link href="/segnali">Segnali</Link>
              <Link href="/report">Report</Link>
              <Link href="/azioni">Azioni</Link>
              <Link href="/matrice">Feature matrix</Link>
              <Link href="/stato">Stato</Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
