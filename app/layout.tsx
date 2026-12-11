import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SITE } from "@/lib/site";
import { Analytics } from "@vercel/analytics/react";

const sans = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-instrument-serif",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0C0C0E",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: `${SITE.name} : ${SITE.tagline}`,
  description: SITE.description,
  keywords: [...SITE.keywords],
  authors: [{ name: SITE.name }],
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: "fr_FR",
    title: `${SITE.name} : ${SITE.tagline}`,
    description: SITE.description,
  },
  twitter: {
    card: "summary",
    title: `${SITE.name} : ${SITE.tagline}`,
    description: SITE.description,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={`dark ${sans.variable} ${display.variable}`}>
      <body className="bg-background text-mist-100 min-h-screen flex flex-col font-sans antialiased">
        <a
          href="#contenu-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-gold-400 focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-ink"
        >
          Aller au contenu principal
        </a>
        <div className="film-texture" />
        <Navbar />
        <main id="contenu-principal" tabIndex={-1} className="flex-1 relative focus:outline-hidden">
          {children}
        </main>
        <Footer />
        {process.env.VERCEL === "1" ? <Analytics /> : null}
      </body>
    </html>
  );
}
