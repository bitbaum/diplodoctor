type Lang = "en" | "de" | "fr" | "it" | "es";

/**
 * When it may be an emergency the person gets the emergency guidance and
 * nothing else: no X-ray, no self-care, no "see a GP". It is fixed text, in
 * code, because a model's careful paragraph about ice and rest is the wrong
 * thing to read while someone should be calling 144.
 */
export const EMERGENCY_GUIDANCE: Record<Lang, { answer: string; nextStep: string }> = {
  en: {
    answer:
      "This may be an emergency. Call 144 (ambulance, Switzerland) or 112 now. If you cannot, have someone take you to the nearest emergency department. Do not wait and do not drive yourself.",
    nextStep: "Call 144 or 112 now.",
  },
  de: {
    answer:
      "Das kann ein Notfall sein. Rufen Sie jetzt die 144 (Rettung, Schweiz) oder die 112 an. Wenn das nicht geht, lassen Sie sich von jemandem zur nächsten Notfallstation bringen. Warten Sie nicht und fahren Sie nicht selbst.",
    nextStep: "Rufen Sie jetzt die 144 oder 112 an.",
  },
  fr: {
    answer:
      "Il peut s'agir d'une urgence. Appelez le 144 (ambulance, Suisse) ou le 112 maintenant. Sinon, faites-vous conduire aux urgences les plus proches. N'attendez pas et ne conduisez pas vous-même.",
    nextStep: "Appelez le 144 ou le 112 maintenant.",
  },
  it: {
    answer:
      "Potrebbe essere un'emergenza. Chiami subito il 144 (ambulanza, Svizzera) o il 112. Se non può, si faccia portare al pronto soccorso più vicino. Non aspetti e non guidi da solo.",
    nextStep: "Chiami subito il 144 o il 112.",
  },
  es: {
    answer:
      "Puede ser una urgencia. Llame ahora al 144 (ambulancia, Suiza) o al 112. Si no puede, pida que alguien le lleve a urgencias. No espere y no conduzca usted.",
    nextStep: "Llame ahora al 144 o al 112.",
  },
};

/** The reading with emergency guidance in place of the model's advice, when it is an emergency. */
export function emergencyOnly<T extends { urgency: string; followUps: string[] }>(
  reading: T,
  locale: Lang,
): T {
  if (reading.urgency !== "emergency") return reading;
  return { ...reading, ...EMERGENCY_GUIDANCE[locale], followUps: [] };
}
