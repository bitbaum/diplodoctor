import { describe, expect, it } from "vitest";
import { parseItem, type HealthItem, type Measurement } from "./health-item";
import {
  formatMeasurement,
  isReminderDue,
  latestByType,
  measurementContext,
  measurementFlag,
  ofType,
  trendSeries,
  validateMeasurement,
} from "./measurement";
import { toRows } from "./records";

const base = { createdAt: "2026-12-01T08:00:00Z" };
const m = (id: string, fields: Record<string, unknown>): Measurement =>
  parseItem({ ...base, id, kind: "measurement", ...fields })! as Measurement;

describe("a measurement item", () => {
  it("parses a weight and blood pressure with pulse", () => {
    expect(m("a", { mtype: "weight", value: 72.5, takenAt: "2026-12-01T07:30" })).toMatchObject({
      kind: "measurement",
      value: 72.5,
    });
    expect(
      m("b", { mtype: "bp", value: 120, value2: 80, pulse: 62, takenAt: "2026-12-01T07:30" }),
    ).toMatchObject({
      value2: 80,
      pulse: 62,
    });
  });

  it("refuses an unknown type, a text value and a date without a day", () => {
    expect(
      parseItem({
        ...base,
        id: "x",
        kind: "measurement",
        mtype: "mood",
        value: 1,
        takenAt: "2026-12-01",
      }),
    ).toBeNull();
    expect(
      parseItem({
        ...base,
        id: "x",
        kind: "measurement",
        mtype: "weight",
        value: "72",
        takenAt: "2026-12-01",
      }),
    ).toBeNull();
    expect(
      parseItem({
        ...base,
        id: "x",
        kind: "measurement",
        mtype: "weight",
        value: 72,
        takenAt: "today",
      }),
    ).toBeNull();
  });

  it("appears in the records list with its value", () => {
    const row = toRows(
      [],
      [m("a", { mtype: "weight", value: 72.5, takenAt: "2026-12-01T07:30" })],
      "de",
    )[0]!;
    expect(row).toMatchObject({
      kind: "measurement",
      date: "2026-12-01",
      title: "Weight 72,5 kg",
      detail: "",
    });
  });

  it("gets a human title, never the stored key", () => {
    const bp = toRows(
      [],
      [m("b", { mtype: "bp", value: 128, value2: 82, pulse: 72, takenAt: "2026-12-01T07:30" })],
    )[0]!;
    expect(bp.title).toBe("Blood pressure 128/82 mmHg, pulse 72");
    expect(bp.title).not.toMatch(/\bbp\b/);
    const own = toRows(
      [],
      [
        m("c", {
          mtype: "other",
          label: "Peak flow",
          unit: "L/min",
          value: 400,
          takenAt: "2026-12-01T07:30",
        }),
      ],
    )[0]!;
    expect(own.title).toBe("Peak flow 400 L/min");
  });
});

describe("plausibility", () => {
  const ok = (r: ReturnType<typeof validateMeasurement>) => r.ok;
  it("accepts plain readings, with a comma decimal", () => {
    expect(validateMeasurement({ mtype: "weight", value: "72,5" })).toEqual({
      ok: true,
      fields: { value: 72.5 },
    });
    expect(ok(validateMeasurement({ mtype: "temperature", value: "36.8" }))).toBe(true);
  });

  it("refuses typing slips", () => {
    expect(validateMeasurement({ mtype: "weight", value: "7" })).toMatchObject({
      ok: false,
      error: "implausible",
    });
    expect(validateMeasurement({ mtype: "temperature", value: "368" })).toMatchObject({
      ok: false,
    });
    expect(validateMeasurement({ mtype: "pain", value: "11" })).toMatchObject({ ok: false });
    expect(validateMeasurement({ mtype: "pain", value: "3.5" })).toMatchObject({ ok: false });
    expect(validateMeasurement({ mtype: "weight", value: "" })).toMatchObject({
      ok: false,
      error: "required",
    });
  });

  it("checks blood pressure as a pair, and the pulse", () => {
    expect(validateMeasurement({ mtype: "bp", value: "120", value2: "80", pulse: "62" })).toEqual({
      ok: true,
      fields: { value: 120, value2: 80, pulse: 62 },
    });
    expect(validateMeasurement({ mtype: "bp", value: "80", value2: "120" })).toMatchObject({
      error: "bp_order",
    });
    expect(validateMeasurement({ mtype: "bp", value: "120" })).toMatchObject({
      error: "required",
      field: "value2",
    });
    expect(
      validateMeasurement({ mtype: "bp", value: "120", value2: "80", pulse: "400" }),
    ).toMatchObject({ field: "pulse" });
  });

  it("needs a label for `other`", () => {
    expect(validateMeasurement({ mtype: "other", value: "5" })).toMatchObject({
      ok: false,
      field: "label",
    });
    expect(
      validateMeasurement({ mtype: "other", value: "5", label: "Peak flow", unit: "L/min" }),
    ).toEqual({
      ok: true,
      fields: { value: 5, label: "Peak flow", unit: "L/min" },
    });
  });
});

describe("range flags", () => {
  it("compare by arithmetic against the general adult range", () => {
    expect(measurementFlag("temperature", 38.4)).toBe("high");
    expect(measurementFlag("temperature", 36.8)).toBe("normal");
    expect(measurementFlag("glucose", 3.2)).toBe("low");
    expect(measurementFlag("glucose", 5.1)).toBe("normal");
    expect(measurementFlag("bp", 150, 85)).toBe("high");
    expect(measurementFlag("bp", 120, 95)).toBe("high");
    expect(measurementFlag("bp", 120, 80)).toBe("normal");
    expect(measurementFlag("bp", 85, 55)).toBe("low");
    expect(measurementFlag("pain", 8)).toBe("high");
    expect(measurementFlag("sleep", 4)).toBe("low");
  });
  it("give none where a range means nothing", () => {
    expect(measurementFlag("weight", 70)).toBeNull();
    expect(measurementFlag("steps", 3000)).toBeNull();
    expect(measurementFlag("other", 1)).toBeNull();
  });
});

describe("trends", () => {
  const list: HealthItem[] = [
    m("1", { mtype: "weight", value: 74, takenAt: "2026-08-01T07:00" }),
    m("2", { mtype: "weight", value: 73, takenAt: "2026-10-20T07:00" }),
    m("3", { mtype: "weight", value: 72, takenAt: "2026-12-01T07:00" }),
    m("4", { mtype: "glucose", value: 5.2, takenAt: "2026-12-02T07:00" }),
  ];
  const now = Date.parse("2026-12-04T09:00:00Z");

  it("builds a series for the last 30 or 90 days, oldest first", () => {
    const weights = ofType(list, "weight");
    expect(trendSeries(weights, 30, now).map((p) => p.value)).toEqual([72]);
    expect(trendSeries(weights, 90, now).map((p) => p.value)).toEqual([73, 72]);
    expect(trendSeries(weights, 365, now).map((p) => p.value)).toEqual([74, 73, 72]);
  });

  it("finds the latest of each kind with its direction", () => {
    const latest = latestByType(list);
    expect(latest.map((l) => l.item.mtype)).toEqual(["glucose", "weight"]);
    expect(latest.find((l) => l.item.mtype === "weight")).toMatchObject({ direction: "down" });
    expect(latest.find((l) => l.item.mtype === "glucose")?.direction).toBeNull();
  });

  it("writes context lines for a model", () => {
    expect(measurementContext(list)).toEqual([
      "- glucose: 5.2 mmol/L on 2026-12-02",
      "- weight: 72 kg on 2026-12-01, was 73 kg, falling",
    ]);
  });

  it("formats in the reader's number style", () => {
    expect(
      formatMeasurement(
        m("b", { mtype: "bp", value: 120, value2: 80, pulse: 62, takenAt: "2026-12-01T07:30" }),
        "en",
      ),
    ).toBe("120/80 mmHg, pulse 62");
    expect(
      formatMeasurement(
        m("w", { mtype: "weight", value: 72.5, takenAt: "2026-12-01T07:30" }),
        "fr",
      ),
    ).toBe("72,5 kg");
    expect(
      formatMeasurement(m("p", { mtype: "pain", value: 3, takenAt: "2026-12-01T07:30" }), "en"),
    ).toBe("3/10");
  });
});

describe("reminders", () => {
  it("are never due when off", () => {
    expect(isReminderDue("none", undefined, "2026-12-04")).toBe(false);
  });
  it("daily is due the day after, not the same day", () => {
    expect(isReminderDue("daily", "2026-12-04", "2026-12-04")).toBe(false);
    expect(isReminderDue("daily", "2026-12-03", "2026-12-04")).toBe(true);
  });
  it("weekly is due after seven days, across a month end", () => {
    expect(isReminderDue("weekly", "2026-11-28", "2026-12-04")).toBe(false);
    expect(isReminderDue("weekly", "2026-11-27", "2026-12-04")).toBe(true);
  });
  it("are due when set and never logged", () => {
    expect(isReminderDue("weekly", undefined, "2026-12-04")).toBe(true);
  });
});
