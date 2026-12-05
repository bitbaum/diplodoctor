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
  formatOpeningHours,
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

  it("takes the four radii and nothing else", () => {
    for (const radius of [2, 5, 15, 30])
      expect(CareRequestSchema.safeParse({ q: "8001", radius }).data?.radius).toBe(radius);
    expect(CareRequestSchema.safeParse({ q: "8001", radius: 40 }).success).toBe(false);
    expect(CareRequestSchema.safeParse({ q: "8001", radius: 3 }).success).toBe(false);
  });

  it("sends the chosen radius, in metres, to Overpass", () => {
    expect(overpassQuery(47.37, 8.54, 2)).toContain("(around:2000,");
    expect(overpassQuery(47.37, 8.54, 30)).toContain("(around:30000,");
  });
});

/** Invented practices only: every name below is made up. */
const doctor = (name: string | undefined, speciality?: string): Record<string, string> => ({
  healthcare: "doctor",
  ...(name ? { name } : {}),
  ...(speciality ? { "healthcare:speciality": speciality } : {}),
});

describe("GP matching", () => {
  it("includes tagged general, family and internal medicine, also in lists", () => {
    for (const s of ["general", "family_medicine", "internal", "internal_medicine;cardiology"])
      expect(specialtyOf(doctor("Praxis Beispiel", s))).toBe("gp");
    expect(specialtyOf({ amenity: "doctors", "healthcare:speciality": "general" })).toBe("gp");
  });

  it("includes an untagged doctor with an ordinary name", () => {
    expect(specialtyOf(doctor("Praxis Muster"))).toBe("gp");
    expect(specialtyOf(doctor("Dr. Example Sample"))).toBe("gp");
  });

  it("excludes untagged doctors whose name says another field", () => {
    for (const name of [
      "Augenzentrum Beispiel",
      "Example Eye Clinic",
      "Laser Sample",
      "Fusspraxis Muster",
      "Foot Care Example",
      "Podologie Muster",
      "Psychiatrie Beispiel",
      "Psychotherapie Muster",
      "TCM Sample",
      "Chinese Medicine Example",
      "Zahnarzt Muster",
      "Dental Example",
      "Dermatologie Beispiel",
      "Hautpraxis Muster",
      "Aesthetic Sample",
      "Kinderarzt Beispiel",
      "Paediatric Example",
    ])
      expect(specialtyOf(doctor(name)), name).toBe("other");
  });

  it("keeps physio, ENT and aesthetic practices out of GP, in any spelling", () => {
    for (const name of [
      "Physiozentrum Beispiel",
      "Physiotherapie Muster",
      "Ergotherapie Muster",
      "HNO Muster",
      "ENT Sample Clinic",
      "Otorhinolaryngologie Beispiel",
      "Praxis Dr. Muster – Ästhetische Medizin",
      "ASTHETISCHE Medizin Muster",
      "ÄSTHETIK Beispiel",
      "Schoenheitsklinik Muster",
      "Schönheitschirurgie Beispiel",
      "Beauty Clinic Sample",
      "Cosmetic Doctors Sample",
    ])
      expect(specialtyOf(doctor(name)), name).toBe("other");
    expect(specialtyOf(doctor("Praxis Dr. Muster – Ästhetische Medizin"))).not.toBe("gp");
    expect(specialtyOf(doctor("StockerDocs"))).toBe("gp");
    expect(specialtyOf(doctor("Dr. Dent Example"))).toBe("gp");
  });

  it("drops untagged therapy centres from hand but keeps tagged ortho clinics", () => {
    expect(specialtyOf(doctor("Therapiezentrum HandinHand"))).toBe("other");
    expect(specialtyOf(doctor("Physio Sport Beispiel"))).toBe("other");
    expect(specialtyOf(doctor("Therapiezentrum HandinHand", "orthopaedics"))).toBe("hand");
    expect(specialtyOf(doctor("Therapiezentrum HandinHand", "hand_surgery"))).toBe("hand");
    expect(specialtyOf(doctor("Beispiel Klinik", "orthopaedics"))).toBe("hand");
    expect(
      specialtyOf(doctor("Universitäres Zentrum Sportmedizin Beispiel", "sports_medicine")),
    ).toBe("hand");
    expect(specialtyOf(doctor("Orthopädie Muster"))).toBe("hand");
    expect(specialtyOf(doctor("Handchirurgie Beispiel"))).toBe("hand");
  });

  it("keeps a tagged GP even when the name is unusual", () => {
    expect(specialtyOf(doctor("Eye Street Practice", "general"))).toBe("gp");
  });

  it("does not take other tagged specialities for a GP", () => {
    expect(specialtyOf(doctor("Praxis Muster", "ophthalmology"))).toBe("other");
    expect(specialtyOf(doctor("Praxis Muster", "dermatology"))).toBe("other");
  });

  it("lets paediatrics through only when paediatrics is what was asked for", () => {
    expect(specialtyOf(doctor("Kinderarzt Beispiel"))).toBe("other");
    expect(specialtyOf(doctor("Kinderarzt Beispiel"), "paediatrics")).toBe("gp");
    expect(specialtyOf(doctor("Praxis Muster", "paediatrics"))).toBe("other");
    expect(specialtyOf(doctor("Praxis Muster", "paediatrics"), "paediatrics")).toBe("gp");
    expect(specialtyOf(doctor("Augenzentrum Beispiel"), "paediatrics")).toBe("other");
  });
});

describe("GP name excludes (QA #126)", () => {
  it("drops testing centres, travel, cardio, integrative, children's and addiction places", () => {
    for (const name of [
      "TEST-IN Beispiel",
      "Andtest Sample",
      "Testzentrum Muster",
      "Covid Testing Example",
      "Travelclinic Beispiel",
      "Travel Clinic Example",
      "Reisemedizin Muster",
      "Praxis Cardiopark Beispiel",
      "Kardiologie Muster",
      "Zentrum für Integrative Medizin Beispiel",
      "Kind im Zentrum Muster",
      "Kinderpraxis Beispiel",
      "Pädiatrie Muster",
      "Ambulatorien Crossline Beispiel",
      "Lifeline Sample",
      "Suchtberatung Muster",
      "Addiction Care Example",
    ]) {
      expect(specialtyOf(doctor(name)), name).toBe("other");
      expect(specialtyOf(doctor(name, "general")), `${name} (tagged)`).toBe("other");
    }
  });

  it("keeps children's places for paediatrics, and ordinary GPs", () => {
    expect(specialtyOf(doctor("Kind im Zentrum Muster"), "paediatrics")).toBe("gp");
    expect(specialtyOf(doctor("Kinderpraxis Beispiel", "general"), "paediatrics")).toBe("gp");
    for (const name of [
      "StockerDocs Beispiel",
      "Arzthaus Muster",
      "Medbase Sample",
      "Sanacare Example",
      "Latest Praxis Muster",
      "Praxis Attest",
    ])
      expect(specialtyOf(doctor(name)), name).toBe("gp");
    expect(specialtyOf(doctor("Medbase Sample", "general"))).toBe("gp");
  });
});

describe("hand and bones matching", () => {
  it("includes orthopaedics, hand surgery, trauma and sports medicine tags", () => {
    for (const s of ["orthopaedics", "hand_surgery", "trauma_surgery", "sports_medicine"])
      expect(specialtyOf(doctor("Praxis Beispiel", s)), s).toBe("hand");
    expect(specialtyOf(doctor("Praxis Beispiel", "general;orthopaedics"))).toBe("hand");
  });

  it("includes untagged doctors by name", () => {
    for (const name of ["Handzentrum Muster", "Ortho Example", "Unfallpraxis", "Trauma Sample"])
      expect(specialtyOf(doctor(name)), name).toBe("hand");
  });

  it("does not take a name with only 'sport' for hand and bones", () => {
    expect(specialtyOf(doctor("Sportarzt Beispiel"))).toBe("other");
  });

  it("excludes dermatology, neurosurgery and radiology", () => {
    for (const s of ["dermatology", "neurosurgery", "radiology", "radiotherapy"])
      expect(specialtyOf(doctor("Praxis Beispiel", s)), s).toBe("other");
    for (const name of [
      "Radiologie Sport Beispiel",
      "Neurochirurgie Example",
      "Dermatologie Handwerk",
    ])
      expect(specialtyOf(doctor(name)), name).toBe("other");
  });
});

describe("filtering a fixture by specialty", () => {
  const fixture = {
    elements: [
      { type: "node", id: 11, lat: 47.371, lon: 8.54, tags: doctor("Praxis Muster") },
      { type: "node", id: 12, lat: 47.372, lon: 8.54, tags: doctor("Augenzentrum Beispiel") },
      { type: "node", id: 13, lat: 47.373, lon: 8.54, tags: doctor("Fusspraxis Sample") },
      { type: "node", id: 14, lat: 47.374, lon: 8.54, tags: doctor("Orthopaedie Example") },
      { type: "node", id: 15, lat: 47.375, lon: 8.54, tags: doctor("Praxis Beispiel", "general") },
      {
        type: "node",
        id: 16,
        lat: 47.376,
        lon: 8.54,
        tags: doctor("Hautpraxis Muster", "dermatology"),
      },
    ],
  };
  it("keeps the GPs and drops the eye and foot practices", () => {
    expect(parseOverpass(fixture, ORIGIN, "gp").map((p) => p.name)).toEqual([
      "Praxis Muster",
      "Praxis Beispiel",
    ]);
  });
  it("keeps hand and bones apart from dermatology", () => {
    expect(parseOverpass(fixture, ORIGIN, "hand").map((p) => p.name)).toEqual([
      "Orthopaedie Example",
    ]);
  });
});

describe("insurance hint", () => {
  it("asks a GP/HMO or Telmed patient to go through that first", () => {
    expect(insuranceHintKey("family_doctor")).toBe("hintGp");
    expect(insuranceHintKey("hmo")).toBe("hintGp");
    expect(insuranceHintKey("telmed")).toBe("hintTelmed");
    expect(insuranceHintKey("standard")).toBe("hintGeneric");
    expect(insuranceHintKey(undefined)).toBe("hintGeneric");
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

describe("mixed specialties, rank and exclusions", () => {
  const at = (id: number, name: string, spec: string | undefined, lon: number) => ({
    type: "node",
    id,
    lat: 47.37,
    lon,
    tags: doctor(name, spec),
  });

  it("keeps a many-specialty place without ortho or hand out of hand, and one with ortho in", () => {
    const mixed = "allergology;general;dermatology;gynaecology";
    expect(specialtyOf(doctor("Praxisgemeinschaft Beispiel", mixed))).not.toBe("hand");
    expect(specialtyOf(doctor("Praxisgemeinschaft Beispiel", `${mixed};sports_medicine`))).not.toBe(
      "hand",
    );
    expect(specialtyOf(doctor("Ärzte Beispiel", `${mixed};orthopaedics`))).toBe("hand");
    expect(specialtyOf(doctor("Ärzte Beispiel", "general;dermatology;hand_surgery"))).toBe("hand");
  });

  it("shows a fifth tag, so a match on it is visible", () => {
    const [p] = parseOverpass(
      { elements: [at(1, "Ärzte Beispiel", "a;b;c;d;orthopaedics", 8.54)] },
      ORIGIN,
    );
    expect(p?.specialities).toContain("orthopaedics");
  });

  it("groups hand and bones: specialists first, then practices that also offer it, each by distance", () => {
    const json = {
      elements: [
        at(1, "Sport Beispiel", "sports_medicine", 8.5401),
        at(
          2,
          "Aerzte Beispiel",
          "general;dermatology;gynaecology;allergology;orthopaedics",
          8.5402,
        ),
        at(3, "Ortho Far", "orthopaedics", 8.56),
        at(4, "Hand Far", "hand_surgery", 8.57),
        at(5, "Praxis Duo", "general;orthopaedics", 8.58),
        at(6, "Orthopaedie Muster", undefined, 8.59),
        at(7, "Ortho First Tag", "orthopaedics;general;dermatology;allergology;urology", 8.6),
      ],
    };
    const places = parseOverpass(json, ORIGIN, "hand");
    expect(places.map((p) => [p.name, p.group])).toEqual([
      ["Ortho Far", "specialist"],
      ["Hand Far", "specialist"],
      ["Praxis Duo", "specialist"],
      ["Orthopaedie Muster", "specialist"],
      ["Ortho First Tag", "specialist"],
      ["Aerzte Beispiel", "also"],
      ["Sport Beispiel", "also"],
    ]);
  });

  it("keeps Spiraldynamik, gynaecology and aesthetic or surgical clinics out of GP", () => {
    for (const name of [
      "Spiraldynamik Med Center",
      "Sihlmed Gynäkologie",
      "Frauenarztpraxis Beispiel",
      "Clinic Utoquai",
      "Beispiel Klinik für Plastische Chirurgie",
      "Aesthetic Clinic Example",
    ]) {
      expect(specialtyOf(doctor(name)), name).not.toBe("gp");
      expect(specialtyOf(doctor(name, "general")), `${name} (general)`).not.toBe("gp");
    }
    expect(specialtyOf(doctor("StockerDocs"))).toBe("gp");
    expect(specialtyOf(doctor("Praxisklinik Urania"))).toBe("gp");
    expect(specialtyOf(doctor("Arzthaus Beispiel"))).toBe("gp");
  });

  it("orders GPs by distance only, whatever their tags", () => {
    const json = {
      elements: [
        at(1, "Multi Near", "general;allergology;dermatology", 8.5401),
        at(2, "StockerDocs", undefined, 8.5405),
        at(3, "General Far", "general", 8.56),
      ],
    };
    const places = parseOverpass(json, ORIGIN, "gp");
    expect(places.map((p) => p.name)).toEqual(["Multi Near", "StockerDocs", "General Far"]);
    expect(places.every((p) => p.group === undefined)).toBe(true);
  });

  it("keeps prenatal diagnostics out of GP, tagged or not, in any spelling", () => {
    for (const name of [
      "Centre for Prenatal Diagnostics",
      "Praxis Beispiel, Pränatale Diagnostik",
      "Praenatal Zentrum Beispiel",
    ]) {
      expect(specialtyOf(doctor(name)), name).not.toBe("gp");
      expect(specialtyOf(doctor(name, "general")), `${name} (general)`).not.toBe("gp");
    }
  });
});

describe("opening hours in plain words", () => {
  it("says open 24 hours for 24/7 and every day 00:00-24:00, with or without PH", () => {
    for (const raw of [
      "24/7",
      "Mo-Su 00:00-24:00",
      "PH,Mo-Su 00:00-24:00",
      "PH, Mo-Su 00:00-24:00",
    ])
      expect(formatOpeningHours(raw), raw).toBe("Open 24 hours");
    expect(formatOpeningHours("Mo-Fr 00:00-24:00; Sa 00:00-24:00; Su 00:00-24:00")).toBe(
      "Open 24 hours",
    );
  });

  it("keeps simple ranges readable and never shows PH raw", () => {
    expect(formatOpeningHours("Mo-Fr 08:00-18:00")).toBe("Mo-Fr 08:00-18:00");
    expect(formatOpeningHours("Mo-Fr 08:00-12:00,14:00-18:00; Sa 09:00-12:00")).toBe(
      "Mo-Fr 08:00-12:00, 14:00-18:00; Sa 09:00-12:00",
    );
    expect(formatOpeningHours("PH,Mo-Fr 08:00-18:00")).toBe(
      "Mo-Fr 08:00-18:00 (incl. public holidays)",
    );
    expect(formatOpeningHours("PH,Mo-Fr 08:00-18:00")).not.toMatch(/PH,/);
  });

  it("hides what it cannot read", () => {
    for (const raw of ["sunrise-sunset", 'Mo-Fr 08:00-18:00 open "by appointment"', "", undefined])
      expect(formatOpeningHours(raw as string | undefined)).toBeUndefined();
  });

  it("puts clean hours on the place and nothing raw", () => {
    const el = (hours: string) => ({
      elements: [
        {
          type: "node",
          id: 1,
          lat: 47.37,
          lon: 8.54,
          tags: { ...doctor("Praxis X"), opening_hours: hours },
        },
      ],
    });
    expect(parseOverpass(el("PH,Mo-Su 00:00-24:00"), ORIGIN)[0]).toMatchObject({
      openingHours: "24/7",
    });
    expect(parseOverpass(el("weird stuff"), ORIGIN)[0]?.openingHours).toBeUndefined();
  });
});
