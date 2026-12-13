import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTranslator } from "next-intl";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type Claim,
  loadSubstances,
  type SubstanceLibrary,
} from "../../../content/substances/types";
import { locales } from "../../../i18n/routing";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import fr from "../../../messages/fr.json";
import itMessages from "../../../messages/it.json";
import SubstancePage, { generateMetadata, generateStaticParams } from "./[slug]/page";
import IndexPage, { generateMetadata as indexMetadata } from "./page";

const state = vi.hoisted(() => ({
  locale: "en",
  library: undefined as SubstanceLibrary | undefined,
}));
const messages: Record<string, typeof en> = { en, de, fr, it: itMessages, es };

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => ({
  setRequestLocale: (locale: string) => {
    state.locale = locale;
  },
  getTranslations: async () =>
    createTranslator({
      locale: state.locale,
      messages: messages[state.locale]!,
      namespace: "Substances",
    }),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...rest }, children),
}));
// The real loader, unless a test supplies a made-up library.
vi.mock("@/content/substances/types", async (original) => {
  const real = await original<typeof import("../../../content/substances/types")>();
  return { ...real, loadSubstances: () => state.library ?? real.loadSubstances() };
});

const real = loadSubstances();
const slugs = real.substances.map((s) => s.slug);
const at = (locale: string, slug: string) => ({ params: Promise.resolve({ locale, slug }) });
const html = async (locale: string, slug?: string) => {
  state.locale = locale;
  return renderToStaticMarkup(
    slug ? await SubstancePage(at(locale, slug)) : await IndexPage(at(locale, "")),
  );
};
const ids = (markup: string) => [...markup.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
const claimsOf = (slug: string): Claim[] => [
  ...real.emergency.claims,
  ...real.substances.find((s) => s.slug === slug)!.sections.flatMap((x) => x.claims ?? []),
];

afterEach(() => {
  vi.unstubAllEnvs();
  state.library = undefined;
});

describe("with SUBSTANCE_PAGES off", () => {
  it.each(["", "off", "true", "ON"])("answers not found for %j", async (value) => {
    vi.stubEnv("SUBSTANCE_PAGES", value);
    await expect(IndexPage(at("en", ""))).rejects.toThrow("NOT_FOUND");
    for (const slug of slugs) {
      await expect(SubstancePage(at("en", slug))).rejects.toThrow("NOT_FOUND");
      expect((await generateMetadata(at("en", slug))).title).toBeUndefined();
    }
  });
});

describe("with SUBSTANCE_PAGES on", () => {
  const on = () => vi.stubEnv("SUBSTANCE_PAGES", "on");

  it("is never indexed", async () => {
    on();
    const robots = { index: false, follow: false };
    expect((await indexMetadata(at("en", ""))).robots).toEqual(robots);
    expect((await generateMetadata(at("en", slugs[0]!))).robots).toEqual(robots);
  });

  it("builds a page per data file and none for an unknown slug", async () => {
    on();
    expect(generateStaticParams()).toEqual(slugs.map((slug) => ({ slug })));
    await expect(SubstancePage(at("en", "no-such-page"))).rejects.toThrow("NOT_FOUND");
  });

  it("lists every substance with the 144 box and the next step", async () => {
    on();
    const page = await html("en");
    for (const slug of slugs) expect(page).toContain(`href="/substances/${slug}"`);
    expect(page).toContain('href="tel:144"');
    expect(page).toContain('href="/care"');
    for (const c of real.emergency.claims) expect(ids(page)).toContain(c.id);
    expect(page).toContain(en.Substances.page.disclaimer);
    expect(page).toContain(en.Substances.page.draftNote);
  });

  it.each(locales.flatMap((locale) => slugs.map((slug) => [locale, slug] as const)))(
    "%s %s: every claim is one anchor with its sources in view",
    async (locale, slug) => {
      on();
      const page = await html(locale, slug);
      const found = ids(page);
      expect(found.length).toBe(new Set(found).size);
      for (const claim of claimsOf(slug)) {
        expect(found).toContain(claim.id);
        expect(page).toContain(`href="#${claim.id}"`);
        for (const c of claim.sources) {
          expect(page).toContain(`href="${real.sources.get(c.id)!.url.replace(/&/g, "&amp;")}"`);
        }
      }
      expect(page).toContain('href="tel:144"');
      expect(page).toContain('href="/care"');
      expect(page).toContain(messages[locale]!.Substances.page.draftNote);
      expect(page).not.toContain("nerd.orangecat.ch");
    },
  );

  it("never renders a hidden quote or an internal note", async () => {
    on();
    const hidden = slugs.flatMap((slug) =>
      claimsOf(slug).flatMap((c) => c.sources.filter((s) => s.hideQuote).map((s) => [slug, s])),
    ) as [string, Claim["sources"][number]][];
    for (const [slug, citation] of hidden) {
      const page = await html("en", slug);
      expect(page).not.toContain(renderToStaticMarkup(createElement("i", null, citation.quote)).slice(3, -4));
      expect(page).toContain(en.Substances.page.quoteHidden);
    }
    for (const claim of claimsOf(slugs[0]!)) expect(claim).not.toHaveProperty("note");
  });

  it("takes a new substance from one file, with its deeper-research link", async () => {
    on();
    const dir = mkdtempSync(join(tmpdir(), "substances-"));
    try {
      for (const file of ["sources.json", "call-144.json"]) {
        cpSync(join("content/substances", file), join(dir, file));
      }
      const fixture = {
        slug: "test-substance",
        name: { en: "Test substance", de: "Testsubstanz" },
        reviewStatus: "draft",
        lastChecked: "2026-01-01",
        sections: [
          {
            id: "overview",
            title: { en: "What it is", de: "Was es ist" },
            claims: [
              {
                id: "test.ov1",
                text: { en: "An invented statement.", de: "Eine erfundene Aussage." },
                sources: [
                  {
                    id: real.sources.keys().next().value,
                    quote: "a quote kept for audit only",
                    hideQuote: true,
                    hideReason: "invented",
                  },
                ],
                note: "internal remark",
              },
            ],
          },
        ],
        deeperResearch: { url: "https://example.org/research" },
      };
      writeFileSync(join(dir, "test-substance.json"), JSON.stringify(fixture));
      const actual = await vi.importActual<typeof import("../../../content/substances/types")>(
        "../../../content/substances/types",
      );
      state.library = actual.loadSubstances(dir);
      const page = await html("en", "test-substance");
      expect(page).toContain('href="https://example.org/research"');
      expect(page).toContain(en.Substances.page.deeper);
      expect(page).not.toContain("internal remark");
      expect(page).not.toContain("a quote kept for audit only");
      expect(page).toContain(en.Substances.page.quoteHidden);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("says n.d. where a source has no year", async () => {
    on();
    for (const year of ["", "n/a", undefined]) {
      const sources = new Map([...real.sources].map(([id, s]) => [id, { ...s, year }]));
      state.library = { ...real, sources };
      expect(await html("en", slugs[0]!)).toContain("(n.d.)");
    }
  });

  it("shows no deeper-research link when a file has none", async () => {
    on();
    for (const slug of slugs) {
      expect(await html("en", slug)).not.toContain(en.Substances.page.deeper);
    }
  });
});
