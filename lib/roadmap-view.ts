import { phaseOf, type DevelopmentProfile } from "@bitbaum/bip-kit";

/**
 * How the roadmap is shown: a short lead with the rest behind a toggle, and one
 * plain status per goal (Now / Next / Later) instead of a percentage that reads
 * "0% recorded progress" on every line. The record itself is untouched; this
 * only shapes what is drawn.
 */
export type Stage = "now" | "next" | "later";

/** Shipped and in-progress work is "now"; anything the map does not name is "next". */
export function stageOf(status: string | null): Stage {
  const phase = phaseOf(status);
  return phase === "shipped" ? "now" : phase;
}

/** The first `count` sentences, and whatever follows them. */
export function splitSentences(text: string, count = 2): { lead: string; rest: string } {
  const parts = text.trim().match(/.+?(?:[.!?]+(?=\s|$)|$)\s*/gs) ?? [text.trim()];
  const lead = parts.slice(0, count).join("").trim();
  const rest = parts.slice(count).join("").trim();
  return { lead, rest };
}

export function shapeRoadmap(
  profile: DevelopmentProfile | null,
  stageLabel: Record<Stage, string>,
): { profile: DevelopmentProfile | null; lead: string; rest: string } {
  if (!profile) return { profile, lead: "", rest: "" };
  const { lead, rest } = splitSentences(profile.what ?? "");
  return {
    lead,
    rest,
    profile: {
      ...profile,
      // The lead and its toggle are drawn by the page, above the records.
      what: null,
      roadmap: profile.roadmap.map((goal) => ({
        ...goal,
        status: stageLabel[stageOf(goal.status)],
        progress: null,
        milestones: [],
      })),
    },
  };
}
