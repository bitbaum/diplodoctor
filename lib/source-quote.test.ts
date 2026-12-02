import { describe, expect, it } from "vitest";
import { reportFromReply } from "./analyze";
import { backfillQuotes, findSourceLine } from "./source-quote";

const PASTE =
  "Ferritin 14 µg/L (15-150)\nHaemoglobin 13.1 g/dL (13.5-17.5)\nTSH 2.1 mU/L (0.4-4.0)";

const REPLY = JSON.stringify({
  kind: "lab",
  title: "Blood test",
  results: [
    { name: "Ferritin", analyte: "Ferritin", value: "14", unit: "µg/L", low: 15, high: 150 },
    { name: "Haemoglobin", value: "13.1", unit: "g/dL", low: 13.5, high: 17.5 },
    { name: "TSH", value: "2.1", unit: "mU/L", low: 0.4, high: 4.0 },
  ],
});

describe("backfillQuotes", () => {
  it("gives each result without a quote its own line from the paste", () => {
    const report = backfillQuotes(reportFromReply(REPLY)!, [PASTE]);
    expect(report.results.map((r) => r.quote)).toEqual([
      "Ferritin 14 µg/L (15-150)",
      "Haemoglobin 13.1 g/dL (13.5-17.5)",
      "TSH 2.1 mU/L (0.4-4.0)",
    ]);
  });

  it("keeps a quote the model gave", () => {
    const base = reportFromReply(REPLY)!;
    const given = { ...base, results: [{ ...base.results[0]!, quote: "model line" }] };
    expect(backfillQuotes(given, [PASTE]).results[0]!.quote).toBe("model line");
  });

  it("falls back to the transcription when there is no pasted text", () => {
    const report = backfillQuotes(reportFromReply(REPLY)!, [undefined, PASTE]);
    expect(report.results[2]!.quote).toBe("TSH 2.1 mU/L (0.4-4.0)");
  });

  it("leaves a quote unset when no line has both name and value", () => {
    const report = backfillQuotes(reportFromReply(REPLY)!, ["Ferritin was low\nTSH 99 mU/L"]);
    expect(report.results.map((r) => r.quote)).toEqual([undefined, undefined, undefined]);
  });
});

describe("findSourceLine", () => {
  it("does not match a value inside a longer number", () => {
    expect(findSourceLine("Ferritin 114 µg/L", { name: "Ferritin", value: "14" })).toBeUndefined();
  });

  it("uses the analyte when the printed name is in another language", () => {
    const line = findSourceLine("Hämoglobin 118 g/L 120 - 160 L", {
      name: "Hb",
      analyte: "Hämoglobin",
      value: "118",
    });
    expect(line).toBe("Hämoglobin 118 g/L 120 - 160 L");
  });
});
