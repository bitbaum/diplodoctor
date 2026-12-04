import {
  TtlCache,
  cacheKey,
  fallbackMapUrl,
  overpassQuery,
  byFit,
  parseOverpass,
  roundCoord,
  type CareRequest,
  type CareResult,
} from "./care";

/**
 * The outbound half of Find care: geocode a postcode or city, then ask
 * OpenStreetMap's Overpass for places. Free services only, no key.
 *
 * Overpass is a shared public service and often busy, so we try several public
 * servers in turn (never in parallel), remember a failing one for a few
 * minutes, ask once per area (all kinds of care in one query, filtered here),
 * keep the answer for a day, and serve an old answer rather than none. Every
 * call uses ROUNDED coordinates and nothing here logs a coordinate, a
 * postcode or a query: only the server host that answered and a count.
 */
const UA = "diplodoctor (+https://diplodoctor.orangecat.ch)";
const HOUR = 60 * 60_000;
const ENDPOINT_TIMEOUT_MS = 10_000;
const DEADLINE_MS = 30_000;
const TRY_GAP_MS = 400;
const COOLDOWN_MS = 5 * 60_000;
const GEOCODE_TIMEOUT_MS = 8_000;

/** Public Overpass servers, in the order we try them. Checked 4 Dec 2026. */
export const OVERPASS_ENDPOINTS = [
  "https://overpass.osm.ch/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
] as const;

type Found = CareResult["places"];
const areas = new TtlCache<Found>(300, 24 * HOUR);
const geocodes = new TtlCache<{ lat: number; lon: number; label?: string } | null>(500, 24 * HOUR);
const inflight = new Map<string, Promise<Found>>();
const cooling = new Map<string, number>();

/** Forget cached answers and failing servers. For tests. */
export function resetCareState(): void {
  inflight.clear();
  cooling.clear();
}

export type CareError = "not_found" | "unavailable";
export type CareOutcome =
  | { ok: true; result: CareResult; cached: boolean }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "unavailable"; fallback: { mapUrl: string } };

type Deps = {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** fetch with its own timeout (a timer we own, so it also works under fake timers). */
async function timedFetch(url: string, init: RequestInit, ms: number, deps: Deps) {
  const f = deps.fetchImpl ?? fetch;
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctl.abort();
      reject(new Error("timeout"));
    }, ms);
  });
  try {
    return await Promise.race([
      f(url, {
        ...init,
        headers: { "user-agent": UA, ...init.headers },
        signal: deps.signal ? AbortSignal.any([deps.signal, ctl.signal]) : ctl.signal,
      }),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function getJson(url: string, deps: Deps): Promise<unknown> {
  const res = await timedFetch(
    url,
    { headers: { accept: "application/json" } },
    GEOCODE_TIMEOUT_MS,
    deps,
  );
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return res.json();
}

/**
 * Overpass JSON, even when a mirror wraps it in HTML. An error page, or an
 * answer whose remark says the query failed, is an error: try the next server.
 */
export function parseOverpassBody(text: string): { elements: unknown[] } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    const a = text.indexOf("{");
    const b = text.lastIndexOf("}");
    if (a < 0 || b <= a) throw new Error("not json");
    json = JSON.parse(text.slice(a, b + 1));
  }
  const o = json as { elements?: unknown; remark?: unknown } | null;
  if (!o || !Array.isArray(o.elements)) throw new Error("no elements");
  if (typeof o.remark === "string" && /runtime error|timed out|out of memory/i.test(o.remark))
    throw new Error("remark");
  return { elements: o.elements };
}

async function askServer(
  endpoint: string,
  body: string,
  ms: number,
  deps: Deps,
): Promise<{ elements: unknown[] }> {
  const res = await timedFetch(
    endpoint,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body,
    },
    ms,
    deps,
  );
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return parseOverpassBody(await res.text());
}

/** Try the servers in turn until one gives a usable answer, within one deadline. */
async function overpassBroad(
  origin: { lat: number; lon: number },
  radius: number,
  deps: Deps,
): Promise<Found> {
  const sleep = deps.sleep ?? defaultSleep;
  const body = `data=${encodeURIComponent(overpassQuery(origin.lat, origin.lon, radius))}`;
  const now = Date.now();
  let order: string[] = OVERPASS_ENDPOINTS.filter((e) => (cooling.get(e) ?? 0) <= now);
  // Everything is cooling: probe the one that has waited longest, once.
  if (order.length === 0)
    order = [[...OVERPASS_ENDPOINTS].sort((a, b) => cooling.get(a)! - cooling.get(b)!)[0]!];
  const started = Date.now();
  let tried = 0;
  for (const endpoint of order) {
    const left = DEADLINE_MS - (Date.now() - started);
    if (left <= 0) break;
    if (tried++ > 0) await sleep(TRY_GAP_MS);
    const host = new URL(endpoint).host;
    try {
      const { elements } = await askServer(
        endpoint,
        body,
        Math.min(ENDPOINT_TIMEOUT_MS, left),
        deps,
      );
      const places = parseOverpass({ elements }, origin);
      console.warn(`[care] ${host} answered, ${places.length} places`);
      return places;
    } catch {
      cooling.set(endpoint, Date.now() + COOLDOWN_MS);
      console.warn(`[care] ${host} did not answer`);
    }
  }
  throw new Error("unavailable");
}

/** One upstream request per area at a time: callers for the same area share it. */
function coalesced(key: string, run: () => Promise<Found>): Promise<Found> {
  let p = inflight.get(key);
  if (!p) {
    p = run().finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

/** Wait for a shared promise, but give up as soon as THIS caller goes away. */
function untilAborted<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(new Error("aborted"));
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    p.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

// Nominatim: one request a second. Serialised through a promise chain.
let nominatimTurn: Promise<void> = Promise.resolve();
let lastNominatim = 0;
function nominatimSlot(deps: Deps): Promise<void> {
  const sleep = deps.sleep ?? defaultSleep;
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
  const unavailable = (): CareOutcome => ({
    ok: false,
    error: "unavailable",
    fallback: { mapUrl: fallbackMapUrl(req) },
  });
  try {
    let origin: CareResult["origin"];
    if (req.lat !== undefined && req.lon !== undefined) {
      origin = { lat: roundCoord(req.lat), lon: roundCoord(req.lon) };
    } else {
      const g = await geocode(req.q!, deps);
      if (!g) return { ok: false, error: "not_found" };
      origin = g;
    }
    const key = cacheKey(origin.lat, origin.lon, req.radius);
    const pick = (all: Found) =>
      (req.specialty
        ? all.filter((p) => p.specialty === req.specialty).toSorted(byFit)
        : all
      ).slice(0, 40);
    const cached = areas.get(key);
    if (cached) return { ok: true, result: { origin, places: pick(cached) }, cached: true };

    try {
      const all = await untilAborted(
        coalesced(key, () => overpassBroad(origin, req.radius, deps)),
        deps.signal,
      );
      areas.set(key, all);
      return { ok: true, result: { origin, places: pick(all) }, cached: false };
    } catch {
      // Better an old answer than none.
      const stale = areas.getStale(key);
      if (stale) {
        console.warn("[care] all servers failed, serving an older answer");
        return { ok: true, result: { origin, places: pick(stale) }, cached: true };
      }
      return unavailable();
    }
  } catch {
    return unavailable();
  }
}
