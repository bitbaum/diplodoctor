import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmergencyBox } from "@/components/kit/EmergencyBox";
import { MoleculeConstellation } from "@/components/kit/MoleculeConstellation";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { contentLang, loadSubstances } from "@/content/substances/types";
import { ROUTES } from "@/lib/routes";
import { brand } from "@/lib/site";
import { substancePagesOn } from "@/lib/substance-pages";

type Params = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const t = await getTranslations({
    locale: toLocale((await params).locale),
    namespace: "Substances",
  });
  const robots = { index: false, follow: false };
  return substancePagesOn() ? { title: t("index.title"), robots } : { robots };
}

export default async function SubstancesPage({ params }: Params) {
  if (!substancePagesOn()) notFound();
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("Substances");
  const lang = contentLang(locale);
  const { substances, sources } = loadSubstances();

  return (
    <main className="section-shell py-8 max-lg:pb-24 sm:py-10 lg:pb-10">
      <p className="text-sm text-fg-tertiary">
        <Link href={ROUTES.home} className="text-link">
          {brand.name}
        </Link>
        {" / "}
        {t("index.crumb")}
      </p>
      <h1 className="headline mt-3 max-w-[26ch] text-4xl sm:text-5xl">{t("index.title")}</h1>
      <p className="mt-3 max-w-lede text-lg text-fg-secondary">{t("index.lede")}</p>
      {locale !== lang && <p className="mt-3 text-fg-secondary">{t("page.fallbackNotice")}</p>}

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-4">
          {substances.map((s) => {
            const years = [
              ...new Set(
                s.sections
                  .flatMap((sec) => sec.claims ?? [])
                  .flatMap((c) => c.sources.map((x) => sources.get(x.id)?.year))
                  .filter((y): y is string => Boolean(y) && y !== "n/a"),
              ),
            ].sort();
            const claimCount = s.sections.reduce((n, sec) => n + (sec.claims?.length ?? 0), 0);
            const sourceCount = new Set(
              s.sections.flatMap((sec) =>
                (sec.claims ?? []).flatMap((c) => c.sources.map((x) => x.id)),
              ),
            ).size;
            return (
              <Link
                key={s.slug}
                href={ROUTES.substance(s.slug)}
                className="relative block min-h-[11rem] overflow-hidden rounded-surface border border-border-subtle bg-surface-base px-6 py-6 no-underline"
              >
                {s.smiles && (
                  <MoleculeConstellation
                    smiles={s.smiles}
                    className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-fg-primary"
                    width={280}
                    height={200}
                  />
                )}
                <div className="relative max-w-[60%]">
                  <h2 className="headline text-3xl">{s.name[lang]}</h2>
                  {s.summary && (
                    <p className="mt-2 text-sm text-fg-secondary">{s.summary.text[lang]}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-pill border border-border px-2.5 py-0.5 text-xs">
                      {t("index.claims", { count: claimCount })}
                    </span>
                    <span className="rounded-pill border border-border px-2.5 py-0.5 text-xs">
                      {t("index.sources", { count: sourceCount })}
                    </span>
                    {years.length > 0 && (
                      <span className="rounded-pill border border-border px-2.5 py-0.5 text-xs">
                        {years[0]}–{years[years.length - 1]}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-fg-tertiary">
                    {t("page.lastChecked")} {s.lastChecked}
                    {s.reviewStatus === "draft" ? ` · ${t("page.draftNote")}` : ""}
                  </p>
                  <p className="mt-3 text-sm font-semibold">{t("index.card")} →</p>
                </div>
              </Link>
            );
          })}
          <p className="max-w-lede text-sm text-fg-tertiary">{t("page.disclaimer")}</p>
        </div>
        <aside className="hidden lg:block">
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
