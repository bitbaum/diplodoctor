import type { Urgency } from "./health-item";
import { maxUrgency } from "./red-flags";

/**
 * A second floor under the model's urgency, beside lib/red-flags.ts: a
 * problem that has lasted two weeks or more AND has cost a function, or is not
 * getting better after an injury, is at least "soon". Like the red-flag rules
 * it can only raise urgency. It reads the structured fields and the person's
 * own words, so a model that leaves a field out cannot dodge it.
 */
type Lang = "en" | "de" | "fr" | "it" | "es";

export type LastingInput = {
  /** Every word the person gave. */
  said: string;
  duration?: string;
  onset?: string;
  mechanism?: string;
  functionLost?: string[];
  /** Today, YYYY-MM-DD. */
  today?: string;
};

const fold = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ß/g, "ss").replace(/[’`]/g, "'");

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  couple: 2,
  few: 3,
  several: 3,
  ein: 1,
  eine: 1,
  einen: 1,
  zwei: 2,
  drei: 3,
  vier: 4,
  fuenf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
  elf: 11,
  zwoelf: 12,
  un: 1,
  une: 1,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  sept: 7,
  huit: 8,
  neuf: 9,
  dix: 10,
  uno: 1,
  una: 1,
  due: 2,
  tre: 3,
  quattro: 4,
  cinque: 5,
  sei: 6,
  sette: 7,
  otto: 8,
  nove: 9,
  dieci: 10,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  a: 1,
  an: 1,
};

const UNIT_DAYS: [RegExp, number][] = [
  [/^(?:year|jahr|an|ans|anno|anni|ano|anos)/, 365],
  [/^(?:month|monat|mois|mese|mesi|mes)/, 30],
  [/^(?:week|woche|semaine|settiman|seman)/, 7],
  [/^(?:day|tag|jour|giorn|dia)/, 1],
];

const MONTHS = [
  /^(?:jan|janv|gennaio|enero)/,
  /^(?:feb|fev|febbraio|febrero)/,
  /^(?:mar)/,
  /^(?:apr|avr|abr)/,
  /^(?:may|mai|mag|mayo)/,
  /^(?:jun|juin|giu)/,
  /^(?:jul|juil|lug)/,
  /^(?:aug|aout|ago)/,
  /^(?:sep|set)/,
  /^(?:oct|ott)/,
  /^(?:nov)/,
  /^(?:dec|dez|dic)/,
];

const DAY_MS = 86_400_000;

/** Longest span of days the text names ("two months" → 60), or 0. */
function spanDays(text: string): number {
  let best = 0;
  const re = /\b(\d+(?:[.,]\d+)?|[a-z]+)\s+(?:of\s+)?([a-z]+)/g;
  for (const m of text.matchAll(re)) {
    const raw = m[1]!;
    const n = /^\d/.test(raw) ? Number(raw.replace(",", ".")) : NUMBER_WORDS[raw];
    if (!n) continue;
    const unit = UNIT_DAYS.find(([u]) => u.test(m[2]!));
    if (!unit) continue;
    // "a couple of weeks" reads "couple of weeks": the unit follows "of".
    best = Math.max(best, n * unit[1]);
  }
  for (const m of text.matchAll(/\b(?:couple of|few)\s+(week|month|year|day)/g)) {
    const unit = UNIT_DAYS.find(([u]) => u.test(m[1]!))!;
    best = Math.max(best, (m[0].startsWith("few") ? 3 : 2) * unit[1]);
  }
  return best;
}

/** Whether the problem is at least two weeks old, by field, by phrase or by date. */
export function lastedTwoWeeks(input: LastingInput): boolean {
  const today = input.today ? Date.parse(`${input.today}T00:00:00Z`) : NaN;
  if (input.onset && !Number.isNaN(today)) {
    const onset = Date.parse(`${input.onset}T00:00:00Z`);
    if (!Number.isNaN(onset) && (today - onset) / DAY_MS >= 14) return true;
  }
  const text = fold(`${input.duration ?? ""}\n${input.said}`);
  if (spanDays(text) >= 14) return true;
  if (!Number.isNaN(today)) {
    const nowMonth = new Date(today).getUTCMonth();
    for (const m of text.matchAll(
      /\b(?:since|seit|depuis|da|desde)\s+(?:the\s+)?(?:\w+\s+)??([a-z]{3,})\b/g,
    )) {
      const idx = MONTHS.findIndex((re) => re.test(m[1]!));
      if (idx >= 0 && idx !== nowMonth) return true;
    }
  }
  return false;
}

const LOST_VERB =
  "(?:grip|grasp|walk|lift|use|bear|put weight|stand|hold|carry|write|unscrew|open|close|bend|straighten|move|greifen|gehen|laufen|heben|benutzen|belasten|stehen|halten|tragen|schreiben|aufschrauben|oeffnen|schliessen|beugen|strecken|bewegen|serrer|saisir|marcher|lever|utiliser|appuyer|tenir|porter|ouvrir|fermer|plier|bouger|stringere|afferrare|camminare|sollevare|usare|appoggiare|reggere|portare|aprire|chiudere|piegare|muovere|agarrar|apretar|caminar|levantar|usar|apoyar|sostener|llevar|abrir|cerrar|doblar|mover)";
const CANNOT =
  "(?:can't|cant|cannot|can not|unable to|not able to|couldn't|kann|kannst|konnte|nicht mehr|ne peux|ne peut|impossible de|non riesco|non posso|non riesce|no puedo|no puede|no logro)";
const LOST_RE = new RegExp(
  `\\b${CANNOT}\\b(?:\\s+[\\w']+){0,4}?\\s+${LOST_VERB}\\w*|\\b${CANNOT}\\b[^.,;]{0,40}?\\bnicht\\b[^.,;]{0,20}?${LOST_VERB}\\w*|\\bkann\\b[^.,;]{0,40}\\bnicht\\s+${LOST_VERB}\\w*|\\b(?:loss of function|weak grip|no grip|kein griff|keine kraft)\\b`,
);

export function functionLost(input: Pick<LastingInput, "said" | "functionLost">): boolean {
  if ((input.functionLost ?? []).some((f) => f.trim())) return true;
  return LOST_RE.test(fold(input.said));
}

const INJURY_RE =
  /\b(?:squeez\w*|crush\w*|fell|fall|fallen|hit|struck|sprain\w*|twist\w*|bang\w*|knock\w*|jam\w*|bump\w*|slammed|accident|injur\w*|trauma\w*|broke\w*|fractur\w*|gequetscht\w*|geklemmt|eingeklemmt|gestuerzt|sturz|geschlagen|gestossen|angestossen|verstaucht\w*|umgeknickt|verletz\w*|unfall|geprellt|prellung|ecras\w*|coinc\w*|chute|tombe\w*|entorse|blessure|choc|coup|schiacciat\w*|cadut\w*|caduta|distorsione|botta|colpo|infortunio|trauma|aplast\w*|caida|cai|esguince|golpe\w*|lesion|torc\w*|machac\w*)\b/;
const STILL_BAD_RE =
  /\b(?:not|isn't|isnt|aren't|hasn't|hasnt|no|nicht|kein\w*|pas|non|ne)\s+(?:\w+\s+){0,2}?(?:improv\w*|better|gone|healed|healing|besser\w*|besserung|mieux|amelior\w*|migliora\w*|meglio|mejora\w*|mejor)\b|\b(?:still|unchanged|same|worse|persist\w*|ongoing|immer noch|unveraendert|gleich|schlimmer|toujours|inchange\w*|ancora|invariato|peggio|sigue|igual|peor)\b/;

export function injuryNotImproving(input: Pick<LastingInput, "said" | "mechanism">): boolean {
  const text = fold(`${input.mechanism ?? ""}\n${input.said}`);
  return INJURY_RE.test(text) && STILL_BAD_RE.test(fold(input.said));
}

/** True when this floor applies. */
export function lastingFloorApplies(input: LastingInput): boolean {
  return lastedTwoWeeks(input) && (functionLost(input) || injuryNotImproving(input));
}

/** The urgency, raised to at least "soon" when the floor applies. Never lowered. */
export function applyLastingFloor(urgency: Urgency, input: LastingInput): Urgency {
  return lastingFloorApplies(input) ? maxUrgency(urgency, "soon") : urgency;
}

export const LASTING_NEXT_STEP: Record<Lang, string> = {
  en: "Book a visit with a GP or a specialist in the next few days; do not wait for your next routine appointment.",
  de: "Vereinbaren Sie in den nächsten Tagen einen Termin bei Ihrer Hausärztin, Ihrem Hausarzt oder einer Fachperson; warten Sie nicht auf den nächsten Routinetermin.",
  fr: "Prenez rendez-vous dans les prochains jours chez votre médecin généraliste ou un spécialiste; n'attendez pas votre prochain rendez-vous de routine.",
  it: "Prenoti nei prossimi giorni una visita dal medico di famiglia o da uno specialista; non aspetti il prossimo appuntamento di routine.",
  es: "Pida cita en los próximos días con su médico de cabecera o un especialista; no espere a su próxima cita de rutina.",
};

const SEES_DOCTOR_RE =
  /\b(?:gp|doctor|physician|specialist|surgeon|clinic|hausarzt|hausaerzt\w*|arzt|aerzt\w*|fachperson|fachar\w*|medecin|specialiste|medico|especialista|medico)\b/;

/** Whether the model's own next step already sends the person to a doctor. */
export const namesDoctor = (step: string) => SEES_DOCTOR_RE.test(fold(step));

/** The timing every lasting-problem next step carries, in the person's language. */
export const LASTING_TIMING: Record<Lang, string> = {
  en: "in the next few days",
  de: "in den nächsten Tagen",
  fr: "dans les prochains jours",
  it: "nei prossimi giorni",
  es: "en los próximos días",
};

/**
 * The next step when the lasting floor holds at "soon": the fixed step when the
 * model's own does not send the person to a doctor (or the model said
 * "routine"), else the model's step with the timing appended when it lacks it.
 */
export function lastingNextStep(modelStep: string, modelUrgency: Urgency, locale: Lang): string {
  if (modelUrgency === "routine" || !namesDoctor(modelStep)) return LASTING_NEXT_STEP[locale];
  const timing = LASTING_TIMING[locale];
  if (fold(modelStep).includes(fold(timing))) return modelStep;
  const base = modelStep.trim().replace(/[.!\s]+$/, "");
  return `${base} ${timing}.`;
}
