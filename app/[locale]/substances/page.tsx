import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageLayout } from "@/components/site/PageLayout";
import { claimLabels, emergencyLabels } from "@/components/substances/labels";
import { EmergencyBox, NextStep } from "@/components/substances/Parts";
import { card, link } from "@/components/ui";
import { contentLang, loadSubstances } from "@/content/substances/types";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { ROUTES } from "@/lib/routes";
import { substancePagesOn } from "@/lib/substance-pages";

type Params = { params: Promise<{ locale: string }> };

// The flag is read per request: a build must never bake either answer in.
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
  const { substances, emergency, sources } = loadSubstances();

  return (
    <PageLayout title={t("index.title")} lede={t("index.lede")}>
      {locale !== lang && <p className="mb-6 text-fg-secondary">{t("page.fallbackNotice")}</p>}
      <EmergencyBox
        emergency={emergency}
        sources={sources}
        lang={lang}
        labels={emergencyLabels(t)}
        claimLabels={claimLabels(t)}
      />
      <p className="mt-6 max-w-prose text-fg-secondary">{t("page.disclaimer")}</p>
      {substances.some((s) => s.reviewStatus === "draft") && (
        <p className="mt-2 text-sm text-fg-secondary">{t("page.draftNote")}</p>
      )}
      <ul className="mt-10 grid gap-4 md:grid-cols-3">
        {substances.map((s) => (
          <li key={s.slug} className={card}>
            <h2 lang={lang} className="text-2xl font-semibold text-fg-primary">
              {s.name[lang]}
            </h2>
            <Link
              href={ROUTES.substance(s.slug)}
              className={`${link} inline-flex min-h-11 items-center`}
            >
              {t("index.card")}
            </Link>
          </li>
        ))}
      </ul>
      <NextStep label={t("page.next")} />
    </PageLayout>
  );
}
