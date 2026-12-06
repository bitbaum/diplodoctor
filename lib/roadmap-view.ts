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
  mdr: "next",
  look: "now",
  core: "next",
  round: "next",
  import: "next",
  finder: "next",
  clinics: "next",
  marketplace: "next",
  providers: "next",
  "to-provider": "next",
  abroad: "later",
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

type Goal = DevelopmentProfile["roadmap"][number];
export type RoadmapMdGoal = {
  id: string | null;
  title: string;
  stage: Stage;
  milestones: { title: string; done: boolean }[];
};

const SECTION_STAGE: Record<string, Stage> = { now: "now", next: "next", later: "later" };

/**
 * ROADMAP.md as goals: `## Now|Next|Later` give the stage, each `### Title {#id}`
 * is a goal with its checkbox lines as milestones. Checkbox lines directly under
 * a section (as in Later) are one goal each. Prose is ignored.
 */
export function parseRoadmapMd(text: string): RoadmapMdGoal[] {
  const goals: RoadmapMdGoal[] = [];
  let stage: Stage | null = null;
  let current: RoadmapMdGoal | null = null;
  for (const line of text.split(/\r?\n/)) {
    const h2 = /^##\s+(.+?)\s*$/.exec(line);
    if (h2) {
      stage = SECTION_STAGE[h2[1]!.toLowerCase()] ?? null;
      current = null;
      continue;
    }
    if (!stage) continue;
    const h3 = /^###\s+(.+?)\s*$/.exec(line);
    if (h3) {
      const id = /\{#([a-z][\w-]*)\}\s*$/i.exec(h3[1]!)?.[1]?.toLowerCase() ?? null;
      current = {
        id,
        title: h3[1]!.replace(/\s*\{#[^}]*\}\s*$/, "").trim(),
        stage,
        milestones: [],
      };
      goals.push(current);
      continue;
    }
    const box = /^- \[( |x)\]\s+(.+?)\s*$/i.exec(line);
    if (!box) continue;
    const title = box[2]!.replace(/\s*\{#[^}]*\}\s*$/, "").trim();
    const done = box[1]!.toLowerCase() === "x";
    if (current) current.milestones.push({ title, done });
    else goals.push({ id: null, title, stage, milestones: [{ title, done }] });
  }
  return goals;
}

/** Whether the map carries goals by ROADMAP.md's own ids (as it does once it ingests the file). */
export function mapHasRoadmapIds(profile: DevelopmentProfile): boolean {
  return profile.roadmap.some((g) => {
    const id = /#([a-z][\w-]*)/i.exec(`${g.source ?? ""} ${g.title}`)?.[1]?.toLowerCase();
    return Boolean(id && id in STAGE_BY_ID);
  });
}

export function shapeRoadmap(
  profile: DevelopmentProfile | null,
  stageLabel: Record<Stage, string>,
  /** A short lead of our own, for when the map's blurb is stale; else its first two sentences. */
  ownLead?: string,
  /**
   * ROADMAP.md's text. Used for the goals only when the map does not carry its
   * ids yet (it has listed five stale goals, so "Next" never showed); the map
   * stays the source once it does.
   */
  roadmapMd?: string | null,
): { profile: DevelopmentProfile | null; lead: string; rest: string } {
  if (!profile) return { profile, lead: "", rest: "" };
  const { lead, rest } = ownLead ? { lead: ownLead, rest: "" } : splitSentences(profile.what ?? "");
  const own = roadmapMd && !mapHasRoadmapIds(profile) ? parseRoadmapMd(roadmapMd) : [];
  if (own.length > 0) {
    const roadmap: Goal[] = own.map((g) => ({
      title: g.title,
      status: stageLabel[g.stage],
      progress: null,
      targetDate: null,
      milestones: [],
      source: g.id ? `ROADMAP.md#${g.id}` : null,
    }));
    return { lead, rest, profile: { ...profile, what: null, roadmap } };
  }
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
