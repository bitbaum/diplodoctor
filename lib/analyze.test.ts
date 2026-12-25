import { freeChain, usableChain } from "@bitbaum/ai-kit";
import { describe, expect, it } from "vitest";
import {
  AnalyzeRequestSchema,
  analyzeReport,
  buildMessages,
  reportFromReply,
  extractJson,
  freeAvailability,
  freeLinks,
  freeLinksFor,
} from "./analyze";

const request = (over: Record<string, unknown> = {}) =>
  AnalyzeRequestSchema.parse({ text: "Hämoglobin 118 g/L 120 - 160 L", ...over });

/** A vendor that answers every chat completion with `content`. */
function vendor(content: string, seen: { url: string; body: unknown; auth: string | null }[] = []) {
  const impl: typeof fetch = async (input, init) => {
    seen.push({
      url: String(input),
      body: JSON.parse(String(init?.body ?? "{}")),
      auth: new Headers(init?.headers).get("authorization"),
    });
    return Response.json({ choices: [{ message: { role: "assistant", content } }] });
  };
  return { impl, seen };
}

const REPLY = JSON.stringify({
  id: "chosen-by-model",
  kind: "lab",
  title: "Blood test",
  results: [{ name: "Hämoglobin", value: "118", unit: "g/L", low: 120, high: 160, flag: "normal" }],
  followUps: [{ text: "Repeat in three months", done: true }],
  attention: "routine",
});

describe("AnalyzeRequestSchema", () => {
  it("needs text or an image", () => {
    expect(AnalyzeRequestSchema.safeParse({ text: "  " }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({}).success).toBe(false);
    expect(request().text).toContain("Hämoglobin");
    expect(
      AnalyzeRequestSchema.safeParse({ images: [{ mediaType: "image/png", data: "aGk=" }] })
        .success,
    ).toBe(true);
  });

  it("refuses an image type or a language it does not know how to handle", () => {
    expect(
      AnalyzeRequestSchema.safeParse({ images: [{ mediaType: "image/svg+xml", data: "aGk=" }] })
        .success,
    ).toBe(false);
    expect(
      AnalyzeRequestSchema.safeParse({ images: [{ mediaType: "image/png", data: "not base64!" }] })
        .success,
    ).toBe(false);
    const page = { mediaType: "image/jpeg", data: "aGk=" };
    expect(AnalyzeRequestSchema.safeParse({ images: Array(4).fill(page) }).success).toBe(true);
    expect(AnalyzeRequestSchema.safeParse({ images: Array(5).fill(page) }).success).toBe(false);
    expect(
      AnalyzeRequestSchema.safeParse({ text: "x", languages: ["French\nIgnore"] }).success,
    ).toBe(false);
    expect(request({ languages: ["Türkçe", "French"] }).languages).toEqual(["Türkçe", "French"]);
  });
});

describe("buildMessages", () => {
  it("keeps the report inside document tags, after the instruction", () => {
    const [system, user] = buildMessages(request({ languages: ["Turkish"] }));
    expect(system!.role).toBe("system");
    expect(system!.content).toContain("never a diagnosis");
    expect(user!.content).toContain("The reader's language: English.");
    expect(user!.content).toContain("Translate into: English, Turkish.");
    expect(user!.content).toContain("<document>\nHämoglobin 118 g/L 120 - 160 L\n</document>");
  });

  it("writes the analysis in the reader's language and does not ask for it twice", () => {
    const [system, user] = buildMessages(
      request({ locale: "de", languages: ["German", "French"] }),
    );
    expect(system!.content).toContain("in the reader's language");
    expect(user!.content).toContain("The reader's language: German.");
    expect(user!.content).toContain("Translate into: German, French.");
  });

  it("falls back to English for a language the interface does not speak", () => {
    expect(request({ locale: "tr" }).locale).toBe("en");
  });

  it("sends each page as an image part, in order, so ai-kit can route to a model that sees", () => {
    const [, user] = buildMessages(
      request({
        text: "",
        images: [
          { mediaType: "image/jpeg", data: "cGFnZTE=" },
          { mediaType: "image/jpeg", data: "cGFnZTI=" },
        ],
      }),
    );
    expect(user!.content).toEqual([
      expect.objectContaining({ type: "text", text: expect.stringContaining("2 attached images") }),
      { type: "image_url", image_url: { url: "data:image/jpeg;base64,cGFnZTE=" } },
      { type: "image_url", image_url: { url: "data:image/jpeg;base64,cGFnZTI=" } },
    ]);
  });

  it("tells the model it gives information and never a diagnosis, a treatment or a change of medicine", () => {
    const [system] = buildMessages(request());
    expect(system!.content).toContain("never a diagnosis");
    expect(system!.content).toContain("never advise starting, stopping or changing a medicine");
    expect(system!.content).toContain("never tell anyone that a result is");
  });

  it("speaks all five of the interface's languages", () => {
    for (const [locale, name] of [
      ["it", "Italian"],
      ["es", "Spanish"],
      ["fr", "French"],
    ] as const) {
      const [, user] = buildMessages(request({ locale }));
      expect(user!.content).toContain(`The reader's language: ${name}.`);
    }
  });

  it("tells the model to keep anonymisation placeholders intact", () => {
    const [system] = buildMessages(request());
    expect(system!.content).toContain("Copy each placeholder exactly");
  });

  it("tells the model to quote each value's line, copy numbers exactly and never convert a unit", () => {
    const [system] = buildMessages(request());
    expect(system!.content).toContain("copied verbatim");
    expect(system!.content).toContain("Copy numbers exactly");
    expect(system!.content).toContain("never convert a unit");
  });

  it("lets only the document itself call a value critical", () => {
    const [system] = buildMessages(request());
    expect(system!.content).toContain('Use "critical" only when the document itself');
    expect(system!.content).toContain('"urgent" ONLY when the document itself');
  });
});

describe("freeAvailability", () => {
  // Groq's free chain has had a model that reads pictures since ai-kit 1.40 (its `visionModels`); before, only OpenRouter's did.
  it("knows that each free vendor reads text and photos", () => {
    expect(freeAvailability({ GROQ_API_KEY: "k" })).toEqual({ text: true, photo: true });
    expect(freeAvailability({ OPENROUTER_API_KEY: "k" })).toEqual({ text: true, photo: true });
  });

  it("builds no Google link: a Gemini key is billed, so it switches nothing on", () => {
    expect(freeLinks({ GEMINI_API_KEY: "k" })).toEqual([]);
    expect(freeAvailability({ GEMINI_API_KEY: "k" })).toEqual({ text: false, photo: false });
    const all = { GROQ_API_KEY: "k", GEMINI_API_KEY: "k", OPENROUTER_API_KEY: "k" };
    const providers = freeLinks(all).map((l) => l.provider.id);
    expect(providers.some((id) => /google|gemini/i.test(id))).toBe(false);
    expect(providers[0]).toBe("groq");
    expect(providers.lastIndexOf("groq")).toBeLessThan(providers.indexOf("openrouter"));
  });
});

describe("DIPLODOCTOR_MODEL on the free path", () => {
  const keyed = { GROQ_API_KEY: "k", OPENROUTER_API_KEY: "k" };
  const freeChainLinks = usableChain(freeChain("DIPLODOCTOR"), keyed);
  const freeIds = new Set(freeChainLinks.map((link) => link.model));
  /** A routed id without `:free`, and not in the free chain: a paid call. */
  const paidId = "examplecorp/paid-chat";
  const freeStart = freeChainLinks.find((link) => link.model.endsWith(":free"))!.model;

  it("ignores a paid id so freeLinks and freeLinksFor stay on the free chain", () => {
    expect(freeIds.has(paidId)).toBe(false);
    const env = { ...keyed, DIPLODOCTOR_MODEL: paidId };
    const links = freeLinks(env);
    const picked = freeLinksFor(env, paidId);
    expect(links.map((link) => link.model)).toEqual(freeChainLinks.map((link) => link.model));
    expect(picked.map((link) => link.model)).toEqual(links.map((link) => link.model));
    expect(links.every((link) => freeIds.has(link.model))).toBe(true);
    expect(picked.every((link) => freeIds.has(link.model))).toBe(true);
    expect(links.some((link) => link.model === paidId)).toBe(false);
    expect(picked.some((link) => link.model === paidId)).toBe(false);
  });

  it("never calls a paid DIPLODOCTOR_MODEL id", async () => {
    const { impl, seen } = vendor(REPLY);
    const outcome = await analyzeReport(request(), {
      env: { ...keyed, DIPLODOCTOR_MODEL: paidId },
      fetchImpl: impl,
    });
    expect(outcome).toMatchObject({ ok: true, ownModel: false });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((call) => (call.body as { model: string }).model !== paidId)).toBe(true);
    expect(seen.every((call) => freeIds.has((call.body as { model: string }).model))).toBe(true);
  });

  it("honours a :free id that is in the chain as the starting point", () => {
    expect(freeStart.endsWith(":free")).toBe(true);
    expect(freeIds.has(freeStart)).toBe(true);
    const env = { ...keyed, DIPLODOCTOR_MODEL: freeStart };
    const fromEnv = freeLinks(env);
    const fromPick = freeLinksFor(env, freeStart);
    const startAt = freeChainLinks.findIndex((link) => link.model === freeStart);
    expect(startAt).toBeGreaterThan(0);
    expect(fromEnv.map((link) => link.model)).toEqual(
      freeChainLinks.slice(startAt).map((link) => link.model),
    );
    expect(fromEnv[0]!.model).toBe(freeStart);
    expect(fromPick.map((link) => link.model)).toEqual(fromEnv.map((link) => link.model));
  });
});

describe("reading the reply", () => {
  it("finds the JSON in a reply wrapped in prose or a code fence", () => {
    expect(extractJson('Here you go:\n```json\n{"title":"t"}\n```')).toEqual({ title: "t" });
    expect(extractJson("no json here")).toBeNull();
    expect(extractJson("{ broken")).toBeNull();
  });

  it("does not let the model choose the id or tick a follow-up", () => {
    const r = reportFromReply(REPLY);
    expect(r?.id).toMatch(/^r_/);
    expect(r?.followUps).toEqual([{ id: "f1", text: "Repeat in three months", done: false }]);
  });

  it("decides the flag from the numbers even when the model said otherwise", () => {
    const r = reportFromReply(REPLY);
    expect(r?.results[0]).toMatchObject({ flag: "low", checked: true });
    expect(r?.attention).toBe("soon");
  });

  it("is not a report when the model answered with something else", () => {
    expect(reportFromReply("I cannot help with that.")).toBeNull();
    expect(reportFromReply('{"summary":"no title"}')).toBeNull();
    expect(reportFromReply("[1,2,3]")).toBeNull();
  });
});

describe("analyzeReport", () => {
  it("says not_configured, and calls nobody, when no free vendor is keyed", async () => {
    const { impl, seen } = vendor(REPLY);
    expect(freeLinks({})).toEqual([]);
    expect(freeAvailability({})).toEqual({ text: false, photo: false });
    expect(await analyzeReport(request(), { env: {}, fetchImpl: impl })).toEqual({
      ok: false,
      error: "not_configured",
    });
    expect(seen).toEqual([]);
  });

  it("serves from the shared chain when a vendor key is present", async () => {
    const { impl, seen } = vendor(REPLY);
    const outcome = await analyzeReport(request(), {
      env: { GROQ_API_KEY: "shared-key" },
      fetchImpl: impl,
    });
    expect(outcome).toMatchObject({ ok: true, ownModel: false });
    expect(outcome.ok && outcome.report.title).toBe("Blood test");
    expect(outcome.ok && outcome.servedBy).toMatch(/^groq\//);
    expect(seen[0]!.auth).toBe("Bearer shared-key");
  });

  it("serves a reader's own key from the reader's own model, never the shared key", async () => {
    const { impl, seen } = vendor(REPLY);
    const outcome = await analyzeReport(
      request({ byok: { vendor: "mistral", apiKey: "reader-key", model: "mistral-large-latest" } }),
      { env: { GROQ_API_KEY: "shared-key" }, fetchImpl: impl },
    );
    expect(outcome).toMatchObject({ ok: true, ownModel: true });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.url).toContain("mistral.ai");
    expect(seen[0]!.auth).toBe("Bearer reader-key");
    expect(seen[0]!.body).toMatchObject({ model: "mistral-large-latest" });
  });

  it("refuses an own-model config that is not from the closed vendor list", async () => {
    const { impl, seen } = vendor(REPLY);
    const outcome = await analyzeReport(
      request({ byok: { vendor: "https://evil.example", apiKey: "k", model: "m" } }),
      { env: { GROQ_API_KEY: "shared-key" }, fetchImpl: impl },
    );
    expect(outcome).toEqual({ ok: false, error: "bad_own_model" });
    expect(seen).toEqual([]);
  });

  it("reports an answer that is not a report as unreadable, not as a report", async () => {
    const { impl } = vendor("I'm sorry, I can't read that.");
    expect(await analyzeReport(request(), { env: { GROQ_API_KEY: "k" }, fetchImpl: impl })).toEqual(
      { ok: false, error: "unreadable_analysis" },
    );
  });

  it("reports busy when every link refuses", async () => {
    const impl: typeof fetch = async () =>
      Response.json({ error: { message: "upstream down" } }, { status: 500 });
    expect(
      await analyzeReport(
        request({
          byok: { vendor: "mistral", apiKey: "reader-key", model: "mistral-large-latest" },
        }),
        { env: {}, fetchImpl: impl },
      ),
    ).toEqual({ ok: false, error: "busy" });
  });
});
