import type { ClaimLabels } from "./Claims";
import type { EmergencyLabels } from "./Parts";

type T = (key: string) => string;

export function claimLabels(t: T): ClaimLabels {
  return {
    sources: t("page.sources"),
    statementLink: t("page.statementLink"),
    showQuote: t("page.showQuote"),
    quoteHidden: t("page.quoteHidden"),
  };
}

export function emergencyLabels(t: T): EmergencyLabels {
  return {
    title: t("page.box144Title"),
    lead: t("page.box144Lead"),
    sub: t("page.box144Sub"),
    poison: t("page.poison"),
    listening: t("page.listening"),
  };
}
