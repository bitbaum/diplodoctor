import { describe, expect, it } from "vitest";
import { parsePrintedRange } from "./printed-range";
import { layoutSmiles, parseSmiles } from "./smiles";

describe("SMILES layout", () => {
  it("parses 2C-B into a ring and a side chain", () => {
    const mol = parseSmiles("COc1cc(Br)c(OC)cc1CCN");
    expect(mol.atoms.length).toBeGreaterThan(10);
    expect(mol.bonds.length).toBeGreaterThan(10);
    expect(mol.atoms.some((a) => a.el === "BR" || a.el === "Br")).toBe(true);
  });

  it("places every atom of LSD", () => {
    const mol = layoutSmiles("CCN(CC)C(=O)[C@H]1CN([C@@H]2Cc3c[nH]c4cccc(c34)C2=C1)C");
    expect(mol.atoms.every((a) => Number.isFinite(a.x) && Number.isFinite(a.y))).toBe(true);
    expect(mol.atoms.length).toBeGreaterThan(15);
  });
});

describe("printed ranges", () => {
  it("reads a closed range, an upper bound and a lower bound", () => {
    expect(parsePrintedRange("12.0–15.5")).toEqual({ low: 12, high: 15.5 });
    expect(parsePrintedRange("< 3.0")).toEqual({ high: 3 });
    expect(parsePrintedRange("> 1.2")).toEqual({ low: 1.2 });
  });
});
