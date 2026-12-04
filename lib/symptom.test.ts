import { describe, expect, it } from "vitest";
import {
  buildSymptomMessages,
  checkSymptom,
  EMERGENCY_GUIDANCE,
  readingFromReply,
  SymptomRequestSchema,
} from "./symptom";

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
    expect(readingFromReply(reply({ urgency: "routine" }), SAID)?.urgency).toBe("soon");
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

describe("an emergency reading", () => {
  const emergency = reply({
    urgency: "emergency",
    answer: "Could be a fracture. An X-ray may be considered. Rest, ice and elevate it; see a GP.",
    nextStep: "See a GP this week.",
    followUps: ["Which hand?"],
  });

  it("carries only the emergency guidance, in code, whatever the model wrote", () => {
    const r = readingFromReply(emergency, SAID, "en")!;
    expect(r.urgency).toBe("emergency");
    expect(r.answer).toBe(EMERGENCY_GUIDANCE.en.answer);
    expect(r.nextStep).toBe(EMERGENCY_GUIDANCE.en.nextStep);
    expect(r.followUps).toEqual([]);
    expect(`${r.answer} ${r.nextStep}`).not.toMatch(/x-?ray|\bice\b|\brest\b|\bGP\b|self-care/i);
    expect(r.answer).toContain("144");
    expect(r.answer).toContain("112");
  });

  it("is in the person's language", () => {
    expect(readingFromReply(emergency, SAID, "de")!.answer).toBe(EMERGENCY_GUIDANCE.de.answer);
  });

  it("is also what a rule-raised emergency gets", () => {
    const r = readingFromReply(
      reply(),
      "my chest pain started an hour ago and I cannot breathe",
      "en",
    )!;
    expect(r.urgency).toBe("emergency");
    expect(r.answer).toBe(EMERGENCY_GUIDANCE.en.answer);
  });

  it("leaves a routine reading alone", () => {
    expect(readingFromReply(reply(), SAID, "en")!.answer).toMatch(/ligament/);
  });
});

describe("checkSymptom over the free chain", () => {
  const env = { GROQ_API_KEY: "a", OPENROUTER_API_KEY: "b" };
  const request = SymptomRequestSchema.parse({ said: SAID, locale: "en" });
  const served: string[] = [];
  /** A vendor whose answer depends on which model was asked. */
  const vendor = (answer: (n: number, model: string) => string | Promise<string>): typeof fetch =>
    (async (_url: string | URL | Request, init?: RequestInit) => {
      const model = JSON.parse(String(init?.body ?? "{}")).model as string;
      served.push(model);
      const content = await answer(served.length, model);
      return Response.json({ choices: [{ message: { role: "assistant", content } }] });
    }) as typeof fetch;

  it("tries the next link when the first answers with junk", async () => {
    served.length = 0;
    const out = await checkSymptom(request, {
      env,
      fetchImpl: vendor((n) => (n === 1 ? "I am sorry, here is no JSON" : reply())),
    });
    expect(out.ok).toBe(true);
    expect(served).toHaveLength(2);
    expect(new Set(served).size).toBe(2);
    if (out.ok) expect(out.servedBy).toContain(served[1]!);
  });

  it("is unreadable only after every link, and one retry, said junk", async () => {
    served.length = 0;
    const out = await checkSymptom(request, { env, fetchImpl: vendor(() => "not json") });
    expect(out).toEqual({ ok: false, error: "unreadable" });
    expect(served.length).toBeGreaterThan(2);
    expect(served.length).toBeLessThanOrEqual(16);
  });

  it("keeps its deadline when a link is slow", async () => {
    const started = Date.now();
    const out = await checkSymptom(request, {
      env,
      deadlineMs: 1_500,
      fetchImpl: ((_u: unknown, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        })) as typeof fetch,
    });
    expect(out).toEqual({ ok: false, error: "busy" });
    expect(Date.now() - started).toBeLessThan(4_000);
  });
});

describe("the lasting-problem floor", () => {
  const WALK = "My index finger has hurt for two months since it was squeezed; I can't grip.";
  const weak = {
    urgency: "routine",
    nextStep: "Mention it at your next appointment.",
    redFlags: [],
  };

  it("raises the walk prompt to soon with a GP-or-specialist step, whatever the model says", () => {
    for (const said of [
      WALK,
      SAID,
      "two months since it was squeezed, can't grip or unscrew caps, not hot, not improving",
    ]) {
      const r = readingFromReply(reply(weak), said);
      expect(r?.urgency).toBe("soon");
      expect(r?.nextStep).toMatch(/GP or a specialist/);
    }
  });

  it("does not need the model's fields: the words alone do it", () => {
    const r = readingFromReply(
      reply({ ...weak, duration: null, mechanism: null, functionLost: [] }),
      WALK,
    );
    expect(r?.urgency).toBe("soon");
  });

  it("localises the step", () => {
    const r = readingFromReply(
      reply(weak),
      "Mein Finger tut seit zwei Monaten weh, ich kann nicht greifen",
      "de",
    );
    expect(r?.urgency).toBe("soon");
    expect(r?.nextStep).toMatch(/Hausärztin/);
  });

  it("gives a model step that names a doctor but not when the timing, once", () => {
    const soon = { urgency: "soon", redFlags: [] };
    const r = readingFromReply(
      reply({ ...soon, nextStep: "Schedule an appointment with a GP or hand specialist" }),
      WALK,
    );
    expect(r?.urgency).toBe("soon");
    expect(r?.nextStep).toBe(
      "Schedule an appointment with a GP or hand specialist in the next few days.",
    );
    const again = readingFromReply(
      reply({ ...soon, nextStep: "See a GP in the next few days." }),
      WALK,
    );
    expect(again?.nextStep).toBe("See a GP in the next few days.");
    expect(again?.nextStep.match(/next few days/g)).toHaveLength(1);
    const de = readingFromReply(
      reply({ ...soon, nextStep: "Gehen Sie zum Hausarzt." }),
      "Mein Finger tut seit zwei Monaten weh, ich kann nicht greifen",
      "de",
    );
    expect(de?.nextStep).toBe("Gehen Sie zum Hausarzt in den nächsten Tagen.");
  });

  it("always carries the timing when the floor raises, in every language", () => {
    const r = readingFromReply(reply({ ...weak }), WALK);
    expect(r?.nextStep).toMatch(/next few days/);
  });

  it("leaves an emergency an emergency, with the emergency step", () => {
    const r = readingFromReply(reply({ urgency: "emergency" }), WALK);
    expect(r?.urgency).toBe("emergency");
    expect(r?.nextStep).toBe(EMERGENCY_GUIDANCE.en.nextStep);
  });

  it("lets a short, improving bruise stay routine", () => {
    const r = readingFromReply(
      reply({ ...weak, duration: "3 days", mechanism: "bumped", functionLost: [] }),
      "I bumped my arm three days ago, there is a small bruise and it is getting better",
    );
    expect(r?.urgency).toBe("routine");
  });

  it("lets a three-week problem with no lost function and no injury stay routine", () => {
    const r = readingFromReply(
      reply({ ...weak, duration: "3 weeks", mechanism: null, functionLost: [] }),
      "My knee has ached for three weeks, mostly in the evening",
    );
    expect(r?.urgency).toBe("routine");
  });

  it("uses the onset date against today", () => {
    const r = readingFromReply(
      reply({ ...weak, onset: "2026-09-01", duration: null, functionLost: ["walk"] }),
      "it hurts",
      "en",
      "2026-12-04",
    );
    expect(r?.urgency).toBe("soon");
  });
});
