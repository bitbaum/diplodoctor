import type { DevelopmentProfile } from "@bitbaum/bip-kit";
import { describe, expect, it } from "vitest";
import {
  STAGE_BY_ID,
  parseRoadmapMd,
  shapeRoadmap,
  splitSentences,
  stageOf,
  stageOverride,
} from "./roadmap-view";
import { readFileSync } from "node:fs";

const LABELS = { now: "Now", next: "Next", later: "Later" };

describe("roadmap view", () => {
  it("keeps two sentences and moves the rest behind a toggle", () => {
    expect(splitSentences("One. Two! Three? Four.")).toEqual({
      lead: "One. Two!",
      rest: "Three? Four.",
    });
    expect(splitSentences("Only one sentence.")).toEqual({ lead: "Only one sentence.", rest: "" });
    expect(splitSentences("")).toEqual({ lead: "", rest: "" });
  });

  it("does not split inside a version or an abbreviation without a space", () => {
    expect(splitSentences("Built for v1.2 users. Two. Three.").lead).toBe(
      "Built for v1.2 users. Two.",
    );
  });

  it("maps every status to Now, Next or Later", () => {
    expect(stageOf("shipped")).toBe("now");
    expect(stageOf("done")).toBe("now");
    expect(stageOf("in progress")).toBe("now");
    expect(stageOf("planned")).toBe("next");
    expect(stageOf(null)).toBe("next");
    expect(stageOf("later")).toBe("later");
  });

  it("replaces percentages with one status per goal", () => {
    const profile: DevelopmentProfile = {
      slug: "x",
      name: "Example",
      what: "A. B. C.",
      roadmap: [
        { title: "One", status: "in progress", progress: 0, targetDate: null, milestones: ["a"] },
        { title: "Two", status: "later", progress: 0, targetDate: null, milestones: [] },
      ],
      changelog: [],
    };
    const out = shapeRoadmap(profile, LABELS);
    expect(out.lead).toBe("A. B.");
    expect(out.rest).toBe("C.");
    expect(out.profile?.roadmap.map((g) => [g.status, g.progress])).toEqual([
      ["Now", null],
      ["Later", null],
    ]);
    expect(shapeRoadmap(null, LABELS).profile).toBeNull();
  });

  it("shows each goal where ROADMAP.md puts it, not every one as Now", () => {
    const goal = (title: string, source?: string) => ({
      title,
      status: "active",
      progress: 0,
      targetDate: null,
      milestones: [],
      source,
    });
    const profile: DevelopmentProfile = {
      slug: "x",
      name: "Example",
      what: "Stale. Text.",
      roadmap: [
        goal("Find care", "ROADMAP.md#care"),
        goal("A care-home round", "ROADMAP.md#round"),
        goal("Established by title: Practices and clinics {#clinics}"),
        goal("Establish secure patient health record storage with Vita clinic portal integration"),
        goal("Implement the doctor-in-the-loop consultation marketplace"),
        goal("Deploy multi-tenant clinic onboarding and medical tourism workflows"),
        goal("Something unknown"),
      ],
      changelog: [],
    };
    const shaped = shapeRoadmap(profile, LABELS, "Live today.");
    expect(shaped.profile?.roadmap.map((g) => g.status)).toEqual([
      "Now",
      "Next",
      "Next",
      "Now",
      "Later",
      "Later",
      "Now",
    ]);
    expect(shaped.lead).toBe("Live today.");
    expect(shaped.rest).toBe("");
    expect(stageOverride({ title: "x", source: "ROADMAP.md#core" })).toBe("next");
  });

  const MD = `# Roadmap

Prose.

## Now

### Find care {#care}

- [x] Search
- [ ] More

## Next

### A care-home round {#round}

- [ ] Pick a resident

### Measurement import {#import}

- [ ] Import a CSV

### A doctor finder by insurance and cost {#finder}

- [ ] Filter by model

## Later

- [ ] Care abroad
- [ ] The EPD
`;
  const stale = (): DevelopmentProfile => ({
    slug: "x",
    name: "Example",
    what: "A. B.",
    roadmap: ["Vita portal", "Diplodoc engine", "compliance engine"].map((title) => ({
      title,
      status: "active",
      progress: 0,
      targetDate: null,
      milestones: [],
      source: null,
    })),
    changelog: [],
  });

  it("parses ROADMAP.md into goals with a stage, an id and milestones", () => {
    const goals = parseRoadmapMd(MD);
    expect(goals.map((g) => [g.id, g.stage])).toEqual([
      ["care", "now"],
      ["round", "next"],
      ["import", "next"],
      ["finder", "next"],
      [null, "later"],
      [null, "later"],
    ]);
    expect(goals[0]?.title).toBe("Find care");
    expect(goals[0]?.milestones).toEqual([
      { title: "Search", done: true },
      { title: "More", done: false },
    ]);
  });

  it("renders Now, Next and Later from ROADMAP.md when the map lacks its ids", () => {
    const out = shapeRoadmap(stale(), LABELS, "Lead.", MD);
    const stages = new Set(out.profile?.roadmap.map((g) => g.status));
    expect(stages).toEqual(new Set(["Now", "Next", "Later"]));
    expect(out.profile?.roadmap.filter((g) => g.status === "Next").map((g) => g.title)).toEqual([
      "A care-home round",
      "Measurement import",
      "A doctor finder by insurance and cost",
    ]);
  });

  it("keeps the map as the source when it carries ROADMAP.md ids", () => {
    const p = stale();
    p.roadmap.push({ ...p.roadmap[0]!, title: "Find care", source: "ROADMAP.md#care" });
    const out = shapeRoadmap(p, LABELS, "Lead.", MD);
    expect(out.profile?.roadmap).toHaveLength(4);
  });

  it("falls back to the map without the file", () => {
    expect(shapeRoadmap(stale(), LABELS, "Lead.", null).profile?.roadmap).toHaveLength(3);
  });

  it("the real ROADMAP.md has all three stages, with the finder and import under Next", () => {
    const goals = parseRoadmapMd(readFileSync("ROADMAP.md", "utf8"));
    for (const stage of ["now", "next", "later"])
      expect(
        goals.some((g) => g.stage === stage),
        stage,
      ).toBe(true);
    for (const id of ["round", "import", "finder"])
      expect(goals.find((g) => g.id === id)?.stage, id).toBe("next");
    expect(goals.find((g) => g.id === "mdr")?.stage).toBe("next");
    for (const g of goals.filter((x) => x.id))
      expect(stageOverride({ title: g.title, source: `ROADMAP.md#${g.id}` }), g.id!).toBe(g.stage);
  });

  it("STAGE_BY_ID names every goal id in ROADMAP.md, at the stage the file gives it", () => {
    const goals = parseRoadmapMd(readFileSync("ROADMAP.md", "utf8")).filter((g) => g.id);
    expect(goals.length).toBeGreaterThan(10);
    for (const g of goals) expect(STAGE_BY_ID[g.id!], g.id!).toBe(g.stage);
    for (const id of ["marketplace", "providers", "to-provider"])
      expect(STAGE_BY_ID[id], id).toBe("next");
    expect(STAGE_BY_ID.abroad).toBe("later");
  });

  it("ticks nothing in the marketplace, provider, hand-over and care-abroad stages that is not built", () => {
    const goals = parseRoadmapMd(readFileSync("ROADMAP.md", "utf8"));
    for (const id of ["providers", "to-provider", "abroad"])
      expect(
        goals.find((g) => g.id === id)?.milestones.every((m) => !m.done),
        id,
      ).toBe(true);
  });
});
