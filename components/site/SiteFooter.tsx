import { brand } from "@/lib/site";
import { SiteFooter as SharedFooter } from "@bitbaum/sitekit/react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { FLEET_SLUG, loadFleetPresence } from "@/lib/fleet";
import { EXTERNAL, ROUTES } from "@/lib/routes";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Languages } from "./Masthead";

/**
 * Every page on the site, one scroll away, in sitekit's application footer:
 * the layout and the touch targets are the package's; the groups, the words,
 * the disclaimer and the sibling products are Diplodoctor's.
 */
export async function SiteFooter() {
  const t = await getTranslations("Footer");
  // The sibling products, from the fleet map: a footer that typed them would
  // be a copy of the portfolio. And whether Diplodoctor has its own OrangeCat
  // profile and Solon organisation: linked only when the map reports one.
  const { pillars, orangecatUrl, solonUrl } = await loadFleetPresence();
  const siblings = pillars.filter((p) => p.slug !== FLEET_SLUG && p.url);
  const l = (key: string, href: string) => ({ href, label: t(`links.${key}`) });

  return (
    <SharedFooter
      appearance="application"
      chrome={{ name: brand.name, tagline: t("tagline"), footerNote: t("tagline") }}
      Link={Link}
      label={t("sections.product")}
      groups={[
        {
          label: t("sections.product"),
          links: [
            l("today", ROUTES.today),
            l("records", ROUTES.records),
            l("ask", ROUTES.ask),
            l("new", ROUTES.newReport),
            l("care", ROUTES.care),
            l("measure", ROUTES.measure),
            l("profile", ROUTES.profile),
            l("settings", ROUTES.settings),
          ],
        },
        {
          label: t("sections.platform"),
          links: [
            l("platform", ROUTES.platform),
            l("security", ROUTES.security),
            l("ecosystem", ROUTES.ecosystem),
          ],
        },
        {
          label: t("sections.open"),
          links: [
            l("roadmap", ROUTES.roadmap),
            l("changelog", ROUTES.changelog),
            l("source", EXTERNAL.repo),
            l("license", EXTERNAL.license),
            ...(orangecatUrl ? [l("orangecat", orangecatUrl)] : []),
            ...(solonUrl ? [l("solon", solonUrl)] : []),
          ],
        },
      ]}
      extra={
        <span className="grid gap-3">
          <span className="flex items-center md:hidden">
            <Languages />
            <ThemeToggle />
          </span>
          <span className="flex flex-wrap items-center gap-x-4 font-semibold text-fg-primary">
            {t("emergency")}
            <a
              href="tel:144"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              144
            </a>
            <a
              href="tel:112"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              112
            </a>
          </span>
          <span className="max-w-copy">{t("disclaimer")}</span>
          <span>{t("openSource")}</span>
          {siblings.length > 0 && (
            <span aria-label={t("fleet")} className="flex flex-wrap gap-x-4">
              {siblings.map((p) => (
                <a
                  key={p.slug}
                  href={p.url!}
                  className="inline-flex min-h-11 items-center hover:text-fg-primary"
                >
                  {p.name}
                </a>
              ))}
            </span>
          )}
        </span>
      }
    />
  );
}
