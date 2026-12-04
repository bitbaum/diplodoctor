import { describe, expect, it } from "vitest";
import { buildSymptomMessages, readingFromReply, SymptomRequestSchema } from "./symptom";

const SAID =
  "my index finger has hurt for almost two months since it was squeezed, I can't grip or unscrew bottle caps, it isn't hot or inflamed, it isn't getting better";

const reply = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    bodyPart: "index finger",
    side: null,
    onset: null,
    duration: "2 months",
    mechanism: "squeezed",
    functionLost: ["grip", "unscrew bottle caps"],
    redFlags: [{ key: "fever_swelling", present: false }],
    urgency: "soon",
    answer:
      "Such details can go with a ligament injury or a small fracture. A GP or hand specialist can look.",
    nextStep: "See a GP this week.",
    followUps: [],
    ...over,
  });

describe("a symptom reading", () => {
  it("parses the model's JSON, even wrapped in prose, and drops nulls", () => {
    const r = readingFromReply(`Here you go:\n${reply()}\nDone.`, SAID);
    expect(r).toMatchObject({
      bodyPart: "index finger",
      duration: "2 months",
      mechanism: "squeezed",
      functionLost: ["grip", "unscrew bottle caps"],
      urgency: "soon",
      followUps: [],
    });
    expect(r?.side).toBeUndefined();
    expect(r?.onset).toBeUndefined();
  });

  it("refuses a reply that is not one", () => {
    expect(readingFromReply("I cannot help with that.", SAID)).toBeNull();
    expect(readingFromReply(reply({ urgency: "panic" }), SAID)).toBeNull();
    expect(readingFromReply(reply({ answer: "" }), SAID)).toBeNull();
  });

  it("keeps at most two follow-up questions", () => {
    expect(readingFromReply(reply({ followUps: ["Which hand?"] }), SAID)?.followUps).toEqual([
      "Which hand?",
    ]);
    expect(readingFromReply(reply({ followUps: ["a", "b", "c"] }), SAID)?.followUps).toEqual([
      "a",
      "b",
    ]);
  });

  it("raises the model's urgency from what the person said, and never lowers it", () => {
    expect(readingFromReply(reply({ urgency: "routine" }), SAID)?.urgency).toBe("routine");
    const numb = `${SAID}, and the tip is numb and cold`;
    const raised = readingFromReply(reply({ urgency: "routine", redFlags: [] }), numb);
    expect(raised?.urgency).toBe("emergency");
    expect(raised?.redFlags.find((f) => f.key === "numbness")?.present).toBe(true);
    expect(readingFromReply(reply({ urgency: "emergency" }), SAID)?.urgency).toBe("emergency");
  });

  it("keeps the denial: not hot or inflamed is absent", () => {
    const r = readingFromReply(reply({ redFlags: [] }), SAID);
    expect(r?.redFlags.find((f) => f.key === "fever_swelling")?.present).toBe(false);
    expect(r?.redFlags.filter((f) => f.present === true)).toEqual([]);
  });

  it("reads the answers to follow-up questions too", () => {
    const r = readingFromReply(
      reply({ urgency: "routine", redFlags: [] }),
      `${SAID}\nyes, it went blue`,
    );
    expect(r?.urgency).toBe("soon");
  });
});

describe("the symptom request", () => {
  it("takes words and up to three answers, and falls back to English", () => {
    const ok = SymptomRequestSchema.parse({ said: "my finger hurts", locale: "xx" });
    expect(ok).toMatchObject({ said: "my finger hurts", answers: [], locale: "en" });
    expect(SymptomRequestSchema.safeParse({ said: "" }).success).toBe(false);
    expect(SymptomRequestSchema.safeParse({ said: "x".repeat(2001) }).success).toBe(false);
  });

  it("keeps the rules of Ask in the prompt and asks for one JSON object", () => {
    const [system, user] = buildSymptomMessages(
      SymptomRequestSchema.parse({
        said: "my finger hurts",
        answers: [{ question: "Since when?", answer: "two months" }],
        today: "2026-12-04",
        locale: "de",
      }),
    );
    const text = system!.content as string;
    expect(text).toContain("never name a medicine");
    expect(text).toContain("ONE JSON object");
    expect(text).toContain("Today is 2026-12-04");
    expect(text).toContain("in German");
    expect(user!.content).toContain("Q: Since when?\nA: two months");
  });
});
