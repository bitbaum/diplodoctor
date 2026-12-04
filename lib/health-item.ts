import { z } from "zod";

/**
 * Everything in a health file that is not a report: the medicines someone
 * takes, the appointments ahead, a note about how they feel.
 *
 * A report is read by a model and keeps the reading with it (lib/report.ts).
 * These are written by the person, so each is small and has no model in it.
 * Like reports they are kept in this browser until there is a server it
 * should sit on (lib/store.ts), and like reports they are untrusted when read
 * back: everything goes through the schema.
 */
/**
 * The kinds a person adds by hand: these are the add form's buttons. A
 * symptom is not among them, it comes from the check-in (lib/symptom.ts).
 */
export const ITEM_KINDS = ["medication", "appointment", "note"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** What a measurement can be of. `other` carries its own label and unit. */
export const MEASURE_TYPES = [
  "weight",
  "bp",
  "glucose",
  "temperature",
  "pain",
  "sleep",
  "steps",
  "other",
] as const;
export type MeasureType = (typeof MEASURE_TYPES)[number];

export const URGENCIES = ["routine", "soon", "emergency"] as const;
export type Urgency = (typeof URGENCIES)[number];
export const SIDES = ["left", "right", "both"] as const;

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** YYYY-MM-DD, optionally with a time: YYYY-MM-DDTHH:MM, no zone. */
const when = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const base = {
  id: z.string().min(1).max(60),
  createdAt: z.string().max(40),
};

export const ItemSchema = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("medication"),
    name: text(120),
    dose: optionalText(80),
    schedule: optionalText(120),
    started: day.optional(),
    notes: optionalText(1000),
  }),
  z.object({
    ...base,
    kind: z.literal("appointment"),
    title: text(160),
    when,
    who: optionalText(160),
    notes: optionalText(1000),
  }),
  z.object({
    ...base,
    kind: z.literal("note"),
    text: text(2000),
    date: day,
  }),
  z.object({
    ...base,
    kind: z.literal("measurement"),
    mtype: z.enum(MEASURE_TYPES),
    /** The number; for blood pressure the systolic one. */
    value: z.number().finite(),
    /** Diastolic, for blood pressure only. */
    value2: z.number().finite().optional(),
    /** Pulse in beats per minute, for blood pressure only. */
    pulse: z.number().finite().optional(),
    /** Name and unit, for `other` only. */
    label: optionalText(60),
    unit: optionalText(20),
    /** When it was taken, local time, YYYY-MM-DDTHH:MM. */
    takenAt: when,
  }),
  z.object({
    ...base,
    kind: z.literal("symptom"),
    date: day,
    /** The person's own words, as they said or typed them. */
    said: text(2000),
    bodyPart: optionalText(80),
    side: z.enum(SIDES).optional(),
    onset: day.optional(),
    duration: optionalText(80),
    mechanism: optionalText(200),
    functionLost: z.array(text(120)).max(10).default([]),
    redFlags: z
      .array(z.object({ key: text(40), present: z.boolean().nullable() }))
      .max(20)
      .default([]),
    urgency: z.enum(URGENCIES),
    answer: text(1500),
    nextStep: text(300),
  }),
]);

export type HealthItem = z.output<typeof ItemSchema>;
export type Medication = Extract<HealthItem, { kind: "medication" }>;
export type Appointment = Extract<HealthItem, { kind: "appointment" }>;
export type Note = Extract<HealthItem, { kind: "note" }>;
export type Symptom = Extract<HealthItem, { kind: "symptom" }>;
export type Measurement = Extract<HealthItem, { kind: "measurement" }>;

export function parseItem(input: unknown): HealthItem | null {
  const parsed = ItemSchema.safeParse(input);
  return parsed.success ? parsed.data : null;
}

export function newItemId(): string {
  return `i_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** The day an item belongs to, as YYYY-MM-DD. A medicine without a start has none. */
export function itemDate(item: HealthItem): string | undefined {
  if (item.kind === "appointment") return item.when.slice(0, 10);
  if (item.kind === "measurement") return item.takenAt.slice(0, 10);
  if (item.kind === "note" || item.kind === "symptom") return item.date;
  return item.started;
}

/** The line that names an item in a list. */
export function itemTitle(item: HealthItem): string {
  if (item.kind === "medication") return item.name;
  if (item.kind === "appointment") return item.title;
  if (item.kind === "measurement") return item.mtype === "other" ? (item.label ?? "") : item.mtype;
  if (item.kind === "symptom") {
    const part = item.bodyPart
      ? item.bodyPart.charAt(0).toUpperCase() + item.bodyPart.slice(1)
      : "";
    return [part || item.said.split("\n")[0]!.slice(0, 80), item.duration]
      .filter(Boolean)
      .join(", ");
  }
  return item.text.split("\n")[0]!.slice(0, 120);
}

const fold = (v: string) =>
  v
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Who an appointment is with, unless that only repeats the title ("GP" with "GP"). */
export function appointmentWith(a: Pick<Appointment, "title" | "who">): string | undefined {
  if (!a.who) return undefined;
  const title = fold(a.title);
  const who = fold(a.who);
  return who === "" || who === title || title.includes(who) ? undefined : a.who;
}

/** Appointments from today on, soonest first. `today` is YYYY-MM-DD. */
export function upcomingAppointments(items: HealthItem[], today: string): Appointment[] {
  return items
    .filter((i): i is Appointment => i.kind === "appointment" && i.when.slice(0, 10) >= today)
    .toSorted((a, b) => a.when.localeCompare(b.when));
}

/** The time part of an appointment, or null when only a day was given. */
export function appointmentTime(a: Pick<Appointment, "when">): string | null {
  return a.when.length > 10 ? a.when.slice(11, 16) : null;
}

/**
 * A date-time as the form's schema takes it: YYYY-MM-DDTHH:mm. Browsers (and
 * pickers) may hand over seconds ("T10:00:00") or a space; both are cut down
 * rather than rejected, because nobody chose them. Anything else is returned
 * trimmed and left for the schema to refuse.
 */
export function normalizeWhen(value: string): string {
  const v = value.trim();
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(v);
  return m ? `${m[1]}T${m[2]}` : v;
}

/** The list with `item` in place of the one with its id, or at the front if new. Saving twice is saving once. */
export function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [item, ...list];
}
