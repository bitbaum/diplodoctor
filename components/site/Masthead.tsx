"use client";
import { brand } from "@/lib/site";

import { SiteMasthead } from "@bitbaum/sitekit/react";
import { useLocale, useTranslations } from "next-intl";
import { EmergencyBox } from "@/components/kit/EmergencyBox";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Link, usePathname } from "@/i18n/navigation";
import { localeNames, locales } from "@/i18n/routing";
import { ROUTES } from "@/lib/routes";
import { Logo } from "./Logo";

/** The places in the header. Everything else is one scroll away, in the footer. */
const NAV = ["today", "records", "ask", "care"] as const;

/**
 * The header is sitekit's application masthead: the menu, its phone fold,
 * the skip link, active states and touch targets belong to the package, so a
 * fix there reaches this site with the next version. Diplodoctor supplies the
 * words, the places, its mark and the account, language and theme controls.
 */
export function Masthead({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("Nav");
  const footer = useTranslations("Footer");
  const pathname = usePathname();
  const current = pathname.split("/")[1] ?? "";

  return (
    <SiteMasthead
      appearance="application"
      chrome={{ name: brand.name, tagline: footer("tagline"), footerNote: footer("tagline") }}
      navItems={NAV.map((key) => ({ path: ROUTES[key].slice(1), label: t(key) }))}
      currentPath={current}
      Link={Link}
      mainId="main"
      skipLabel={t("skip")}
      navLabel={t("main")}
      menuLabel={t("menu")}
      brand={
        <span className="inline-flex items-center gap-3">
          {/* The spaced wordmark is wide: the small one on a phone, so the row fits. */}
          <span className="sm:hidden">
            <Logo size="sm" />
          </span>
          <span className="hidden sm:inline">
            <Logo />
          </span>
          {/* Fleet AGENTS.md: nothing is "Live". Served and unfinished says so. */}
          <span className="hidden rounded-control border border-border px-1.5 py-0.5 font-mono text-[0.625rem] uppercase tracking-caps text-fg-secondary sm:inline">
            {t("beta")}
          </span>
          <a
            href="tel:144"
            className="inline-flex min-h-9 items-center rounded-pill border border-status-negative/45 bg-status-negative-subtle px-2 text-sm font-bold text-status-negative no-underline sm:hidden"
          >
            144
          </a>
        </span>
      }
      actions={
        <>
          <EmergencyBox
            variant="pill"
            title={t("emergency")}
            lead={t("emergency")}
            numbers={[{ number: "144", label: t("emergency") }]}
          />
          <Link
            href={signedIn ? ROUTES.account : ROUTES.signIn}
            aria-current={current === (signedIn ? "account" : "sign-in") ? "page" : undefined}
          >
            {signedIn ? t("account") : t("signIn")}
          </Link>
          {/* Languages and the theme do not fit a phone's header: there they
              are at the foot of every page. */}
          <div className="hidden items-center md:flex">
            <Languages />
            <ThemeToggle />
          </div>
        </>
      }
    />
  );
}

/**
 * Plain links, so the language changes with JavaScript off and a reader can
 * open another language in a new tab. sitekit has no language switcher yet.
 */
export function Languages() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={t("language")} className="flex items-center">
      {locales.map((l) => (
        <Link
          key={l}
          href={pathname}
          locale={l}
          lang={l}
          hrefLang={l}
          aria-current={l === locale ? "true" : undefined}
          title={localeNames[l]}
          className="inline-flex min-h-11 min-w-9 items-center justify-center font-mono text-xs uppercase text-fg-tertiary transition-colors hover:text-fg-primary aria-[current=true]:text-fg-primary"
        >
          <span aria-hidden="true">{l}</span>
          <span className="sr-only">{localeNames[l]}</span>
        </Link>
      ))}
    </nav>
  );
}
