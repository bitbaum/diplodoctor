// The design SSOT for OrangeCat, Loki and Solon: tokens and the self-hosted
// faces they name. It loads before globals.css so the app's few shapes build on it.
import "@bitbaum/design-tokens/tokens.css";
// The shared header and footer (sitekit), themed from the tokens in globals.css.
import "@bitbaum/sitekit/styles.css";
import "@bitbaum/chartkit/styles.css";
// This product's look: the one file that decides it (colour, faces, corners).
import "../theme.css";
import "../globals.css";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Script from "next/script";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FileSync } from "@/components/FileSync";
import { AppTabBar } from "@/components/site/AppTabBar";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Masthead } from "@/components/site/Masthead";
import { routing, toLocale } from "@/i18n/routing";
import { getSession } from "@/lib/auth/session";
import { SITE, brand } from "@/lib/site";
import { THEME_BOOT } from "@/lib/theme";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "Meta" });
  return {
    metadataBase: new URL(SITE.url),
    title: { default: t("title"), template: `%s · ${brand.name}` },
    description: t("description"),
    openGraph: { siteName: brand.name, type: "website", description: t("description") },
    alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}`])) },
  };
}

/**
 * The frame every page shares: the fleet's tokens in this product's own theme
 * (light, or dark by choice), a header with the product's places and the one account,
 * and a footer that holds the rest of the site.
 *
 * Deliberately bare otherwise: no analytics, and one outside script, the
 * env-gated feedback widget below, which /security names. An account
 * is optional and holds no health record — a report is kept in the reader's own
 * browser until there is a server it should sit on.
 */
export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  // Set by proxy.ts. Reading it makes every page render per request, which is
  // what a nonce needs: a nonce baked into a static page is no nonce at all.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const session = await getSession();

  return (
    // The class is set before paint by THEME_BOOT, so React must not insist on
    // the server's. Light is the default; dark follows the device or the toggle.
    <html lang={locale} suppressHydrationWarning data-fc-place="bottom-left">
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="flex min-h-screen flex-col antialiased">
        <NextIntlClientProvider>
          <Masthead signedIn={session !== null} />

          <div id="main" className="flex-1">
            {children}
          </div>

          <SiteFooter />
          <AppTabBar />
          {session && <FileSync />}
        </NextIntlClientProvider>

        {/* The Loki feedback widget: the owner points at what they do not like
            and an agent changes it. Env-gated, so a local run and a fork carry
            no widget at all. */}
        {process.env.NEXT_PUBLIC_FC_WIDGET_TOKEN && (
          <Script
            src="https://loki.orangecat.ch/widget.js"
            strategy="afterInteractive"
            nonce={nonce}
            data-fc-project={process.env.NEXT_PUBLIC_FC_WIDGET_TOKEN}
            data-fc-bottom="72"
          />
        )}
      </body>
    </html>
  );
}
