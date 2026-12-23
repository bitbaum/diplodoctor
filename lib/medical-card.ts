import { z } from "zod";
import type { HealthItem } from "./health-item";
import type { Profile } from "./profile";

/**
 * The medical card: the few facts people around you may need when you cannot
 * tell them. It is written here, kept under its own key in this browser
 * (lib/store.ts) and is no part of the health file, so it is never in the
 * server copy (lib/file-sync.ts). Everything in this module is pure: no
 * storage, no network.
 */

/** A trimmed string, or nothing. Over-long input is cut, not refused. */
const optional = (max: number) =>
  z
    .string()
    .transform((s) => s.trim().slice(0, max) || undefined)
    .optional()
    .catch(undefined);

/** A list of trimmed, non-empty lines. */
const lines = z
  .array(z.unknown())
  .catch([])
  .transform((list) =>
    list
      .flatMap((v) => (typeof v === "string" && v.trim() ? [v.trim().slice(0, 1000)] : []))
      .slice(0, 100),
  );

const MedicineSchema = z.object({ name: optional(120), dose: optional(200) });

const CardSchema = z.object({
  allergies: lines,
  medicines: z
    .array(z.unknown())
    .catch([])
    .transform((list) =>
      list
        .flatMap((v) => {
          const m = MedicineSchema.safeParse(v);
          if (!m.success || !m.data.name) return [];
          return [{ name: m.data.name, ...(m.data.dose ? { dose: m.data.dose } : {}) }];
        })
        .slice(0, 50),
    ),
  conditions: lines,
  contactName: optional(160),
  contactPhone: optional(60),
  name: optional(120),
  birth: optional(40),
});

export type Card = z.output<typeof CardSchema>;
export type CardMedicine = Card["medicines"][number];

/** A card from untrusted input, or null when there is not one thing on it. */
export function parseCard(input: unknown): Card | null {
  const parsed = CardSchema.safeParse(input);
  if (!parsed.success) return null;
  const card = Object.fromEntries(
    Object.entries(parsed.data).filter(([, v]) => v !== undefined),
  ) as Card;
  const filled = Object.values(card).some((v) => (Array.isArray(v) ? v.length > 0 : true));
  return filled ? card : null;
}

/**
 * The words on the card itself, here and not in messages/ so that the card's
 * text can be built for any language without loading a page's translations
 * (as lib/emergency.ts does). The form uses the same words as its headings.
 */
export const CARD_LABELS = {
  en: {
    title: "Medical card",
    name: "Name",
    birth: "Born",
    allergies: "Allergies",
    medicines: "Regular medicines",
    conditions: "Key conditions",
    contact: "Emergency contact",
    emergency: "Emergency 144 · 112",
  },
  de: {
    title: "Notfallkarte",
    name: "Name",
    birth: "Geboren",
    allergies: "Allergien",
    medicines: "Regelmässige Medikamente",
    conditions: "Wichtige Diagnosen",
    contact: "Notfallkontakt",
    emergency: "Notruf 144 · 112",
  },
  fr: {
    title: "Carte médicale",
    name: "Nom",
    birth: "Naissance",
    allergies: "Allergies",
    medicines: "Médicaments réguliers",
    conditions: "Maladies importantes",
    contact: "Contact d'urgence",
    emergency: "Urgence 144 · 112",
  },
  it: {
    title: "Scheda medica",
    name: "Nome",
    birth: "Data di nascita",
    allergies: "Allergie",
    medicines: "Farmaci abituali",
    conditions: "Patologie importanti",
    contact: "Contatto di emergenza",
    emergency: "Emergenza 144 · 112",
  },
  es: {
    title: "Tarjeta médica",
    name: "Nombre",
    birth: "Nacimiento",
    allergies: "Alergias",
    medicines: "Medicamentos habituales",
    conditions: "Enfermedades importantes",
    contact: "Contacto de emergencia",
    emergency: "Emergencia 144 · 112",
  },
} as const;

export const cardLabels = (locale: string) =>
  CARD_LABELS[locale as keyof typeof CARD_LABELS] ?? CARD_LABELS.en;

export const medicineLine = (m: CardMedicine) => (m.dose ? `${m.name} (${m.dose})` : m.name);

/** The card's filled sections in reading order: what matters first. Empty ones are left out. */
export function cardSections(card: Card, locale: string): { label: string; values: string[] }[] {
  const l = cardLabels(locale);
  return [
    { label: l.name, values: card.name ? [card.name] : [] },
    { label: l.birth, values: card.birth ? [card.birth] : [] },
    { label: l.allergies, values: card.allergies },
    { label: l.medicines, values: card.medicines.map(medicineLine) },
    { label: l.conditions, values: card.conditions },
    {
      label: l.contact,
      values: [[card.contactName, card.contactPhone].filter(Boolean).join(", ")].filter(Boolean),
    },
  ].filter((s) => s.values.length > 0);
}

/** The card as plain text: what the QR code holds. Not a link, so it reads without a network. */
export function buildCardText(card: Card, locale: string): string {
  return [
    cardLabels(locale).title,
    ...cardSections(card, locale).map((s) => `${s.label}: ${s.values.join("; ")}`),
  ].join("\n");
}

/** Above this many bytes the code gets too dense to scan comfortably from a phone or a print. */
export const CARD_TEXT_LIMIT = 600;
export const cardTextTooLong = (text: string) =>
  new TextEncoder().encode(text).length > CARD_TEXT_LIMIT;

export type CardSuggestions = {
  medicines: CardMedicine[];
  contact: { name: string; phone: string } | null;
  birth: string | null;
};

/** "Alex Example, +41 79 000 00 00" as the profile holds it, split into the card's two fields. */
function splitContact(value: string): { name: string; phone: string } {
  const phone = /\+?\(?\d[\d\s()./-]{4,}\d/.exec(value)?.[0] ?? "";
  const name = value
    .replace(phone, "")
    .replace(/^[\s,;:·-]+|[\s,;:·-]+$/g, "")
    .trim();
  return { name, phone: phone.trim() };
}

/**
 * What the local file already knows that could go on a card. Offered, never
 * filled in: the person taps what they want. The file has no field for
 * allergies or diagnoses, so none are guessed from notes or reports.
 */
export function cardSuggestions(items: HealthItem[], profile: Profile): CardSuggestions {
  const seen = new Set<string>();
  const medicines = items.flatMap((i) => {
    if (i.kind !== "medication" || seen.has(i.name.toLowerCase())) return [];
    seen.add(i.name.toLowerCase());
    const dose = [i.dose, i.schedule].filter(Boolean).join(", ");
    return [{ name: i.name, ...(dose ? { dose } : {}) }];
  });
  return {
    medicines,
    contact: profile.emergencyContact ? splitContact(profile.emergencyContact) : null,
    birth: profile.birthYear ? String(profile.birthYear) : null,
  };
}
