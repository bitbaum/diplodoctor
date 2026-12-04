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

/**
 * ROADMAP.md's own sections, by goal id (`{#id}`): Now is shipped and live,
 * Next is planned, Later is wanted. The fleet map's status is the first word
 * but it has said "active" for every goal (and listed goals that are not in
 * ROADMAP.md at all), so a goal this table knows is shown where ROADMAP.md puts it.
 */
export const STAGE_BY_ID: Record<string, Stage> = {
  file: "now",
  symptom: "now",
  measure: "now",
  read: "now",
  care: "now",
  mdr: "now",
  look: "now",
  core: "next",
  round: "next",
  clinics: "next",
  marketplace: "next",
  matters: "next",
};

/**
 * The goals the map listed before ROADMAP.md was ingested, by what their title
 * says. Records, reasoning on reports and symptoms are live; the compliance
 * engine, the marketplace and clinic/tourism onboarding are not.
 */
const STAGE_BY_TITLE: [RegExp, Stage][] = [
  [
    /tourism|cross-border|jurisdiction|marketplace|doctor-in-the-loop|multi-tenant|onboarding/i,
    "later",
  ],
  [/health record|record storage|clinical reasoning|diagnostics engine/i, "now"],
];

/** The stage ROADMAP.md gives a goal: by `{#id}` in its source or title, else by title, else null. */
export function stageOverride(goal: { title: string; source?: string | null }): Stage | null {
  const id = /#([a-z][\w-]*)/i.exec(`${goal.source ?? ""} ${goal.title}`)?.[1]?.toLowerCase();
  if (id && id in STAGE_BY_ID) return STAGE_BY_ID[id]!;
  return STAGE_BY_TITLE.find(([re]) => re.test(goal.title))?.[1] ?? null;
}

export function shapeRoadmap(
  profile: DevelopmentProfile | null,
  stageLabel: Record<Stage, string>,
  /** A short lead of our own, for when the map's blurb is stale; else its first two sentences. */
  ownLead?: string,
): { profile: DevelopmentProfile | null; lead: string; rest: string } {
  if (!profile) return { profile, lead: "", rest: "" };
  const { lead, rest } = ownLead ? { lead: ownLead, rest: "" } : splitSentences(profile.what ?? "");
  return {
    lead,
    rest,
    profile: {
      ...profile,
      // The lead and its toggle are drawn by the page, above the records.
      what: null,
      roadmap: profile.roadmap.map((goal) => ({
        ...goal,
        status: stageLabel[stageOverride(goal) ?? stageOf(goal.status)],
        progress: null,
        milestones: [],
      })),
    },
  };
}
