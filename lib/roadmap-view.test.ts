import type { DevelopmentProfile } from "@bitbaum/bip-kit";
import { describe, expect, it } from "vitest";
import { shapeRoadmap, splitSentences, stageOf } from "./roadmap-view";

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
});
