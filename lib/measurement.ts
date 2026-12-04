import { parseNumber } from "./report";
import type { HealthItem, Measurement, MeasureType } from "./health-item";

/**
 * Measurements a person takes themselves: weight, blood pressure, glucose,
 * temperature, pain, sleep, steps, or anything else with a label and a unit.
 *
 * Like a report's values, whether one is outside a general adult range is
 * decided by arithmetic here, never by a model, and it is information, not a
 * diagnosis: the ranges are the broad ones printed on home-monitoring leaflets.
 */
type Spec = {
  unit: string;
  /** Plausible bounds: outside them it is a typing slip, not a reading. */
  min: number;
  max: number;
  integer?: boolean;
  /** The general adult range; absent where none is meaningful. */
  low?: number;
  high?: number;
};

export const SPECS: Record<Exclude<MeasureType, "bp" | "other">, Spec> = {
  weight: { unit: "kg", min: 20, max: 400 },
  glucose: { unit: "mmol/L", min: 0.5, max: 60, low: 3.9, high: 7.8 },
  temperature: { unit: "°C", min: 30, max: 45, low: 35, high: 37.9 },
  pain: { unit: "/10", min: 0, max: 10, integer: true, high: 6 },
  sleep: { unit: "h", min: 0, max: 24, low: 5, high: 10 },
  steps: { unit: "", min: 0, max: 200_000, integer: true },
};
const BP = { sysMin: 50, sysMax: 300, diaMin: 20, diaMax: 200, pulseMin: 20, pulseMax: 250 };

export function unitOf(type: MeasureType, custom?: string): string {
  if (type === "bp") return "mmHg";
  if (type === "other") return custom ?? "";
  return SPECS[type].unit;
}

export type MeasureFlag = "low" | "high" | "normal";

/** Outside the general adult range, or null when this kind has none (weight, steps, other). */
export function measurementFlag(
  type: MeasureType,
  value: number,
  value2?: number,
): MeasureFlag | null {
  if (type === "bp") {
    if (value2 === undefined) return null;
    if (value >= 140 || value2 >= 90) return "high";
    if (value < 90 || value2 < 60) return "low";
    return "normal";
  }
  if (type === "other" || type === "weight" || type === "steps") return null;
  const s = SPECS[type];
  if (s.low !== undefined && value < s.low) return "low";
  if (s.high !== undefined && value > s.high) return "high";
  return "normal";
}

export type MeasureInput = {
  mtype: MeasureType;
  value: string;
  value2?: string;
  pulse?: string;
  label?: string;
  unit?: string;
};
export type MeasureError = "required" | "implausible" | "bp_order";
export type Validated =
  | {
      ok: true;
      fields: { value: number; value2?: number; pulse?: number; label?: string; unit?: string };
    }
  | { ok: false; error: MeasureError; field: "value" | "value2" | "pulse" | "label" };

const within = (n: number, min: number, max: number, integer?: boolean) =>
  n >= min && n <= max && (!integer || Number.isInteger(n));

/** What the person typed, as a checked measurement, or the first thing wrong with it. */
export function validateMeasurement(input: MeasureInput): Validated {
  const value = parseNumber(input.value);
  if (value === null) return { ok: false, error: "required", field: "value" };
  if (input.mtype === "bp") {
    const dia = parseNumber(input.value2 ?? "");
    if (dia === null) return { ok: false, error: "required", field: "value2" };
    if (!within(value, BP.sysMin, BP.sysMax) || !within(dia, BP.diaMin, BP.diaMax))
      return {
        ok: false,
        error: "implausible",
        field: !within(value, BP.sysMin, BP.sysMax) ? "value" : "value2",
      };
    if (dia >= value) return { ok: false, error: "bp_order", field: "value2" };
    const pulseRaw = (input.pulse ?? "").trim();
    if (!pulseRaw) return { ok: true, fields: { value, value2: dia } };
    const pulse = parseNumber(pulseRaw);
    if (pulse === null || !within(pulse, BP.pulseMin, BP.pulseMax, true))
      return { ok: false, error: "implausible", field: "pulse" };
    return { ok: true, fields: { value, value2: dia, pulse } };
  }
  if (input.mtype === "other") {
    const label = (input.label ?? "").trim().slice(0, 60);
    if (!label) return { ok: false, error: "required", field: "label" };
    if (Math.abs(value) > 1e9) return { ok: false, error: "implausible", field: "value" };
    const unit = (input.unit ?? "").trim().slice(0, 20);
    return { ok: true, fields: { value, label, unit: unit || undefined } };
  }
  const s = SPECS[input.mtype];
  if (!within(value, s.min, s.max, s.integer))
    return { ok: false, error: "implausible", field: "value" };
  return { ok: true, fields: { value } };
}

export const measurements = (items: HealthItem[]): Measurement[] =>
  items.filter((i): i is Measurement => i.kind === "measurement");

/** Of one kind. `other` measurements are told apart by their label. */
export function ofType(items: HealthItem[], type: MeasureType, label?: string): Measurement[] {
  return measurements(items)
    .filter((m) => m.mtype === type && (type !== "other" || !label || m.label === label))
    .toSorted((a, b) => a.takenAt.localeCompare(b.takenAt));
}

export type Point = { t: number; value: number; value2?: number };

/** Local wall-clock text as a number. Entries and "now" are both read this way, so a zone never shifts one against the other. */
const at = (stamp: string) =>
  Date.parse(stamp.length === 10 ? `${stamp}T00:00:00Z` : `${stamp}:00Z`);

const two = (n: number) => String(n).padStart(2, "0");

/** The reader's local time as YYYY-MM-DDTHH:MM, the format entries are saved in. */
export function localStamp(d = new Date()): string {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Now, on the same wall-clock scale as `trendSeries` reads entries. */
export const localNowMs = (d = new Date()) => at(localStamp(d));

/** The points of the last `days` days, oldest first, for the trend chart. */
export function trendSeries(list: Measurement[], days: number, now: number): Point[] {
  const from = now - days * 86_400_000;
  return list
    .map((m) => ({ t: at(m.takenAt), value: m.value, value2: m.value2 }))
    .filter((p) => Number.isFinite(p.t) && p.t >= from && p.t <= now + 86_400_000)
    .toSorted((a, b) => a.t - b.t);
}

export type Latest = {
  item: Measurement;
  previous?: Measurement;
  direction: "up" | "down" | "same" | null;
  flag: MeasureFlag | null;
};

/** The newest of each kind, with the one before it for a direction. */
export function latestByType(items: HealthItem[]): Latest[] {
  const groups = new Map<string, Measurement[]>();
  for (const m of measurements(items)) {
    const key = m.mtype === "other" ? `other:${m.label ?? ""}` : m.mtype;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.values()]
    .map((g) => g.toSorted((a, b) => b.takenAt.localeCompare(a.takenAt)))
    .map(([item, previous]) => ({
      item: item!,
      previous,
      direction: (previous
        ? item!.value > previous.value
          ? "up"
          : item!.value < previous.value
            ? "down"
            : "same"
        : null) as Latest["direction"],
      flag: measurementFlag(item!.mtype, item!.value, item!.value2),
    }))
    .toSorted((a, b) => b.item.takenAt.localeCompare(a.item.takenAt));
}

/** "120/80 mmHg, pulse 62": a measurement as a short line, numbers in the reader's format. */
export function formatMeasurement(m: Measurement, locale: string, pulseWord = "pulse"): string {
  const n = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(v);
  if (m.mtype === "bp")
    return `${n(m.value)}/${n(m.value2 ?? 0)} mmHg${m.pulse !== undefined ? `, ${pulseWord} ${n(m.pulse)}` : ""}`;
  const unit = unitOf(m.mtype, m.unit);
  return `${n(m.value)}${unit ? (unit.startsWith("/") ? unit : ` ${unit}`) : ""}`;
}

// ── Reminders: local only, never a push notification ────────────────────────
export const SCHEDULES = ["none", "daily", "weekly"] as const;
export type Schedule = (typeof SCHEDULES)[number];

/** The key a reminder is stored under: the kind, or `other:` plus its label. */
export const reminderKey = (type: MeasureType, label?: string) =>
  type === "other" ? `other:${label ?? ""}` : type;

const dayNumber = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor(Date.UTC(y!, m! - 1, d!) / 86_400_000);
};

/**
 * Is it time to log again? `lastDay` is the day of the newest entry (YYYY-MM-DD),
 * `today` the reader's local day. Daily is due once a day has passed without an
 * entry; weekly after seven days. Never logged and a reminder set means due.
 */
export function isReminderDue(schedule: Schedule, lastDay: string | undefined, today: string) {
  if (schedule === "none") return false;
  if (!lastDay) return true;
  const gap = dayNumber(today) - dayNumber(lastDay);
  return schedule === "daily" ? gap >= 1 : gap >= 7;
}

/** The last context line per kind for a model: "weight: 72 kg on 2026-12-01 (was 73, falling)". */
export function measurementContext(items: HealthItem[]): string[] {
  return latestByType(items)
    .slice(0, 12)
    .map(({ item, previous, direction, flag }) => {
      const name = item.mtype === "other" ? (item.label ?? "other") : item.mtype;
      const now = formatMeasurement(item, "en");
      const before = previous ? `, was ${formatMeasurement(previous, "en")}` : "";
      const trend =
        direction && direction !== "same" ? (direction === "up" ? ", rising" : ", falling") : "";
      const out = flag && flag !== "normal" ? ` [${flag.toUpperCase()}]` : "";
      return `- ${name}: ${now} on ${item.takenAt.slice(0, 10)}${before}${trend}${out}`;
    });
}
