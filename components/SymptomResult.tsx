"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Urgency } from "@/lib/health-item";
import { toLocale } from "@/i18n/routing";
import { EMERGENCY_GUIDANCE } from "@/lib/emergency";
import { eyebrow } from "./ui";

const BORDER: Record<Urgency, string> = {
  routine: "border-border-subtle",
  soon: "border-status-warning",
  emergency: "border-status-negative",
};

const ICON: Record<Urgency, string> = { routine: "✓", soon: "◔", emergency: "⚠" };
const TONE: Record<Urgency, string> = {
  routine: "text-fg-primary",
  soon: "text-status-warning",
  emergency: "text-status-negative",
};
const STEPS: readonly Urgency[] = ["routine", "soon", "emergency"];

/**
 * Where this sits on a three-step scale. Each step is written out and the
 * current one is marked with a shape and bold text, so colour is never the only
 * signal.
 */
export function UrgencyScale({ urgency }: { urgency: Urgency }) {
  const t = useTranslations("Symptom");
  return (
    <ol className="mt-3 grid grid-cols-3 gap-2 text-sm" aria-label={t("scale")}>
      {STEPS.map((step, i) => {
        const on = step === urgency;
        return (
          <li
            key={step}
            aria-current={on ? "step" : undefined}
            className={`rounded-control border px-2 py-1.5 text-center ${
              on
                ? `border-2 font-semibold ${BORDER[step]} ${TONE[step]}`
                : "border-border-subtle text-fg-secondary"
            }`}
          >
            <span aria-hidden="true">{on ? `${ICON[step]} ` : `${i + 1}. `}</span>
            {t(`urgency.${step}.chip`)}
          </li>
        );
      })}
    </ol>
  );
}

export type Facts = {
  bodyPart?: string;
  side?: string;
  duration?: string;
  mechanism?: string;
  functionLost: string[];
};

/** Where, how long, how it started, what can no longer be done: what was understood, to check. */
export function SymptomFacts({ facts }: { facts: Facts }) {
  const t = useTranslations("Symptom");
  const rows: [string, string | undefined][] = [
    [
      t("facts.where"),
      [facts.bodyPart, facts.side && t(`side.${facts.side as "left" | "right" | "both"}`)]
        .filter(Boolean)
        .join(", "),
    ],
    [t("facts.duration"), facts.duration],
    [t("facts.mechanism"), facts.mechanism],
    [t("facts.lost"), facts.functionLost.join(", ")],
  ];
  const shown = rows.filter(([, v]) => v);
  if (shown.length === 0) return null;
  return (
    <dl className="card-soft grid gap-x-6 gap-y-1.5 text-base sm:grid-cols-[auto_1fr]">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-semibold text-fg-secondary">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * How soon, and what it can go with: the same box the report's attention uses.
 * An emergency shows the emergency guidance and nothing else, whatever is
 * passed in (lib/symptom.ts writes it into new readings; this covers a symptom
 * saved before that). The next step is a button on the page, not a sentence.
 */
export function SymptomResult({
  urgency,
  answer,
  nextStep,
}: {
  urgency: Urgency;
  answer: string;
  nextStep: string;
}) {
  const t = useTranslations("Symptom");
  const report = useTranslations("Report");
  const emergency = urgency === "emergency";
  const guidance = EMERGENCY_GUIDANCE[toLocale(useLocale())];
  return (
    <div className="grid gap-4">
      <aside
        aria-labelledby="urgency"
        className={`rounded-control border-2 px-5 py-4 ${BORDER[urgency]}`}
      >
        <p className={eyebrow}>{report("attentionEyebrow")}</p>
        <h2 id="urgency" className="mt-1.5 text-xl font-semibold tracking-tight">
          <span aria-hidden="true" className={`mr-2 ${TONE[urgency]}`}>
            {ICON[urgency]}
          </span>
          {t(`urgency.${urgency}.title`)}
        </h2>
        <UrgencyScale urgency={urgency} />
        <p className="mt-2 text-base leading-relaxed">{emergency ? guidance.answer : answer}</p>
        {!emergency && (
          <p className="mt-3 border-t border-border-subtle pt-3 text-sm leading-relaxed text-fg-secondary">
            {nextStep}
          </p>
        )}
      </aside>
      <p className="text-sm text-fg-secondary">{t("notice")}</p>
    </div>
  );
}
