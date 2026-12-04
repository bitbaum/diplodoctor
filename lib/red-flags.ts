import type { Urgency } from "./health-item";

/**
 * Warning signs, found by rules and not by a model, in English and German.
 *
 * The model reads a symptom and says how soon it should be seen; this file is
 * the floor under that answer. Urgency is the higher of the two, so a rule can
 * only raise it, never lower it, and a model that misses "my finger is cold
 * and numb" does not get the last word.
 *
 * "present" is three-valued: true (said), false (said it is NOT so: "isn't
 * hot", "no numbness") and null (not mentioned). A person who writes "it isn't
 * hot or inflamed" has told us something, and must not be flagged for it.
 */
export type FlagState = { key: string; present: boolean | null };

type Flag = {
  key: string;
  /** Words that name the sign; a negation just before them cancels the match. */
  terms: RegExp[];
  /** Whole phrases that already say it (or its absence), so are not negation-checked. */
  phrases?: RegExp[];
  /** What this sign alone means. */
  alone: Urgency;
};

const COLD_NOT =
  "(?!\\s+(?:pack|packs|water|compress|compresses|weather|shower|sore|sores|virus|symptoms|medicine|remedy|spray))";

export const FLAGS: readonly Flag[] = [
  {
    key: "numbness",
    terms: [
      /\bnumb(?:ness)?\b/i,
      /\btingl(?:e|es|ing)\b/i,
      /\bpins and needles\b/i,
      /\bprickl(?:e|es|ing)\b/i,
      /\btaub(?:heit|e|en)?\b/i,
      /\bkribbel(?:n|t|ig)\b/i,
      /\bameisenlaufen\b/i,
      /\bgefuehllos\b/i,
    ],
    phrases: [
      /\b(?:no|lost(?: all)?|loss of) (?:feeling|sensation)\b/i,
      /\b(?:can(?:no|')t|cannot|unable to) feel\b/i,
      /\bkein gefuehl\b/i,
      /\bnichts mehr (?:spueren|fuehlen)\b/i,
    ],
    alone: "soon",
  },
  {
    key: "colour",
    terms: [
      new RegExp(`\\bcold\\b${COLD_NOT}`, "i"),
      /\b(?:pale|bluish|purple|purplish|grey|gray|discolou?red)\b/i,
      /\b(?:turn(?:ed|s|ing)?|went|goes|gone|became|become|becomes|got|gets) (?:white|blue|black|purple|grey|gray)\b/i,
      /\b(?:white|blue|black) (?:finger|fingers|fingertip|toe|toes|hand|nail|skin)\b/i,
      /\bcolou?r change\b/i,
      /\bkalt(?:e[rnms]?)?\b/i,
      /\b(?:blass|blaeulich|violett|verfaerbt|verfaerbung)\b/i,
      /\b(?:weiss|weiss|blau|schwarz)e?[rnms]? (?:finger|zeh|hand|nagel|haut)\b/i,
    ],
    alone: "soon",
  },
  {
    key: "wound",
    terms: [
      /\bopen wound\b/i,
      /\bwound\b/i,
      /\bbleed(?:ing|s)?\b/i,
      /\blaceration\b/i,
      /\bgash\b/i,
      /\boffene wunde\b/i,
      /\bblutet\b/i,
      /\bblutung\b/i,
      /\bblutend\b/i,
      /\bplatzwunde\b/i,
      /\bschnittwunde\b/i,
    ],
    phrases: [
      /\bbone (?:is )?(?:sticking out|visible|showing)\b/i,
      /\bknochen (?:ist )?sichtbar\b/i,
    ],
    alone: "soon",
  },
  {
    key: "deformity",
    terms: [
      /\bdeform(?:ed|ity)\b/i,
      /\bcrooked\b/i,
      /\bmisshapen\b/i,
      /\bdislocat(?:ed|ion)\b/i,
      /\bout of place\b/i,
      /\bverformt\b/i,
      /\bfehlstellung\b/i,
      /\bschief\b/i,
      /\bkrumm\b/i,
      /\b(?:verrenkt|ausgerenkt|luxiert)\b/i,
    ],
    alone: "soon",
  },
  {
    key: "fever_swelling",
    terms: [
      /\bfever(?:ish)?\b/i,
      /\bchills\b/i,
      /\bhot\b/i,
      /\bwarm to the touch\b/i,
      /\binflam(?:ed|mation)\b/i,
      /\bred(?:ness)?\b/i,
      /\b(?:pus|infected|infection)\b/i,
      /\bfieber\b/i,
      /\bschuettelfrost\b/i,
      /\b(?:heiss|ueberwaermt)\b/i,
      /\b(?:geroetet|roetung|entzuendet|entzuendung|eiter|eitrig|infiziert)\b/i,
    ],
    alone: "soon",
  },
  {
    key: "severe_pain",
    terms: [
      /\b(?:severe|unbearable|excruciating|agonising|agonizing|intense|terrible)\b/i,
      /\bworst pain\b/i,
      /\bunertraeglich\w*/i,
      /\b(?:furchtbar|hoellisch|heftig|staerkste)e?[rnms]?\b/i,
    ],
    alone: "soon",
  },
  {
    key: "cannot_move",
    terms: [/\bparalys(?:ed|is)\b/i, /\bparalyz(?:ed)\b/i, /\bgelaehmt\b/i],
    phrases: [
      /\b(?:can(?:no|')t|cannot|can not|unable to|not able to) (?:\w+ ){0,3}?(?:move|bend|straighten)\b(?: \w+){0,4}? (?:at all|completely|whatsoever)\b/i,
      /\b(?:gar nicht|ueberhaupt nicht|nicht mehr) (?:\w+ ){0,3}?bewegen\b/i,
      /\bkann (?:\w+ ){0,4}?(?:gar nicht|ueberhaupt nicht) bewegen\b/i,
    ],
    alone: "soon",
  },
  {
    key: "chest_pain",
    terms: [
      /\bchest pain\b/i,
      /\bpain in (?:my |the )?chest\b/i,
      /\bchest (?:tightness|pressure)\b/i,
      /\btight chest\b/i,
      /\bbrustschmerz(?:en)?\b/i,
      /\bschmerzen in der brust\b/i,
      /\bbrustenge\b/i,
      /\bengegefuehl\b/i,
      /\bdruck auf der brust\b/i,
    ],
    alone: "emergency",
  },
  {
    key: "breathing",
    terms: [
      /\bshort(?:ness)? of breath\b/i,
      /\b(?:trouble|difficulty) breathing\b/i,
      /\bstruggling to breathe\b/i,
      /\batemnot\b/i,
      /\bluftnot\b/i,
      /\bkurzatmig\b/i,
    ],
    phrases: [
      /\b(?:can(?:no|')t|cannot|can not|unable to) (?:\w+ ){0,2}?breathe\b/i,
      /\b(?:keine|kaum) luft\b/i,
      /\bnicht (?:richtig )?atmen\b/i,
    ],
    alone: "emergency",
  },
  {
    key: "stroke",
    terms: [
      /\b(?:a |the )?stroke\b(?= (?:symptoms|signs))/i,
      /\bfac(?:e|ial) droop(?:ing|s)?\b/i,
      /\bdrooping (?:face|mouth)\b/i,
      /\bslurred speech\b/i,
      /\bschlaganfall\b/i,
      /\bhaengender mundwinkel\b/i,
      /\bsprachstoerung(?:en)?\b/i,
      /\b(?:verwaschene|undeutliche) sprache\b/i,
    ],
    phrases: [
      /\b(?:had|having|think i(?:'m| am) having|might be having|possible|signs of|sign of) (?:a )?stroke\b/i,
      /\b(?:arm|face|leg) (?:suddenly )?(?:weak|weakness|drooping)\b/i,
      /\bsudden (?:weakness|numbness|confusion) (?:on|in) (?:one|my left|my right)\b/i,
      /\b(?:can(?:no|')t|cannot) (?:\w+ ){0,2}?(?:speak|talk)\b/i,
    ],
    alone: "emergency",
  },
];

const RANK: Record<Urgency, number> = { routine: 0, soon: 1, emergency: 2 };
export const maxUrgency = (a: Urgency, b: Urgency): Urgency => (RANK[b] > RANK[a] ? b : a);

/** Breaks where a negation stops reaching: punctuation, "but", or a new clause after "and". */
const CLAUSE_BREAK =
  /[.,;:!?\n()]|\b(?:but|however|aber|jedoch|sondern)\b|\b(?:and|und)\s+(?:my|the|it|i|there|this|ich|es|mein\w*|der|die|das)\b/gi;
const NEGATOR =
  /\b(?:no|not|isn'?t|isnt|aren'?t|wasn'?t|weren'?t|hasn'?t|haven'?t|doesn'?t|don'?t|didn'?t|without|never|nor|neither|nothing|none|kein\w*|nicht|ohne|nie|niemals|weder|nichts)\b/i;
const WINDOW_WORDS = 4;

/** Whether the words just before `index`, inside its own clause, deny it. */
function negatedAt(text: string, index: number): boolean {
  const before = text.slice(0, index);
  let start = 0;
  for (const m of before.matchAll(CLAUSE_BREAK)) start = m.index + m[0].length;
  const words = before.slice(start).trim().split(/\s+/).filter(Boolean);
  return NEGATOR.test(words.slice(-WINDOW_WORDS).join(" "));
}

function stateOf(flag: Flag, text: string): boolean | null {
  let said = false;
  let denied = false;
  for (const re of flag.terms) {
    for (const m of text.matchAll(new RegExp(re.source, "gi"))) {
      if (negatedAt(text, m.index)) denied = true;
      else said = true;
    }
  }
  for (const re of flag.phrases ?? []) {
    if (re.test(text)) said = true;
  }
  return said ? true : denied ? false : null;
}

/** Lower-case with umlauts and ß spelled out (Swiss spelling has none), so the patterns need no Unicode word edges. */
const fold = (text: string) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");

/** Every flag, as said, denied or not mentioned. */
export function findRedFlags(text: string): FlagState[] {
  const t = fold(text);
  return FLAGS.map((f) => ({ key: f.key, present: stateOf(f, t) }));
}

/**
 * Both readings together: a sign is present if either one says so, absent if
 * one denies it and none says it, otherwise not mentioned.
 */
export function mergeFlags(a: FlagState[], b: FlagState[]): FlagState[] {
  const keys = [...new Set([...a, ...b].map((f) => f.key))];
  return keys.map((key) => {
    const states = [...a, ...b].filter((f) => f.key === key).map((f) => f.present);
    return {
      key,
      present: states.includes(true) ? true : states.includes(false) ? false : null,
    };
  });
}

/**
 * What the signs that are present call for. Any one is "soon". Chest pain,
 * trouble breathing and stroke signs are an emergency alone; a numb finger
 * that is also cold or discoloured is one too: the blood may not be reaching it.
 */
export function urgencyFloor(flags: FlagState[]): Urgency {
  const on = new Set(flags.filter((f) => f.present === true).map((f) => f.key));
  let urgency: Urgency = "routine";
  for (const f of FLAGS) if (on.has(f.key)) urgency = maxUrgency(urgency, f.alone);
  if (on.has("numbness") && on.has("colour")) urgency = "emergency";
  return urgency;
}

/** The urgency the model gave, raised if the rules say so. Never lowered. */
export function applyFloor(modelUrgency: Urgency, flags: FlagState[]): Urgency {
  return maxUrgency(modelUrgency, urgencyFloor(flags));
}
