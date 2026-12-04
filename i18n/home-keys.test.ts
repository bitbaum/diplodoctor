import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import de from "../messages/de.json";
import en from "../messages/en.json";
import es from "../messages/es.json";
import fr from "../messages/fr.json";
import itMessages from "../messages/it.json";

/**
 * The front door must never show a raw key such as "Home.can.ask.title". This
 * reads the page's source, collects every message it asks for (a literal
 * `t("a.b")`, and a template `t(`can.${key}.title`)` expanded over the
 * page's own `as const` lists), and requires each one in every locale, under
 * the namespace the page opened. A key added to the page without a message
 * fails here, not in front of a visitor.
 */
const PAGES = ["app/[locale]/page.tsx"];
const LOCALES: [string, unknown][] = [
  ["en", en],
  ["de", de],
  ["fr", fr],
  ["it", itMessages],
  ["es", es],
];

const at = (tree: unknown, path: string): unknown =>
  path
    .split(".")
    .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tree);

/** Every string in the page's `[...] as const` lists and `key: "x"` entries: what a template can be filled with. */
function fillers(source: string): string[] {
  const out = new Set<string>();
  for (const list of source.matchAll(/\[([^\]]*)\]\s*as const/g))
    for (const s of list[1]!.matchAll(/"([^"]+)"/g)) out.add(s[1]!);
  for (const k of source.matchAll(/\bkey:\s*"([^"]+)"/g)) out.add(k[1]!);
  return [...out];
}

function keysUsed(source: string): { namespace: string; keys: string[] } {
  const namespace =
    /(?:getTranslations|useTranslations)\(\s*"([^"]+)"\s*\)/.exec(source)?.[1] ?? "";
  const keys = new Set<string>();
  for (const m of source.matchAll(/\bt\(\s*"([^"]+)"/g)) keys.add(m[1]!);
  for (const m of source.matchAll(/\bt\(\s*`([^`]+)`/g)) {
    const template = m[1]!;
    if (!template.includes("${")) keys.add(template);
    else for (const f of fillers(source)) keys.add(template.replace(/\$\{[^}]+\}/g, f));
  }
  return { namespace, keys: [...keys] };
}

describe.each(PAGES)("%s", (page) => {
  const { namespace, keys } = keysUsed(readFileSync(page, "utf8"));

  it("finds the messages it uses", () => {
    expect(namespace).toBe("Home");
    expect(keys.length).toBeGreaterThan(10);
    // The two that once showed as raw keys.
    expect(keys).toContain("can.ask.title");
    expect(keys).toContain("can.ask.body");
  });

  // A template is expanded over every filler, and some fillers belong to the
  // page's other list; those are not keys the page builds (see isForeignFill).
  it.each(LOCALES)("has every message in %s", (_locale, messages) => {
    const missing = keys
      .filter((k) => !isForeignFill(k))
      .filter((k) => typeof at(messages, `${namespace}.${k}`) !== "string");
    expect(missing).toEqual([]);
  });
});

/** `can.redact.title` is not a key: "redact" belongs to the privacy list, "report" to the can list. */
function isForeignFill(key: string): boolean {
  const [group, item] = key.split(".");
  const privacy = ["redact", "browser", "model"];
  const can = ["report", "measure", "care", "ask"];
  return (
    (group === "can" && privacy.includes(item!)) || (group === "privacy" && can.includes(item!))
  );
}
