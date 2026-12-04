import { z } from "zod";
import { INSURANCE_MODELS } from "./care";

/**
 * A small profile kept in this browser, like the rest of the file: the few
 * facts that make Find care and Ask more useful. Every field is optional.
 *
 * What may leave the device is decided here, in one place: birth year, sex,
 * height and canton go to the model as context (redacted like the rest); the
 * exact postcode and the emergency contact never do.
 */
export const SEXES = ["female", "male", "other", "prefer_not"] as const;
export const CANTONS = [
  "AG",
  "AI",
  "AR",
  "BE",
  "BL",
  "BS",
  "FR",
  "GE",
  "GL",
  "GR",
  "JU",
  "LU",
  "NE",
  "NW",
  "OW",
  "SG",
  "SH",
  "SO",
  "SZ",
  "TG",
  "TI",
  "UR",
  "VD",
  "VS",
  "ZG",
  "ZH",
] as const;
export const PROFILE_LANGUAGES = ["de", "fr", "it", "en", "es"] as const;

const year = new Date().getFullYear();

export const ProfileSchema = z.object({
  birthYear: z.number().int().min(1900).max(year).optional().catch(undefined),
  sex: z.enum(SEXES).optional().catch(undefined),
  heightCm: z.number().min(50).max(250).optional().catch(undefined),
  insuranceModel: z.enum(INSURANCE_MODELS).optional().catch(undefined),
  canton: z.enum(CANTONS).optional().catch(undefined),
  postcode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9 -]{3,10}$/)
    .optional()
    .catch(undefined),
  languages: z.array(z.enum(PROFILE_LANGUAGES)).max(5).optional().catch(undefined),
  emergencyContact: z.string().trim().min(1).max(160).optional().catch(undefined),
});
export type Profile = z.output<typeof ProfileSchema>;
export type ProfileField = keyof Profile;

/** In the order the profile asks for them: the quick, useful ones first. */
export const PROFILE_FIELDS: readonly ProfileField[] = [
  "birthYear",
  "sex",
  "heightCm",
  "insuranceModel",
  "postcode",
  "canton",
  "languages",
  "emergencyContact",
];

/**
 * Fields that are nice to have and never asked for: the "next" button skips
 * them and the completeness meter does not count them.
 */
export const OPTIONAL_FIELDS: readonly ProfileField[] = [
  "sex",
  "canton",
  "languages",
  "emergencyContact",
];
export const isOptionalField = (f: ProfileField) => OPTIONAL_FIELDS.includes(f);
const REQUIRED_FIELDS = PROFILE_FIELDS.filter((f) => !isOptionalField(f));

const filled = (p: Profile, f: ProfileField) => {
  const v = p[f];
  return Array.isArray(v) ? v.length > 0 : v !== undefined;
};

export function parseProfile(input: unknown): Profile {
  const parsed = ProfileSchema.safeParse(input);
  if (!parsed.success) return {};
  return Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v !== undefined));
}

export function completeness(p: Profile): {
  done: number;
  total: number;
  percent: number;
  next: ProfileField | null;
} {
  const done = REQUIRED_FIELDS.filter((f) => filled(p, f)).length;
  const total = REQUIRED_FIELDS.length;
  return {
    done,
    total,
    percent: Math.round((done / total) * 100),
    next: REQUIRED_FIELDS.find((f) => !filled(p, f)) ?? null,
  };
}

/** Body mass index to one decimal, from the latest weight and the height. */
export function bmi(weightKg: number | undefined, heightCm: number | undefined): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/**
 * The profile as lines for a model. No postcode, no emergency contact, no
 * insurance: nothing that is not needed to answer a health question.
 */
export function profileContext(p: Profile, weightKg?: number, now = year): string[] {
  const lines: string[] = [];
  if (p.birthYear) lines.push(`- age: about ${now - p.birthYear}`);
  if (p.sex && p.sex !== "prefer_not") lines.push(`- sex: ${p.sex}`);
  if (p.heightCm) lines.push(`- height: ${p.heightCm} cm`);
  const index = bmi(weightKg, p.heightCm);
  if (index !== null) lines.push(`- BMI from the latest weight: ${index}`);
  if (p.canton) lines.push(`- canton: ${p.canton}`);
  return lines;
}
