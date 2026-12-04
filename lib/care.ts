import { z } from "zod";

/**
 * Find care: doctors, clinics, hospitals and pharmacies near a point, from
 * OpenStreetMap (Overpass) and a free geocoder. Everything pure lives here, so
 * it is testable without a network; the calls are in lib/care-server.ts.
 *
 * PRIVACY. A position is health-adjacent data. Coordinates are rounded to two
 * decimals (about 1 km) before ANY outbound call, the cache is keyed on the
 * rounded value, and nothing here or in the route logs a coordinate or a
 * query, only counts.
 */
export const SPECIALTIES = ["gp", "hand", "emergency", "pharmacy", "other"] as const;
export type Specialty = (typeof SPECIALTIES)[number];

export const RADII_KM = [2, 5, 15, 30] as const;
export type RadiusKm = (typeof RADII_KM)[number];

export const CareRequestSchema = z
  .object({
    lat: z.number().min(-90).max(90).optional(),
    lon: z.number().min(-180).max(180).optional(),
    /** A postcode or city, when no position is given. */
    q: z.string().trim().min(2).max(80).optional(),
    specialty: z.enum(SPECIALTIES).optional(),
    radius: z
      .union([z.literal(2), z.literal(5), z.literal(15), z.literal(30)])
      .optional()
      .default(5),
  })
  .refine((r) => (r.lat !== undefined && r.lon !== undefined) || r.q !== undefined);
export type CareRequest = z.output<typeof CareRequestSchema>;

export type Place = {
  id: string;
  name: string;
  specialty: Specialty;
  /** The raw healthcare:speciality values, for display. */
  specialities: string[];
  distanceKm: number;
  lat: number;
  lon: number;
  address?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
};

export type CareResult = {
  origin: { lat: number; lon: number; label?: string };
  places: Place[];
};

/** About one kilometre: enough to find a doctor, too coarse to find a person. */
export function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Great-circle distance in km (haversine). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * Generous on purpose: one query serves every kind of care and pharmacies
 * outnumber doctors, so a small limit cut doctors off. We filter by specialty,
 * sort by distance and cut to the page size locally.
 */
export const OVERPASS_LIMIT = 800;

export function overpassQuery(lat: number, lon: number, radiusKm: number): string {
  const around = `(around:${Math.round(radiusKm * 1000)},${roundCoord(lat)},${roundCoord(lon)})`;
  return [
    "[out:json][timeout:20];",
    "(",
    `nwr${around}["healthcare"~"^(doctor|clinic|hospital|pharmacy)$"];`,
    `nwr${around}["amenity"~"^(doctors|clinic|hospital|pharmacy)$"];`,
    ");",
    `out center tags ${OVERPASS_LIMIT};`,
  ].join("\n");
}

type Tags = Record<string, string | undefined>;

const EMERGENCY_WORDS = /emergency|notfall/i;

/** Tag values (one `;`-separated token at a time) that make a doctor a GP. */
const GP_TAGS =
  /^(general|general_practice|general_practitioner|family_medicine|internal|internal_medicine|gp)$/;
/** Tag tokens for hand and bones; dermatology, neurosurgery and radiology never count. */
const HAND_TAGS = /hand|orthop|trauma|musculo|sport/;
const NOT_HAND_TAGS = /derma|neuro|radio/;
/** Lowercase and spell umlauts out (ä/ö/ü/ß to ae/oe/ue/ss), so patterns need one spelling. */
export function foldName(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
/** Names that point at hand and bones when nothing is tagged (folded form). */
const HAND_NAME = /hand|ortho|sport|unfall|trauma/;
const NOT_HAND_NAME = /derma|neuro|radio|haut/;
/** Physio and therapy-only centres are not hand and bones unless tagged so (folded form). */
const THERAPY_ONLY_NAME =
  /physio|ergotherap|therapiezentrum|therapy cent(?:er|re)|\btherapie\b|\btherapy\b/;
/** Untagged "doctors" with these in the name are not general practitioners (folded form). */
const NOT_GP_NAME =
  /augen|\beye|laser|fuss|foot|podo|psych|\btcm\b|chinese|chinesisch|dental|zahn|derma|haut|radio|neuro|physio|ergotherap|\bhno\b|\bent\b|otorhino|aesthet|asthet|beauty|cosmetic|schoenheit|schonheit|kinder|paediatr|pediatr/;
const PAEDIATRIC_NAME = /kinder|paediatr|pediatr/;
const PAEDIATRIC_TAGS = /paediatr|pediatr/;

/**
 * Which of our five filters a mapped place falls under. `wanted` only matters
 * for paediatrics: children's doctors are kept out of "GP" unless the person
 * asked for them.
 */
export function specialtyOf(tags: Tags, wanted?: Specialty | "paediatrics"): Specialty {
  const kind = tags.healthcare ?? tags.amenity ?? "";
  const spec = (tags["healthcare:speciality"] ?? "").toLowerCase();
  const tokens = spec
    .split(";")
    .map((t) => t.trim().replace(/[\s-]+/g, "_"))
    .filter(Boolean);
  const name = foldName(tags.name ?? "");
  const isDoctor = kind === "doctor" || tags.amenity === "doctors";
  if (kind === "pharmacy" || tags.amenity === "pharmacy") return "pharmacy";
  if (kind === "hospital" || tags.amenity === "hospital" || tags.emergency === "yes")
    return "emergency";
  if (EMERGENCY_WORDS.test(spec)) return "emergency";
  if (tokens.some((t) => HAND_TAGS.test(t) && !NOT_HAND_TAGS.test(t))) return "hand";
  if (tokens.some((t) => GP_TAGS.test(t))) return "gp";
  if (tokens.some((t) => PAEDIATRIC_TAGS.test(t))) return wanted === "paediatrics" ? "gp" : "other";
  if (tokens.length === 0 && isDoctor) {
    if (HAND_NAME.test(name) && !NOT_HAND_NAME.test(name) && !THERAPY_ONLY_NAME.test(name))
      return "hand";
    if (PAEDIATRIC_NAME.test(name) && wanted === "paediatrics") return "gp";
    if (NOT_GP_NAME.test(name) || THERAPY_ONLY_NAME.test(name)) return "other";
    // An untagged doctor's practice is, in practice, a GP.
    return "gp";
  }
  return "other";
}

function address(tags: Tags): string | undefined {
  const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
  const city = [tags["addr:postcode"], tags["addr:city"]].filter(Boolean).join(" ");
  return [street, city].filter(Boolean).join(", ") || undefined;
}

/** Only a plain http(s) address is a website; anything else is dropped. */
export function safeWebsite(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  const withScheme = /^https?:\/\//i.test(value)
    ? value
    : /^[\w.-]+\.[a-z]{2,}/i.test(value)
      ? `https://${value}`
      : "";
  try {
    const url = new URL(withScheme);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** A phone number reduced to what `tel:` accepts, or undefined. */
export function safePhone(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const first = raw.split(";")[0]!.trim();
  const clean = first.replace(/[^\d+]/g, "");
  return clean.replace(/\D/g, "").length >= 6 ? clean : undefined;
}

type Element = {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Tags;
};

/**
 * Overpass JSON as places, nearest first. Elements without a name or a
 * position are dropped: a pin nobody can recognise helps no one.
 */
export function parseOverpass(
  json: unknown,
  origin: { lat: number; lon: number },
  specialty?: Specialty,
): Place[] {
  const elements = (json as { elements?: Element[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!name || typeof lat !== "number" || typeof lon !== "number") continue;
    const kind = specialtyOf(tags);
    if (specialty && kind !== specialty) continue;
    const id = `${el.type ?? "n"}${el.id ?? `${lat},${lon}`}`;
    if (seen.has(id)) continue;
    seen.add(id);
    places.push({
      id,
      name: name.slice(0, 160),
      specialty: kind,
      specialities: (tags["healthcare:speciality"] ?? "")
        .split(";")
        .map((s) => s.trim().replace(/_/g, " "))
        .filter(Boolean)
        .slice(0, 4),
      distanceKm: Math.round(distanceKm(origin, { lat, lon }) * 10) / 10,
      lat,
      lon,
      address: address(tags),
      phone: safePhone(tags.phone ?? tags["contact:phone"]),
      website: safeWebsite(tags.website ?? tags["contact:website"]),
      openingHours: tags.opening_hours?.slice(0, 200),
    });
  }
  return places.toSorted((a, b) => a.distanceKm - b.distanceKm || a.name.localeCompare(b.name));
}

/** A small in-memory LRU with a time limit: the same area is asked for again and again. */
export class TtlCache<V> {
  private map = new Map<string, { at: number; value: V }>();
  constructor(
    private max: number,
    private ttlMs: number,
    private now: () => number = () => Date.now(),
  ) {}
  get(key: string): V | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    // Expired entries stay (the LRU bound removes them): getStale can still serve them.
    if (this.now() - hit.at > this.ttlMs) return undefined;
    // Re-insert so the most recently used sits last.
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }
  /** The entry even when it has expired: for "better old than nothing" when upstream is down. */
  getStale(key: string): V | undefined {
    return this.map.get(key)?.value;
  }
  set(key: string, value: V): void {
    this.map.delete(key);
    this.map.set(key, { at: this.now(), value });
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value as string);
  }
  get size(): number {
    return this.map.size;
  }
}

export function cacheKey(lat: number, lon: number, radius: number, specialty?: Specialty): string {
  return `${roundCoord(lat)},${roundCoord(lon)}|${radius}|${specialty ?? "*"}`;
}

export const INSURANCE_MODELS = ["standard", "family_doctor", "hmo", "telmed"] as const;
export type InsuranceModel = (typeof INSURANCE_MODELS)[number];

/**
 * The message key for the insurance hint shown above every result list: the
 * model-specific one when the profile has a model that needs a step first, the
 * generic one otherwise.
 */
export function insuranceHintKey(
  model: InsuranceModel | undefined,
): "hintGp" | "hintTelmed" | "hintGeneric" {
  if (model === "family_doctor" || model === "hmo") return "hintGp";
  if (model === "telmed") return "hintTelmed";
  return "hintGeneric";
}

/** The specialty a symptom's body part points to, for a prefiltered search. */
export function specialtyForSymptom(bodyPart: string | undefined, urgency: string): Specialty {
  if (urgency === "emergency") return "emergency";
  if (
    bodyPart &&
    /\b(hand|finger|thumb|wrist|knee|ankle|foot|toe|shoulder|elbow|hip|bone|joint)\b|hand|finger|daumen|handgelenk|knie|schulter|ellbogen|doigt|main\b|poignet|genou|epaule|dito|mano|polso|ginocchio|spalla|dedo|muñeca|rodilla|hombro/i.test(
      bodyPart,
    )
  )
    return "hand";
  return "gp";
}

export function isSpecialty(v: string | null | undefined): v is Specialty {
  return (SPECIALTIES as readonly string[]).includes(v ?? "");
}

/** OpenStreetMap's own map and directions links, and a geo: link for phones. */
export function directionsHref(p: Pick<Place, "lat" | "lon">): string {
  return `https://www.openstreetmap.org/directions?route=%3B${p.lat}%2C${p.lon}`;
}
export function mapHref(p: Pick<Place, "lat" | "lon">): string {
  return `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=17/${p.lat}/${p.lon}`;
}

const OSM = "https://www.openstreetmap.org";
const SEARCH_WORD: Record<Specialty, string> = {
  gp: "doctor",
  hand: "orthopaedics",
  emergency: "hospital",
  pharmacy: "pharmacy",
  other: "clinic",
};

/**
 * The link we hand over when no map server answers: OpenStreetMap's own search
 * for what was typed, or its map at the rounded position. Built from the
 * request only, so the person can still act.
 */
export function fallbackMapUrl(req: {
  lat?: number;
  lon?: number;
  q?: string;
  specialty?: Specialty;
}): string {
  if (req.lat !== undefined && req.lon !== undefined) {
    const lat = roundCoord(req.lat);
    const lon = roundCoord(req.lon);
    return `${OSM}/?mlat=${lat}&mlon=${lon}#map=14/${lat}/${lon}`;
  }
  const word = SEARCH_WORD[req.specialty ?? "gp"];
  return `${OSM}/search?query=${encodeURIComponent(`${word} near ${(req.q ?? "").trim()}`)}`;
}

/** Only an OpenStreetMap address is trusted as the fallback link. */
export function isOsmUrl(u: unknown): u is string {
  return typeof u === "string" && u.startsWith(`${OSM}/`);
}
