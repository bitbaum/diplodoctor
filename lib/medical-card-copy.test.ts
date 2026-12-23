import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";

/** A key with no message renders as "Card.title" on the page, and nothing else fails. */
describe("medical card copy", () => {
  it('has a Card message for every t("...") key in the component', () => {
    const source = readFileSync(new URL("../components/MedicalCard.tsx", import.meta.url), "utf8");
    const keys = [...source.matchAll(/\bt\(\s*"([^"]+)"/g)].map((m) => m[1]!);
    expect(keys).toContain("title");
    expect(keys.filter((key) => !(key in en.Card))).toEqual([]);
  });
});
