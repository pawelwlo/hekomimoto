import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import localFont from "next/font/local";
import { Outfit, Montserrat } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { routing } from "@/i18n/routing";
import { QuoteWidgetProvider } from "@/components/providers/QuoteWidgetProvider";
import { DeferredChrome } from "@/components/providers/DeferredChrome";
import {
  GoogleTagManagerHead,
  GoogleTagManagerNoscript,
} from "@/components/providers/GoogleTagManager";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MobileStickyBar } from "@/components/layout/MobileStickyBar";
import { localBusinessJsonLd } from "@/lib/schema";
import { siteConfig } from "@/content/site";
import "../globals.css";

/** Usuzi Italic — native italic cut (not synthetic slant) */
const usuzi = localFont({
  src: [
    {
      path: "../../fonts/usuzi/usuziital.ttf",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-usuzi",
  display: "swap",
  preload: false,
});

const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  variable: "--font-montserrat",
  display: "swap",
  weight: ["600", "700"],
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${usuzi.variable} ${outfit.variable} ${montserrat.variable}`}
    >
      <head>
        <GoogleTagManagerHead />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessJsonLd()),
          }}
        />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <GoogleTagManagerNoscript />
        <NextIntlClientProvider messages={messages}>
          <QuoteWidgetProvider>
            <a href="#main" className="skip-link">
              Skip to content
            </a>
            <Navbar />
            <main id="main">{children}</main>
            <Footer />
            <MobileStickyBar />
            <DeferredChrome />
            <Analytics />
            <div className="sr-only" aria-hidden>
              {siteConfig.phone} · {siteConfig.email}
            </div>
          </QuoteWidgetProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
