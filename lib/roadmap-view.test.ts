import type { DevelopmentProfile } from "@bitbaum/bip-kit";
import { describe, expect, it } from "vitest";
import { shapeRoadmap, splitSentences, stageOf, stageOverride } from "./roadmap-view";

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
});
