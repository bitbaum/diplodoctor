import { DevelopmentPage } from "@bitbaum/bip-kit/react";
import "@bitbaum/bip-kit/styles.css";
import { getTranslations } from "next-intl/server";
import { shell } from "@/components/ui";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { FLEET_PROFILE_URL, loadFleetPresence } from "@/lib/fleet";
import { ROUTES } from "@/lib/routes";
import { readRoadmapMd } from "@/lib/roadmap-file";
import { shapeRoadmap } from "@/lib/roadmap-view";

const LABELS = [
  "roadmap",
  "changelog",
  "home",
  "profile",
  "beta",
  "source",
  "unavailable",
  "emptyRoadmap",
  "emptyChangelog",
  "progress",
  "target",
] as const;

/**
 * The roadmap or the changelog, inside Diplodoctor's shell. The data is the fleet
 * map's (which ingests ROADMAP.md and CHANGELOG.md from this repository); the
 * chrome is ours. bip-kit's neutral theme is retuned to this site's tokens in
 * globals.css (`--bp-*`). When the map cannot be read, bip-kit says
 * "unavailable" rather than showing a stored copy that may have drifted.
 *
 * The labels are translated; the record text itself is the operator's own
 * words and is left as written, in English, with a line saying so.
 */
export async function DevelopmentRecords({
  section,
  locale,
}: {
  section: "roadmap" | "changelog";
  locale: Locale;
}) {
  const t = await getTranslations("DevelopmentRecords");
  const { development } = await loadFleetPresence();
  // bip-kit renders plain anchors, so the language prefix is applied here.
  const at = (href: string) => getPathname({ href, locale });
  const note = t("englishOnly");
  // The roadmap is read as Now / Next / Later, with a short lead; the changelog is shown as it is.
  const shaped =
    section === "roadmap"
      ? shapeRoadmap(
          development,
          {
            now: t("stage.now"),
            next: t("stage.next"),
            later: t("stage.later"),
          },
          t("lead"),
          readRoadmapMd(),
        )
      : { profile: development, lead: "", rest: "" };

  return (
    <main className={`${shell} py-10 sm:py-14`}>
      {note && <p className="bp-development-column mb-6 text-sm text-fg-secondary">{note}</p>}
      {shaped.lead && (
        <div className="bp-development-column mb-6 text-fg-secondary">
          <p>{shaped.lead}</p>
          {shaped.rest && (
            <details className="mt-1">
              <summary className="text-link cursor-pointer">{t("more")}</summary>
              <p className="mt-2">{shaped.rest}</p>
            </details>
          )}
        </div>
      )}
      <DevelopmentPage
        profile={shaped.profile}
        section={section}
        homeHref={at(ROUTES.home)}
        roadmapHref={at(ROUTES.roadmap)}
        changelogHref={at(ROUTES.changelog)}
        profileHref={FLEET_PROFILE_URL}
        labels={Object.fromEntries(LABELS.map((key) => [key, t(key)]))}
      />
    </main>
  );
}
