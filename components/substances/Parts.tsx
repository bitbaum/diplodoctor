import type { ContentLang, Emergency, Source } from "@/content/substances/types";
import { btnPrimary, card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/lib/routes";
import { type ClaimLabels, Claims } from "./Claims";

export type EmergencyLabels = {
  title: string;
  lead: string;
  sub: string;
  poison: string;
  listening: string;
};

const phone = "inline-flex min-h-11 items-center underline underline-offset-4";

/** Always open, always first: 144, then 145 and 143 as smaller additions. */
export function EmergencyBox({
  emergency,
  sources,
  lang,
  labels,
  claimLabels,
}: {
  emergency: Emergency;
  sources: Map<string, Source>;
  lang: ContentLang;
  labels: EmergencyLabels;
  claimLabels: ClaimLabels;
}) {
  return (
    <section aria-labelledby="emergency-title" className={`${card} border-2 border-fg-primary`}>
      <h2 id="emergency-title" className="kicker">
        {labels.title}
      </h2>
      <p className="mt-2">
        <a href="tel:144" className={`${phone} headline text-4xl sm:text-5xl`}>
          {labels.lead}
        </a>
      </p>
      <p className="text-fg-secondary">{labels.sub}</p>
      <p className="mt-1 flex flex-wrap gap-x-6 text-sm">
        <a href="tel:145" className={phone}>
          {labels.poison}
        </a>
        <a href="tel:143" className={phone}>
          {labels.listening}
        </a>
      </p>
      <h3 lang={lang} className="mt-6 mb-4 text-xl font-semibold text-fg-primary">
        {emergency.title[lang]}
      </h3>
      <Claims claims={emergency.claims} sources={sources} lang={lang} labels={claimLabels} />
    </section>
  );
}

/** The one next step every one of these pages ends on. */
export function NextStep({ label }: { label: string }) {
  return (
    <p className="mt-16">
      <Link href={ROUTES.care} className={btnPrimary}>
        {label}
      </Link>
    </p>
  );
}
