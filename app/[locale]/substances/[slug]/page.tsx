import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ClaimWithSource } from "@/components/kit/ClaimWithSource";
import { CollapsibleSection } from "@/components/kit/CollapsibleSection";
import { EmergencyBox } from "@/components/kit/EmergencyBox";
import { MoleculeConstellation } from "@/components/kit/MoleculeConstellation";
import { btnPrimary } from "@/components/ui";
import { contentLang, loadSubstances, type Claim, type Source } from "@/content/substances/types";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { ROUTES } from "@/lib/routes";
import { substancePagesOn } from "@/lib/substance-pages";

type Params = { params: Promise<{ locale: string; slug: string }> };

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return loadSubstances().substances.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, slug } = await params;
  const robots = { index: false, follow: false };
  if (!substancePagesOn()) return { robots };
  const substance = loadSubstances().substances.find((s) => s.slug === slug);
  return { title: substance?.name[contentLang(toLocale(locale))], robots };
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function claimSources(claim: Claim, sources: Map<string, Source>) {
  return claim.sources.map((c) => {
    const src = sources.get(c.id);
    return {
      id: c.id,
      label: src?.label ?? c.id,
      year: src?.year,
      url: src?.url,
      quote: c.quote,
      hideQuote: c.hideQuote,
      kind: src?.kind,
      opened: src?.opened,
      host: src?.url ? hostOf(src.url) : undefined,
    };
  });
}

export default async function SubstancePage({ params }: Params) {
  if (!substancePagesOn()) notFound();
  const { locale: segment, slug } = await params;
  const locale = toLocale(segment);
  setRequestLocale(locale);
  const { substances, emergency, sources } = loadSubstances();
  const substance = substances.find((s) => s.slug === slug);
  if (!substance) notFound();

  const t = await getTranslations("Substances");
  const lang = contentLang(locale);
  const checked = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(substance.lastChecked),
  );
  const ownClaims = substance.sections.reduce((n, s) => n + (s.claims?.length ?? 0), 0);

  return (
    <main className="section-shell relative py-7 max-lg:pb-24">
      {substance.smiles && (
        <MoleculeConstellation
          smiles={substance.smiles}
          className="pointer-events-none absolute right-2 top-10 h-28 w-28 text-fg-primary lg:right-8 lg:top-0 lg:h-[280px] lg:w-[360px]"
          width={360}
          height={280}
        />
      )}
      <p className="text-sm text-fg-tertiary">
        <Link href={ROUTES.substances} className="text-link">
          {t("index.crumb")}
        </Link>
        {" / "}
        {substance.name[lang]}
      </p>
      <div className="relative mt-3 max-w-2xl">
        <h1 className="headline text-5xl sm:text-6xl">{substance.name[lang]}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          {substance.reviewStatus === "draft" && (
            <span className="rounded-pill border border-status-warning/40 bg-status-warning-subtle px-2.5 py-0.5 text-xs font-semibold text-status-warning">
              {t("page.draftNote")}
            </span>
          )}
          <span className="rounded-pill border border-border px-2.5 py-0.5 text-xs">
            {t("page.lastChecked")} {checked}
          </span>
          <span className="rounded-pill border border-border px-2.5 py-0.5 text-xs">
            {t("index.claims", { count: ownClaims })}
          </span>
        </div>
        {locale !== lang && <p className="mt-3 text-fg-secondary">{t("page.fallbackNotice")}</p>}
        <p className="mt-3 max-w-lede text-sm text-fg-secondary">{t("page.disclaimer")}</p>
        {substance.summary && (
          <p className="mt-3 max-w-lede text-fg-primary">{substance.summary.text[lang]}</p>
        )}
        {substance.dependence && (
          <p className="mt-2 text-sm text-fg-secondary">
            {t("page.dependence")}: {substance.dependence.level}. {substance.dependence.text[lang]}
          </p>
        )}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          {substance.sections.map((section) => {
            const claims =
              section.sharedFile === "call-144.json" ? emergency.claims : (section.claims ?? []);
            if (claims.length === 0) return null;
            const open =
              section.id === "overview" || section.id === "notFor" || section.id === "risks";
            return (
              <CollapsibleSection
                key={section.id}
                id={section.id}
                title={section.title[lang]}
                count={t("index.claims", { count: claims.length })}
                defaultOpen={open}
              >
                {claims.map((claim) => (
                  <ClaimWithSource
                    key={claim.id}
                    id={claim.id}
                    text={claim.text[lang]}
                    sources={claimSources(claim, sources)}
                    sourcesLabel={t("page.sources")}
                    showLabel={t("page.showSources")}
                    hideLabel={t("page.quoteHidden")}
                    copyLabel={t("page.statementLink")}
                    extra={
                      claim.evidence ? (
                        <p className="mt-1 text-xs text-fg-tertiary">
                          {t(`page.evidence.${claim.evidence}`)}
                        </p>
                      ) : null
                    }
                  />
                ))}
              </CollapsibleSection>
            );
          })}

          {substance.deeperResearch && (
            <p className="mt-8">
              <a
                href={substance.deeperResearch.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link inline-flex min-h-11 items-center"
              >
                {substance.deeperResearch.label || t("page.deeper")}
              </a>
            </p>
          )}

          <div className="mt-9 flex flex-col items-start gap-2">
            <div className="kicker">{t("page.nextKicker")}</div>
            <Link href={ROUTES.care} className={`${btnPrimary} w-full max-w-md`}>
              {t("page.next")}
            </Link>
            <p className="max-w-md text-xs text-fg-tertiary">{t("page.nextHint")}</p>
          </div>
        </div>
        <aside className="hidden lg:sticky lg:top-6 lg:block">
          <EmergencyBox
            title={t("page.box144Title")}
            lead={t("page.box144Lead")}
            sub={t("page.box144Sub")}
            numbers={[
              { number: "144", label: t("page.box144Lead") },
              { number: "145", label: t("page.poisonShort") },
              { number: "143", label: t("page.listeningShort") },
            ]}
          />
          <nav className="mt-5" aria-label={t("page.onThisPage")}>
            <div className="kicker mb-1.5">{t("page.onThisPage")}</div>
            {substance.sections.map((section) => {
              const n =
                section.sharedFile === "call-144.json"
                  ? emergency.claims.length
                  : (section.claims?.length ?? 0);
              return (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="flex justify-between gap-3 border-b border-border-subtle py-1.5 text-sm text-fg-secondary no-underline"
                >
                  <span>{section.title[lang]}</span>
                  <b className="font-mono text-xs font-normal text-fg-muted">{n}</b>
                </a>
              );
            })}
          </nav>
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
        <EmergencyBox
          variant="bar"
          title={t("page.box144Title")}
          lead={t("page.box144Lead")}
          sub={`${t("page.poison")} · ${t("page.listening")}`}
          numbers={[{ number: "144", label: t("page.call") }]}
        />
      </div>
    </main>
  );
}
