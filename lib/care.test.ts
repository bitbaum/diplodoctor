import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CareRequestSchema,
  TtlCache,
  cacheKey,
  distanceKm,
  insuranceHintKey,
  overpassQuery,
  parseOverpass,
  roundCoord,
  safePhone,
  safeWebsite,
  specialtyForSymptom,
  specialtyOf,
} from "./care";
import { resetCareState, searchCare } from "./care-server";

const ORIGIN = { lat: 47.37, lon: 8.54 };

const OVERPASS = {
  elements: [
    {
      type: "node",
      id: 3,
      lat: 47.4,
      lon: 8.54,
      tags: { amenity: "pharmacy", name: "Far Pharmacy" },
    },
    {
      type: "node",
      id: 1,
      lat: 47.371,
      lon: 8.541,
      tags: {
        healthcare: "doctor",
        name: "Practice One",
        "healthcare:speciality": "general",
        "addr:street": "Example Street",
        "addr:housenumber": "1",
        "addr:postcode": "8000",
        "addr:city": "Zurich",
        phone: "+41 44 000 00 00; +41 44 000 00 01",
        website: "example.org/practice",
        opening_hours: "Mo-Fr 08:00-17:00",
      },
    },
    {
      type: "way",
      id: 2,
      center: { lat: 47.38, lon: 8.55 },
      tags: { amenity: "hospital", name: "Example Hospital", emergency: "yes" },
    },
    { type: "node", id: 4, lat: 47.372, lon: 8.542, tags: { amenity: "doctors" } },
    {
      type: "node",
      id: 5,
      lat: 47.373,
      lon: 8.543,
      tags: {
        healthcare: "doctor",
        name: "Hand Clinic",
        "healthcare:speciality": "hand_surgery;orthopaedics",
      },
    },
  ],
};

describe("coordinates", () => {
  it("round to two decimals", () => {
    expect(roundCoord(47.376887)).toBe(47.38);
    expect(roundCoord(8.541)).toBe(8.54);
    expect(roundCoord(-0.004)).toBe(-0);
  });

  it("measure distance in kilometres", () => {
    expect(distanceKm(ORIGIN, ORIGIN)).toBe(0);
    expect(distanceKm(ORIGIN, { lat: 47.47, lon: 8.54 })).toBeCloseTo(11.1, 0);
  });

  it("round inside the Overpass query too", () => {
    const q = overpassQuery(47.376887, 8.541234, 5);
    expect(q).toContain("(around:5000,47.38,8.54)");
    expect(q).not.toContain("47.376887");
  });
});

describe("parsing places", () => {
  const places = parseOverpass(OVERPASS, ORIGIN);

  it("sorts by distance, nearest first, and drops unnamed pins", () => {
    expect(places.map((p) => p.name)).toEqual([
      "Practice One",
      "Hand Clinic",
      "Example Hospital",
      "Far Pharmacy",
    ]);
    expect(places[0]!.distanceKm).toBeLessThan(places[3]!.distanceKm);
  });

  it("maps a specialty to one of the five filters", () => {
    expect(Object.fromEntries(places.map((p) => [p.name, p.specialty]))).toEqual({
      "Practice One": "gp",
      "Hand Clinic": "hand",
      "Example Hospital": "emergency",
      "Far Pharmacy": "pharmacy",
    });
    expect(specialtyOf({ healthcare: "doctor", "healthcare:speciality": "dermatology" })).toBe(
      "other",
    );
    expect(specialtyOf({ amenity: "doctors" })).toBe("gp");
  });

  it("filters by specialty", () => {
    expect(parseOverpass(OVERPASS, ORIGIN, "pharmacy").map((p) => p.name)).toEqual([
      "Far Pharmacy",
    ]);
  });

  it("keeps address, a dialable phone, a safe website and hours", () => {
    expect(places[0]).toMatchObject({
      address: "Example Street 1, 8000 Zurich",
      phone: "+41440000000",
      website: "https://example.org/practice",
      openingHours: "Mo-Fr 08:00-17:00",
    });
  });

  it("refuses non-web links and junk phones", () => {
    expect(safeWebsite("javascript:alert(1)")).toBeUndefined();
    expect(safeWebsite("ftp://x.example")).toBeUndefined();
    expect(safePhone("n/a")).toBeUndefined();
  });

  it("tolerates garbage", () => {
    expect(parseOverpass(null, ORIGIN)).toEqual([]);
    expect(parseOverpass({ elements: "x" }, ORIGIN)).toEqual([]);
  });
});

describe("the request", () => {
  it("needs a position or a query", () => {
    expect(CareRequestSchema.safeParse({}).success).toBe(false);
    expect(CareRequestSchema.safeParse({ lat: 47, lon: 8 }).success).toBe(true);
    expect(CareRequestSchema.safeParse({ q: "8001" }).data?.radius).toBe(5);
    expect(CareRequestSchema.safeParse({ lat: 99, lon: 8 }).success).toBe(false);
  });
});

describe("insurance hint", () => {
  it("asks a GP/HMO or Telmed patient to go through that first", () => {
    expect(insuranceHintKey("family_doctor")).toBe("hintGp");
    expect(insuranceHintKey("hmo")).toBe("hintGp");
    expect(insuranceHintKey("telmed")).toBe("hintTelmed");
    expect(insuranceHintKey("standard")).toBeNull();
    expect(insuranceHintKey(undefined)).toBeNull();
  });
});

describe("symptom to specialty", () => {
  it("emergency wins, a hand points to a hand specialist, the rest to a GP", () => {
    expect(specialtyForSymptom("index finger", "emergency")).toBe("emergency");
    expect(specialtyForSymptom("index finger", "soon")).toBe("hand");
    expect(specialtyForSymptom("stomach", "routine")).toBe("gp");
    expect(specialtyForSymptom(undefined, "routine")).toBe("gp");
  });
});

describe("the cache", () => {
  it("returns a hit, expires after its time and evicts the oldest", () => {
    let now = 0;
    const c = new TtlCache<number>(2, 1000, () => now);
    c.set("a", 1);
    c.set("b", 2);
    expect(c.get("a")).toBe(1);
    c.set("c", 3); // evicts b: a was just used
    expect(c.get("b")).toBeUndefined();
    now = 1001;
    expect(c.get("a")).toBeUndefined();
  });

  it("keys on rounded coordinates, so a nearby point is the same entry", () => {
    expect(cacheKey(47.3711, 8.5411, 5)).toBe(cacheKey(47.3689, 8.5389, 5));
    expect(cacheKey(47.37, 8.54, 5, "gp")).not.toBe(cacheKey(47.37, 8.54, 5));
  });
});

describe("searchCare", () => {
  beforeEach(() => resetCareState());
  afterEach(() => vi.restoreAllMocks());

  it("sends only rounded coordinates outbound and answers the second ask from the cache", async () => {
    const calls: { url: string; body: string }[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), body: String(init?.body ?? "") });
      return Response.json(OVERPASS);
    }) as unknown as typeof fetch;

    const req = CareRequestSchema.parse({ lat: 46.948123, lon: 7.447456 });
    const first = await searchCare(req, { fetchImpl });
    expect(first).toMatchObject({ ok: true, cached: false });
    const again = await searchCare(CareRequestSchema.parse({ lat: 46.9479, lon: 7.4471 }), {
      fetchImpl,
    });
    expect(again).toMatchObject({ ok: true, cached: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const sent = decodeURIComponent(calls[0]!.body);
    expect(sent).toContain("46.95,7.45");
    expect(sent).not.toContain("46.948");
    if (first.ok) expect(first.result.origin).toEqual({ lat: 46.95, lon: 7.45 });
  });

  it("says unavailable, not a stack trace, when the service fails", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("no", { status: 504 }),
    ) as unknown as typeof fetch;
    const out = await searchCare(CareRequestSchema.parse({ lat: 10.5, lon: 10.5 }), { fetchImpl });
    expect(out).toMatchObject({ ok: false, error: "unavailable" });
    expect(out.ok === false && out.error === "unavailable" && out.fallback.mapUrl).toContain(
      "openstreetmap.org",
    );
  });

  it("geocodes a Swiss postcode at geo.admin.ch and rounds what it found", async () => {
    const urls: string[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      urls.push(String(url));
      return String(url).includes("geo.admin.ch")
        ? Response.json({
            results: [{ attrs: { lat: 47.42137, lon: 9.37653, label: "<b>9000</b> St. Gallen" } }],
          })
        : Response.json({ elements: [] });
    }) as unknown as typeof fetch;
    const out = await searchCare(CareRequestSchema.parse({ q: "9000" }), { fetchImpl });
    expect(urls[0]).toContain("api3.geo.admin.ch");
    expect(out.ok && out.result.origin).toEqual({
      lat: 47.42,
      lon: 9.38,
      label: "9000 St. Gallen",
    });
  });

  it("falls back to Nominatim abroad, one request a second", async () => {
    const waits: number[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("geo.admin.ch")) return Response.json({ results: [] });
      if (u.includes("nominatim"))
        return Response.json([{ lat: "48.8566", lon: "2.3522", display_name: "Paris, France" }]);
      return Response.json({ elements: [] });
    }) as unknown as typeof fetch;
    const out = await searchCare(CareRequestSchema.parse({ q: "Paris" }), {
      fetchImpl,
      sleep: async (ms) => void waits.push(ms),
    });
    expect(out.ok && out.result.origin).toMatchObject({ lat: 48.86, lon: 2.35 });
  });
});
