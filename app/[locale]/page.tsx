import { getTranslations, setRequestLocale } from "next-intl/server";
import { FloorBand } from "@/components/kit/FloorBand";
import { Rotorelief } from "@/components/kit/Rotorelief";
import { btnPrimary } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { ROUTES } from "@/lib/routes";

const STEPS = ["say", "read", "choose"] as const;
const PRIVACY = ["redact", "browser", "model"] as const;

/**
 * The front door: one sentence, one button, then how it goes. The spiral and
 * the floor band live here only, so either can be dropped without touching
 * another page. Depth sits one click away.
 */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale(toLocale((await params).locale));
  const t = await getTranslations("Home");

  return (
    <main>
      <section className="relative overflow-hidden bg-surface-public">
        <div className="pointer-events-none absolute -top-16 right-[-8rem] max-[640px]:hidden">
          <Rotorelief className="h-[36rem] w-[36rem]" />
        </div>
        <div className="pointer-events-none absolute -right-24 -top-8 hidden opacity-70 max-[640px]:block">
          <Rotorelief className="h-44 w-44" />
        </div>
        <div className="section-shell relative py-12 sm:py-24">
          <div className="rise max-w-xl">
            <div className="kicker">{t("hero.kicker")}</div>
            <h1 className="headline mt-4 text-5xl sm:text-7xl">
              {t("hero.line1")}
              <br />
              {t("hero.line2")}
            </h1>
            <p className="mt-5 max-w-lede text-lg text-fg-primary sm:text-xl">{t("hero.lede")}</p>
            <p className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href={ROUTES.symptom} className={btnPrimary}>
                {t("hero.open")}
              </Link>
              <Link
                href={ROUTES.sampleReport}
                className="text-link inline-flex min-h-11 items-center"
              >
                {t("hero.sample")}
              </Link>
            </p>
            <p className="mt-6 max-w-sm text-sm text-fg-tertiary">{t("hero.mission")}</p>
          </div>
        </div>
      </section>

      <section className="section-shell py-14 sm:py-16" aria-labelledby="how">
        <div id="how" className="kicker">
          {t("how.title")}
        </div>
        <ol className="relative mt-5 grid gap-6 sm:grid-cols-3 sm:gap-12">
          {STEPS.map((key, i) => (
            <li key={key} className="relative grid grid-cols-[3rem_1fr] gap-x-2 sm:block">
              <span className="headline text-5xl leading-none text-accent opacity-55">{i + 1}</span>
              <h2 className="headline mt-0 text-xl sm:mt-3">{t(`how.${key}.title`)}</h2>
              <p className="col-start-2 mt-2 max-w-[30ch] text-fg-tertiary sm:col-auto">
                {t(`how.${key}.body`)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section-shell pb-10" aria-labelledby="privacy">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="privacy" className="headline text-2xl sm:text-3xl">
            {t("privacy.title")}
          </h2>
          <Link
            href={ROUTES.security}
            className="text-link inline-flex min-h-11 items-center text-sm"
          >
            {t("privacy.cta")}
          </Link>
        </div>
        <div className="mt-6 grid gap-8 sm:grid-cols-3">
          {PRIVACY.map((p) => (
            <div key={p} className="border-t-2 border-accent pt-3.5">
              <h3 className="font-semibold text-fg-primary">{t(`privacy.${p}.title`)}</h3>
              <p className="mt-1 text-sm text-fg-tertiary">{t(`privacy.${p}.body`)}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-sm text-fg-tertiary">
          {t("also.lead")}{" "}
          <Link href={ROUTES.card} className="text-link">
            {t("also.card")}
          </Link>
          {" · "}
          <Link href={ROUTES.roadmap} className="text-link">
            {t("also.roadmap")}
          </Link>
        </p>
        <p className="mt-2 text-sm text-fg-tertiary">
          {t("status.text")}{" "}
          <Link href={ROUTES.platform} className="text-link">
            {t("status.link")}
          </Link>
        </p>
      </section>

      <FloorBand />
    </main>
  );
}
