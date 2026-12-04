import {
  TtlCache,
  cacheKey,
  overpassQuery,
  parseOverpass,
  roundCoord,
  type CareRequest,
  type CareResult,
} from "./care";

/**
 * The outbound half of Find care: geocode a postcode or city, then ask
 * OpenStreetMap's Overpass for places. Free services only, no key. Every call
 * is made with ROUNDED coordinates, answers are cached for an hour, and the
 * geocoder is asked at most once a second (Nominatim's usage policy). Nothing
 * here logs a coordinate or a query.
 */
const UA = "diplodoctor (+https://diplodoctor.orangecat.ch)";
const TIMEOUT_MS = 15_000;
const HOUR = 60 * 60_000;

const places = new TtlCache<CareResult["places"]>(300, HOUR);
const geocodes = new TtlCache<{ lat: number; lon: number; label?: string } | null>(500, 24 * HOUR);

export type CareError = "not_found" | "unavailable";
export type CareOutcome =
  { ok: true; result: CareResult; cached: boolean } | { ok: false; error: CareError };

type Deps = {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  sleep?: (ms: number) => Promise<void>;
};

async function getJson(url: string, deps: Deps, init?: RequestInit): Promise<unknown> {
  const f = deps.fetchImpl ?? fetch;
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const res = await f(url, {
    ...init,
    headers: { "user-agent": UA, accept: "application/json", ...init?.headers },
    signal: deps.signal ? AbortSignal.any([deps.signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return res.json();
}

// Nominatim: one request a second. Serialised through a promise chain.
let nominatimTurn: Promise<void> = Promise.resolve();
let lastNominatim = 0;
function nominatimSlot(deps: Deps): Promise<void> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const turn = nominatimTurn.then(async () => {
    const wait = lastNominatim + 1_100 - Date.now();
    if (wait > 0) await sleep(wait);
    lastNominatim = Date.now();
  });
  nominatimTurn = turn.catch(() => {});
  return turn;
}

export async function geocode(
  q: string,
  deps: Deps = {},
): Promise<{ lat: number; lon: number; label?: string } | null> {
  const key = q.trim().toLowerCase();
  const hit = geocodes.get(key);
  if (hit !== undefined) return hit;
  let found: { lat: number; lon: number; label?: string } | null = null;

  // Switzerland first: the Swiss federal geocoder knows every postcode.
  const swiss = (await getJson(
    `https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&limit=1&sr=4326&searchText=${encodeURIComponent(q)}`,
    deps,
  )) as { results?: { attrs?: { lat?: number; lon?: number; label?: string } }[] };
  const a = swiss.results?.[0]?.attrs;
  if (a && typeof a.lat === "number" && typeof a.lon === "number") {
    found = {
      lat: roundCoord(a.lat),
      lon: roundCoord(a.lon),
      label: a.label?.replace(/<[^>]*>/g, ""),
    };
  } else {
    await nominatimSlot(deps);
    const abroad = (await getJson(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`,
      deps,
    )) as { lat?: string; lon?: string; display_name?: string }[];
    const r = Array.isArray(abroad) ? abroad[0] : undefined;
    if (r && Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)))
      found = {
        lat: roundCoord(Number(r.lat)),
        lon: roundCoord(Number(r.lon)),
        label: r.display_name?.split(",").slice(0, 2).join(","),
      };
  }
  geocodes.set(key, found);
  return found;
}

export async function searchCare(req: CareRequest, deps: Deps = {}): Promise<CareOutcome> {
  try {
    let origin: CareResult["origin"];
    if (req.lat !== undefined && req.lon !== undefined) {
      origin = { lat: roundCoord(req.lat), lon: roundCoord(req.lon) };
    } else {
      const g = await geocode(req.q!, deps);
      if (!g) return { ok: false, error: "not_found" };
      origin = g;
    }
    const key = cacheKey(origin.lat, origin.lon, req.radius, req.specialty);
    const cached = places.get(key);
    if (cached) return { ok: true, result: { origin, places: cached }, cached: true };

    const json = await getJson("https://overpass-api.de/api/interpreter", deps, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(overpassQuery(origin.lat, origin.lon, req.radius))}`,
    });
    const found = parseOverpass(json, origin, req.specialty).slice(0, 40);
    places.set(key, found);
    return { ok: true, result: { origin, places: found }, cached: false };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}
