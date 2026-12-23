import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type Claim, loadSubstances, RESERVED_FILES } from "../content/substances/types";
import de from "../messages/de.json";
import en from "../messages/en.json";
import es from "../messages/es.json";
import fr from "../messages/fr.json";
import itMessages from "../messages/it.json";

const DIR = "content/substances";
const { substances, emergency } = loadSubstances();
// The reviewed wording the messages were taken from, per language.
const chrome: Record<"en" | "de", unknown> = JSON.parse(
  readFileSync(join(DIR, "chrome.json"), "utf8"),
);

const DOSE =
  /\b\d+([.,]\d+)?\s?-?\s?(mg|µg|μg|mcg|ug|ml|kg|g|milligrams?|micrograms?|grams?|milligramm|mikrogramm|gramm)\b/i;
const FORBIDDEN =
  /(police|polizei|\bcato\b|slogan|\bbuy\b|kaufen|\border\b|bestell|darknet|dark web|\btor\b|ohne rezept|without a prescription)/i;

const claims: Claim[] = [
  ...emergency.claims,
  ...substances.flatMap((s) => s.sections.flatMap((section) => section.claims ?? [])),
];

const strings = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : value && typeof value === "object"
      ? Object.values(value).flatMap(strings)
      : [];

/** Everything a page can show: claim text, shown quotes, headings and labels. */
const shown: [string, string][] = [
  ...claims.flatMap((c): [string, string][] => [
    [`${c.id} en`, c.text.en],
    [`${c.id} de`, c.text.de],
    ...c.sources
      .filter((s) => !s.hideQuote)
      .map((s): [string, string] => [`${c.id} quote ${s.id}`, s.quote]),
  ]),
  ...strings([
    emergency.title,
    substances.map((s) => [s.name, s.sections.map((x) => x.title), s.deeperResearch?.label]),
    [en, de, fr, itMessages, es].map((m) => m.Substances),
    [chrome.en, chrome.de],
  ]).map((text): [string, string] => [text, text]),
];

describe("substance content", () => {
  it("finds every data file that is not a shared one", () => {
    const files = readdirSync(DIR).filter(
      (f) => f.endsWith(".json") && !(RESERVED_FILES as readonly string[]).includes(f),
    );
    expect(substances.map((s) => `${s.slug}.json`).toSorted()).toEqual(files.toSorted());
    expect(substances.length).toBeGreaterThan(0);
  });

  it("never uses one claim id in two places, so a citation means one statement", () => {
    const ids = claims.map((c) => c.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("has no dose-like figure in anything shown", () => {
    expect(shown.filter(([, text]) => DOSE.test(text)).map(([where]) => where)).toEqual([]);
  });

  it("has no forbidden word in anything shown", () => {
    expect(shown.filter(([, text]) => FORBIDDEN.test(text)).map(([where]) => where)).toEqual([]);
  });

  it("is Swiss German: ss, never ß", () => {
    const german = [
      ...claims.map((c) => c.text.de),
      ...substances.flatMap((s) => [s.name.de, ...s.sections.map((x) => x.title.de)]),
      emergency.title.de,
      ...strings([de.Substances, chrome.de]),
    ];
    expect(german.filter((text) => text.includes("ß"))).toEqual([]);
  });

  it("gives a reason for every hidden quote", () => {
    const unexplained = claims.flatMap((c) =>
      c.sources.filter((s) => s.hideQuote && !s.hideReason).map((s) => `${c.id} ${s.id}`),
    );
    expect(unexplained).toEqual([]);
  });

  it("gives every item a kind, and every claim an evidence grade", () => {
    expect(
      substances.every((s) => s.kind === "substance" || s.kind === "device" || s.kind === "method"),
    ).toBe(true);
    expect(claims.filter((c) => !c.evidence).map((c) => c.id)).toEqual([]);
  });

  it("does not point at pages that have no stable address yet", () => {
    for (const file of readdirSync(DIR)) {
      expect(readFileSync(join(DIR, file), "utf8"), file).not.toContain("nerd.orangecat.ch");
    }
  });
});

describe("the substance pages are linked from nowhere", () => {
  const own = [
    "app/[locale]/substances",
    "components/substances",
    "components/site/AppTabBar.tsx",
    "lib/routes.ts",
    "lib/substance-pages.ts",
  ];
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`;
      if (own.includes(path) || /\.test\.ts$/.test(path)) return [];
      if (entry.isDirectory()) return walk(path);
      return /\.tsx?$/.test(path) ? [path] : [];
    });

  it("no nav, footer, sitemap, home, care page or menu mentions them", () => {
    const files = [...walk("app"), ...walk("components"), ...walk("lib")];
    expect(files).toContain("components/site/Masthead.tsx");
    expect(files).toContain("components/site/SiteFooter.tsx");
    expect(files.filter((f) => /substance/i.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
