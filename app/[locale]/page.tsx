import { getTranslations, setRequestLocale } from "next-intl/server";
import { btnPrimary, soft } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { ROUTES } from "@/lib/routes";

const DO = [
  { key: "report", href: ROUTES.newReport },
  { key: "measure", href: ROUTES.measure },
  { key: "care", href: ROUTES.care },
  { key: "ask", href: ROUTES.ask },
] as const;
const PRIVACY = ["redact", "browser", "model"] as const;

/**
 * The front door, and deliberately short: say plainly what you can do, offer
 * the one thing to press, and show the four things in one row. Nothing here is
 * claimed unless it is true today: no clinician count, no testimonial, no
 * "trusted by". Everything with depth lives one click away, and
 * lib/copy-budget.test.ts holds the page to a word budget.
 */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale(toLocale((await params).locale));
  const t = await getTranslations("Home");

  return (
    <main>
      <section className="public-backdrop border-b border-border-subtle">
        <div className="section-shell py-12 sm:py-section-tight">
          <div className="rise max-w-3xl">
            <div className="kicker">{t("hero.kicker")}</div>
            <h1 className="headline-caps mt-4 text-4xl sm:text-6xl">
              {t("hero.line1")}
              <br />
              {t("hero.line2")}
            </h1>
            <p className="mt-5 max-w-lede text-lg text-fg-primary sm:text-xl">{t("hero.lede")}</p>
            <p className="mt-3 max-w-lede text-base text-fg-secondary">{t("hero.mission")}</p>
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
          </div>
        </div>
      </section>

      <section className="section-shell py-10 sm:py-section-tight" aria-labelledby="can">
        <h2 id="can" className="headline-caps text-2xl sm:text-3xl">
          {t("can.title")}
        </h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DO.map(({ key, href }) => (
            <li key={key}>
              <Link
                href={href}
                className={`${soft} block h-full transition-colors hover:bg-surface-public`}
              >
                <span className="block text-lg font-semibold text-fg-primary">
                  {t(`can.${key}.title`)}
                </span>
                <span className="mt-1 block text-fg-secondary">{t(`can.${key}.body`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y border-border-subtle bg-surface-public py-10 sm:py-section-tight">
        <div className="section-shell">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="headline-caps text-2xl sm:text-3xl">{t("privacy.title")}</h2>
            <Link
              href={ROUTES.security}
              className="text-link inline-flex min-h-11 items-center text-base"
            >
              {t("privacy.cta")}
            </Link>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {PRIVACY.map((p) => (
              <div key={p}>
                <span className="block h-1 w-6 bg-accent" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-semibold text-fg-primary">
                  {t(`privacy.${p}.title`)}
                </h3>
                <p className="mt-1 text-fg-secondary">{t(`privacy.${p}.body`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <p className="section-shell pb-10 pt-6 text-base text-fg-secondary">
        {t("status.text")}{" "}
        <Link href={ROUTES.platform} className="text-link">
          {t("status.link")}
        </Link>
      </p>
    </main>
  );
}
