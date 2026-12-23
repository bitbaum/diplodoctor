/**
 * Neutral information pages for substances, devices and methods.
 *
 * One item is one JSON file in this directory; the file name is its slug and
 * part of a permanent URL, as are the claim ids (`#<claim-id>`), so neither
 * is ever renamed. Adding an item needs one data file (docs/substances.md).
 *
 * Legal status never decides what gets a page. Conventional and alternative
 * claims get the same evidence grade. No dosing, no sourcing.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

export const RESERVED_FILES = ["call-144.json", "sources.json", "chrome.json"] as const;

const localized = z.object({ en: z.string().min(1), de: z.string().min(1) });
const webUrl = z.url({ protocol: /^https?$/ });

export const EVIDENCE_GRADES = [
  "systematic-review",
  "rct",
  "observational",
  "case-report",
  "expert-opinion",
  "traditional-use",
] as const;
export type EvidenceGrade = (typeof EVIDENCE_GRADES)[number];

export const ITEM_KINDS = ["substance", "device", "method"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

const sourceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  url: webUrl,
  year: z.union([z.string(), z.number().transform(String)]).nullish(),
  kind: z.string().optional(),
  lang: z.string().optional(),
  opened: z.string().optional(),
});

const citationSchema = z.object({
  id: z.string().min(1),
  quote: z.string().min(1),
  hideQuote: z.boolean().optional(),
  hideReason: z.string().optional(),
});

const claimSchema = z.object({
  id: z.string().regex(/^[\w.-]+$/),
  text: localized,
  sources: z.array(citationSchema).min(1),
  evidence: z.enum(EVIDENCE_GRADES).optional(),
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
    "history",
    "treats",
  ]),
  title: localized,
  claims: z.array(claimSchema).optional(),
  sharedFile: z.literal("call-144.json").optional(),
});

const sourcedLine = z.object({
  text: localized,
  sources: z.array(citationSchema).min(1),
  evidence: z.enum(EVIDENCE_GRADES).optional(),
});

export const substanceSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  kind: z.enum(ITEM_KINDS).default("substance"),
  name: localized,
  reviewStatus: z.enum(["draft", "reviewed"]),
  lastChecked: z.iso.date(),
  smiles: z.string().min(1).optional(),
  summary: sourcedLine.optional(),
  dependence: z
    .object({
      level: z.enum(["high", "low", "unknown"]),
      text: localized,
      sources: z.array(citationSchema).min(1),
      evidence: z.enum(EVIDENCE_GRADES).optional(),
    })
    .optional(),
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

export function contentLang(locale: string): ContentLang {
  return locale === "de" ? "de" : "en";
}

const DIRECTORY = join(process.cwd(), "content", "substances");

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

/** Highest grade among a claim's sources, used when the file does not name one. */
export function gradeFromKinds(kinds: (string | undefined)[]): EvidenceGrade {
  const text = kinds.filter(Boolean).join(" ").toLowerCase();
  if (/systematic|meta-analysis/.test(text)) return "systematic-review";
  if (/randomi[sz]ed|\brct\b/.test(text)) return "rct";
  if (/case report|case study/.test(text)) return "case-report";
  if (/observational|survey|self-report|interview/.test(text)) return "observational";
  if (/traditional/.test(text)) return "traditional-use";
  if (/primary study|trial/.test(text)) return "observational";
  return "expert-opinion";
}
