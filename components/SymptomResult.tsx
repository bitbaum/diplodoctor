"use client";

import { useTranslations } from "next-intl";
import type { Urgency } from "@/lib/health-item";
import { eyebrow } from "./ui";

const BORDER: Record<Urgency, string> = {
  routine: "border-border-subtle",
  soon: "border-status-warning",
  emergency: "border-status-negative",
};

/**
 * How soon, what it can go with, and the one next step: the same box the
 * report's attention uses, with the same emergency line, so the two read as
 * one product. Shown after a check and again when a saved symptom is opened.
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
  return (
    <div className="grid gap-5">
      <aside
        aria-labelledby="urgency"
        className={`rounded-control border-2 px-5 py-4 ${BORDER[urgency]}`}
      >
        <p className={eyebrow}>{report("attentionEyebrow")}</p>
        <h2 id="urgency" className="mt-1.5 text-xl font-semibold tracking-tight">
          {t(`urgency.${urgency}.title`)}
        </h2>
        <p className="mt-2 leading-relaxed">{answer}</p>
        <p className="mt-3 border-t border-border-subtle pt-3 text-xs leading-relaxed text-fg-secondary">
          {report("emergency")}
        </p>
      </aside>
      <div>
        <p className={eyebrow}>{t("nextStep")}</p>
        <p className="mt-1.5 font-semibold">{nextStep}</p>
      </div>
      <p className="text-sm text-fg-secondary">{t("notice")}</p>
    </div>
  );
}
