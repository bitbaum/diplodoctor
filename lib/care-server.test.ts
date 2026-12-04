import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CareRequestSchema, OVERPASS_LIMIT, fallbackMapUrl } from "./care";
import { OVERPASS_ENDPOINTS, parseOverpassBody, resetCareState, searchCare } from "./care-server";

const [A, B] = OVERPASS_ENDPOINTS;

const DATA = {
  elements: [
    {
      type: "node",
      id: 1,
      lat: 47.4,
      lon: 8.5,
      tags: { amenity: "doctors", name: "Practice One" },
    },
    {
      type: "node",
      id: 2,
      lat: 47.41,
      lon: 8.5,
      tags: { amenity: "pharmacy", name: "Pharmacy Two" },
    },
  ],
};

const req = (lat: number, lon: number, extra: object = {}) =>
  CareRequestSchema.parse({ lat, lon, ...extra });
const noSleep = async () => {};

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
function fake(handler: Handler) {
  const urls: string[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    urls.push(String(url));
    return handler(String(url), init);
  }) as unknown as typeof fetch;
  return { fetchImpl, urls };
}

beforeEach(() => resetCareState());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Overpass servers in turn", () => {
  it("asks the Swiss server first, then the French mirror", async () => {
    expect(OVERPASS_ENDPOINTS[0]).toBe("https://overpass.osm.ch/api/interpreter");
    expect(OVERPASS_ENDPOINTS[1]).toBe("https://overpass.openstreetmap.fr/api/interpreter");
    const { fetchImpl, urls } = fake(() => Response.json(DATA));
    await searchCare(req(46.2, 7.2), { fetchImpl, sleep: noSleep });
    expect(urls).toEqual([A]);
  });

  it("asks for a generous limit and still yields doctors listed after 150 pharmacies", async () => {
    const pharmacies = Array.from({ length: 150 }, (_, i) => ({
      type: "node",
      id: 1000 + i,
      lat: 47.37 + i * 0.0001,
      lon: 8.54,
      tags: { amenity: "pharmacy", name: `Pharmacy ${i}` },
    }));
    const doctors = Array.from({ length: 5 }, (_, i) => ({
      type: "node",
      id: 2000 + i,
      lat: 47.38 + i * 0.001,
      lon: 8.54,
      tags: { amenity: "doctors", name: `Doctor ${i}`, "healthcare:speciality": "general" },
    }));
    const { fetchImpl } = fake(() => Response.json({ elements: [...pharmacies, ...doctors] }));
    const all = await searchCare(req(47.37, 8.54, { radius: 5 }), { fetchImpl, sleep: noSleep });
    expect(all.ok && all.result.places).toHaveLength(40);
    resetCareState();
    const gp = await searchCare(req(47.37, 8.54, { radius: 5, specialty: "gp" }), {
      fetchImpl,
      sleep: noSleep,
    });
    expect(gp.ok && gp.result.places.map((p) => p.name)).toEqual(doctors.map((d) => d.tags.name));
    const sent = String(
      (fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]![1].body,
    );
    expect(decodeURIComponent(sent)).toContain(`out center tags ${OVERPASS_LIMIT};`);
    expect(OVERPASS_LIMIT).toBeGreaterThanOrEqual(800);
  });

  it("moves to the next server when the first answers 502", async () => {
    const { fetchImpl, urls } = fake((u) =>
      u === A ? new Response("busy", { status: 502 }) : Response.json(DATA),
    );
    const out = await searchCare(req(46.1, 7.1), { fetchImpl, sleep: noSleep });
    expect(out.ok && out.result.places).toHaveLength(2);
    expect(urls).toEqual([A, B]);
  });

  it("reads JSON that a mirror wrapped in HTML", async () => {
    const wrapped = `<html><body><pre>${JSON.stringify(DATA)}</pre></body></html>`;
    const { fetchImpl } = fake(
      () => new Response(wrapped, { headers: { "content-type": "text/html" } }),
    );
    const out = await searchCare(req(46.2, 7.2), { fetchImpl, sleep: noSleep });
    expect(out.ok && out.result.places.map((p) => p.name)).toEqual([
      "Practice One",
      "Pharmacy Two",
    ]);
  });

  it("treats an HTML error page, or a failed-query remark, as a failure", async () => {
    expect(() => parseOverpassBody("<html><body>Error { no }</body></html>")).toThrow();
    expect(() =>
      parseOverpassBody(JSON.stringify({ elements: [], remark: "runtime error: Query timed out" })),
    ).toThrow();
    const { fetchImpl, urls } = fake((u) =>
      u === A
        ? new Response("<html>Too busy</html>", { status: 200 })
        : u === B
          ? Response.json({ elements: [], remark: "runtime error: out of memory" })
          : Response.json(DATA),
    );
    const out = await searchCare(req(46.3, 7.3), { fetchImpl, sleep: noSleep });
    expect(out.ok).toBe(true);
    expect(urls).toEqual([...OVERPASS_ENDPOINTS].slice(0, 3));
  });

  it("gives up on a server after its own timeout and goes on", async () => {
    vi.useFakeTimers();
    const { fetchImpl, urls } = fake((u, init) =>
      u === A
        ? (new Promise<Response>((_, reject) =>
            init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
          ) as unknown as Response)
        : Response.json(DATA),
    );
    const p = searchCare(req(46.4, 7.4), { fetchImpl, sleep: noSleep });
    await vi.advanceTimersByTimeAsync(9_900);
    expect(urls).toEqual([A]);
    await vi.advanceTimersByTimeAsync(200);
    const out = await p;
    expect(out.ok).toBe(true);
    expect(urls).toEqual([A, B]);
  });

  it("says unavailable with a map link when every server fails", async () => {
    const { fetchImpl, urls } = fake(() => new Response("no", { status: 504 }));
    const out = await searchCare(req(46.51, 7.512, { specialty: "gp" }), {
      fetchImpl,
      sleep: noSleep,
    });
    expect(urls).toEqual([...OVERPASS_ENDPOINTS]);
    expect(out).toEqual({
      ok: false,
      error: "unavailable",
      fallback: { mapUrl: "https://www.openstreetmap.org/?mlat=46.51&mlon=7.51#map=14/46.51/7.51" },
    });
  });

  it("skips a failing server on the next call", async () => {
    const { fetchImpl, urls } = fake((u) =>
      u === A ? new Response("busy", { status: 502 }) : Response.json(DATA),
    );
    await searchCare(req(46.6, 7.6), { fetchImpl, sleep: noSleep });
    urls.length = 0;
    await searchCare(req(46.7, 7.7), { fetchImpl, sleep: noSleep });
    expect(urls).toEqual([B]);
  });

  it("asks once for one area at the same time", async () => {
    const { fetchImpl, urls } = fake(() => Response.json(DATA));
    const [x, y] = await Promise.all([
      searchCare(req(46.8, 7.8), { fetchImpl, sleep: noSleep }),
      searchCare(req(46.8, 7.8, { specialty: "pharmacy" }), { fetchImpl, sleep: noSleep }),
    ]);
    expect(urls).toHaveLength(1);
    expect(x.ok && x.result.places).toHaveLength(2);
    expect(y.ok && y.result.places.map((p) => p.name)).toEqual(["Pharmacy Two"]);
  });
});

describe("cache for a day", () => {
  it("answers from the cache within 24 hours with no request, and serves it stale when all fail", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T10:00:00Z"));
    const ok = fake(() => Response.json(DATA));
    await searchCare(req(45.1, 6.1), { fetchImpl: ok.fetchImpl, sleep: noSleep });
    expect(ok.urls).toHaveLength(1);

    vi.setSystemTime(new Date("2026-12-05T09:00:00Z"));
    const again = fake(() => new Response("no", { status: 502 }));
    const hit = await searchCare(req(45.1, 6.1), { fetchImpl: again.fetchImpl, sleep: noSleep });
    expect(hit).toMatchObject({ ok: true, cached: true });
    expect(again.urls).toHaveLength(0);

    vi.setSystemTime(new Date("2026-12-06T10:00:00Z"));
    const stale = await searchCare(req(45.1, 6.1), { fetchImpl: again.fetchImpl, sleep: noSleep });
    expect(again.urls.length).toBeGreaterThan(0);
    expect(stale).toMatchObject({ ok: true, cached: true });
    expect(stale.ok && stale.result.places).toHaveLength(2);
  });
});

describe("fallback link", () => {
  it("is built from the typed text and the specialty", () => {
    expect(fallbackMapUrl({ q: "8001 Zürich", specialty: "pharmacy" })).toBe(
      "https://www.openstreetmap.org/search?query=pharmacy%20near%208001%20Z%C3%BCrich",
    );
    expect(fallbackMapUrl({ q: "Bern" })).toContain("doctor%20near%20Bern");
  });

  it("rounds coordinates", () => {
    const u = fallbackMapUrl({ lat: 46.948123, lon: 7.447456 });
    expect(u).toContain("mlat=46.95&mlon=7.45");
    expect(u).not.toContain("46.948");
  });
});

describe("privacy", () => {
  it("never writes a coordinate, postcode or query to the console", async () => {
    const spies = (["log", "warn", "error", "info"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const fail = fake(() => new Response("no", { status: 502 }));
    await searchCare(req(46.94812, 7.44745), { fetchImpl: fail.fetchImpl, sleep: noSleep });
    const ok = fake(() => Response.json(DATA));
    await searchCare(req(46.94812, 7.44745), { fetchImpl: ok.fetchImpl, sleep: noSleep });
    await searchCare(req(44.5, 5.5), { fetchImpl: ok.fetchImpl, sleep: noSleep });
    const logged = spies.flatMap((s) => s.mock.calls.flat()).join("\n");
    expect(logged.length).toBeGreaterThan(0);
    expect(logged).not.toMatch(/46\.9|7\.4|44\.5|5\.5/);
  });
});
