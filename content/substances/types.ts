/**
 * Substance information pages: the shape of the data and the loader.
 *
 * One substance is one JSON file in this directory; the file name is its slug
 * and part of a permanent URL, as are the claim ids (`#<claim-id>`), so
 * neither is ever renamed. The loader finds the files itself: adding a
 * substance needs no code and no message change (docs/substances.md).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

/** Files in this directory that are not substances. */
export const RESERVED_FILES = ["call-144.json", "sources.json", "chrome.json"] as const;

const localized = z.object({ en: z.string().min(1), de: z.string().min(1) });
const webUrl = z.url({ protocol: /^https?$/ });

const sourceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  url: webUrl,
  year: z.union([z.string(), z.number().transform(String)]).nullish(),
});

/** A claim's pointer into the registry. `hideQuote` keeps a quote for audit only. */
const citationSchema = z.object({
  id: z.string().min(1),
  quote: z.string().min(1),
  hideQuote: z.boolean().optional(),
  hideReason: z.string().optional(),
});

// Unknown keys are dropped on parsing, so the internal `note` never reaches a page.
const claimSchema = z.object({
  id: z.string().regex(/^[\w.-]+$/),
  text: localized,
  sources: z.array(citationSchema).min(1),
});

const sectionSchema = z.object({
  id: z.enum([
    "overview",
    "effects",
    "duration",
    "risks",
    "notFor",
    "dose",
    "call144",
    "research",
  ]),
  title: localized,
  claims: z.array(claimSchema).optional(),
  /** A pointer: the shared emergency box stands in for this section. */
  sharedFile: z.literal("call-144.json").optional(),
});

export const substanceSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: localized,
  reviewStatus: z.enum(["draft", "reviewed"]),
  lastChecked: z.iso.date(),
  sections: z.array(sectionSchema).min(1),
  deeperResearch: z.object({ url: webUrl, label: z.string().min(1).optional() }).nullish(),
});

const emergencySchema = z.object({ title: localized, claims: z.array(claimSchema).min(1) });

export type Source = z.infer<typeof sourceSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Substance = z.infer<typeof substanceSchema>;
export type Emergency = z.infer<typeof emergencySchema>;
export type ContentLang = keyof z.infer<typeof localized>;

export type SubstanceLibrary = {
  substances: Substance[];
  emergency: Emergency;
  sources: Map<string, Source>;
};

/** Content is written in English and German; every other language reads English. */
export function contentLang(locale: string): ContentLang {
  return locale === "de" ? "de" : "en";
}

// Shipped with the build by next.config.ts (outputFileTracingIncludes).
const DIRECTORY = join(process.cwd(), "content", "substances");

/** Reads and checks everything. A broken file throws: better no page than a wrong one. */
export function loadSubstances(directory: string = DIRECTORY): SubstanceLibrary {
  const read = (file: string): unknown => JSON.parse(readFileSync(join(directory, file), "utf8"));

  const sources = new Map(
    z
      .array(sourceSchema)
      .parse(read("sources.json"))
      .map((s) => [s.id, s]),
  );
  const emergency = emergencySchema.parse(read("call-144.json"));
  const substances = readdirSync(directory)
    .filter((f) => f.endsWith(".json") && !(RESERVED_FILES as readonly string[]).includes(f))
    .map((file) => {
      const substance = substanceSchema.parse(read(file));
      if (`${substance.slug}.json` !== file) {
        throw new Error(`${file}: slug "${substance.slug}" must be the file name`);
      }
      const ids = new Set<string>();
      for (const claim of [
        ...emergency.claims,
        ...substance.sections.flatMap((s) => s.claims ?? []),
      ]) {
        if (ids.has(claim.id)) throw new Error(`${file}: claim id ${claim.id} appears twice`);
        ids.add(claim.id);
        for (const c of claim.sources) {
          if (!sources.has(c.id)) throw new Error(`${claim.id}: unknown source ${c.id}`);
        }
      }
      return substance;
    })
    .sort((a, b) => a.name.en.localeCompare(b.name.en, "en"));

  return { substances, emergency, sources };
}
