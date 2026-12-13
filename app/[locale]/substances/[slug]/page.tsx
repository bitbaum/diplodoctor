import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageLayout } from "@/components/site/PageLayout";
import { Claims } from "@/components/substances/Claims";
import { claimLabels, emergencyLabels } from "@/components/substances/labels";
import { EmergencyBox, NextStep } from "@/components/substances/Parts";
import { link } from "@/components/ui";
import { contentLang, loadSubstances } from "@/content/substances/types";
import { toLocale } from "@/i18n/routing";
import { substancePagesOn } from "@/lib/substance-pages";

type Params = { params: Promise<{ locale: string; slug: string }> };

// The flag is read per request: a build must never bake either answer in.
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
  const labels = claimLabels(t);
  const checked = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(substance.lastChecked),
  );
  const deeper = substance.deeperResearch;

  return (
    <PageLayout title={substance.name[lang]}>
      {locale !== lang && <p className="mb-6 text-fg-secondary">{t("page.fallbackNotice")}</p>}
      <EmergencyBox
        emergency={emergency}
        sources={sources}
        lang={lang}
        labels={emergencyLabels(t)}
        claimLabels={labels}
      />
      <p className="mt-6 max-w-prose text-fg-secondary">{t("page.disclaimer")}</p>
      <p className="mt-2 text-sm text-fg-secondary">
        {substance.reviewStatus === "draft" && <span>{t("page.draftNote")} </span>}
        <span>
          {t("page.lastChecked")}: <time dateTime={substance.lastChecked}>{checked}</time>
        </span>
      </p>

      {/* Open from the start, so sources are in plain sight and a link to one
          statement lands on it in every browser, with no script. */}
      {substance.sections
        .filter((section) => !section.sharedFile)
        .map((section) => {
          const title = (
            <h2 lang={lang} className="inline text-2xl font-semibold text-fg-primary">
              {section.title[lang]}
            </h2>
          );
          const body = (
            <div className="mt-6">
              <Claims claims={section.claims ?? []} sources={sources} lang={lang} labels={labels} />
            </div>
          );
          // Who should not take it never folds away.
          return section.id === "notFor" ? (
            <section key={section.id} className="mt-10 border-t border-border-strong pt-4">
              {title}
              {body}
            </section>
          ) : (
            <details key={section.id} open className="mt-10 border-t border-border pt-4">
              <summary className="min-h-11 cursor-pointer">{title}</summary>
              {body}
            </details>
          );
        })}

      {deeper && (
        <p className="mt-10">
          <a
            href={deeper.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${link} inline-flex min-h-11 items-center`}
          >
            {deeper.label || t("page.deeper")}
          </a>
        </p>
      )}
      <NextStep label={t("page.next")} />
    </PageLayout>
  );
}
