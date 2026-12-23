import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseItem } from "./health-item";
import {
  CARD_LABELS,
  CARD_TEXT_LIMIT,
  buildCardText,
  cardSuggestions,
  cardTextTooLong,
  parseCard,
} from "./medical-card";

const KEY = "diplodoctor.card.v1";

/** Synthetic throughout: an invented person. */
const full = {
  name: "Alex Example",
  birth: "1980-01-02",
  allergies: ["Penicillin", "Peanuts"],
  medicines: [{ name: "Examplol", dose: "5 mg" }, { name: "Samplium" }],
  conditions: ["Asthma"],
  contactName: "Sam Sample",
  contactPhone: "+41 00 000 00 00",
};

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("buildCardText", () => {
  it("writes every filled field as plain text, one line each", () => {
    expect(buildCardText(parseCard(full)!, "en")).toBe(
      [
        "Medical card",
        "Name: Alex Example",
        "Born: 1980-01-02",
        "Allergies: Penicillin; Peanuts",
        "Regular medicines: Examplol (5 mg); Samplium",
        "Key conditions: Asthma",
        "Emergency contact: Sam Sample, +41 00 000 00 00",
      ].join("\n"),
    );
  });

  it("leaves out what is empty", () => {
    const card = parseCard({ allergies: ["Latex", "  "], medicines: [{ name: " " }] })!;
    expect(buildCardText(card, "en")).toBe("Medical card\nAllergies: Latex");
  });

  it("labels in the reader's language, and English when it has none", () => {
    const card = parseCard(full)!;
    expect(buildCardText(card, "de")).toContain("Regelmässige Medikamente: ");
    expect(buildCardText(card, "fr")).toContain("Contact d'urgence: ");
    expect(buildCardText(card, "it")).toContain("Allergie: ");
    expect(buildCardText(card, "es")).toContain("Enfermedades importantes: ");
    expect(buildCardText(card, "xx")).toBe(buildCardText(card, "en"));
  });

  it("has every label in all five languages, German without ß", () => {
    const keys = Object.keys(CARD_LABELS.en);
    for (const labels of Object.values(CARD_LABELS)) {
      expect(Object.keys(labels)).toEqual(keys);
      expect(Object.values(labels).every(Boolean)).toBe(true);
    }
    expect(Object.keys(CARD_LABELS).toSorted()).toEqual(["de", "en", "es", "fr", "it"]);
    expect(Object.values(CARD_LABELS.de).join()).not.toContain("ß");
  });

  it("is too long only above the limit, counted in bytes", () => {
    expect(cardTextTooLong("a".repeat(CARD_TEXT_LIMIT))).toBe(false);
    expect(cardTextTooLong("a".repeat(CARD_TEXT_LIMIT + 1))).toBe(true);
    expect(cardTextTooLong("ä".repeat(CARD_TEXT_LIMIT / 2 + 1))).toBe(true);
  });
});

describe("parseCard", () => {
  it("is no card without one filled field, and any one field is enough", () => {
    expect(parseCard({})).toBeNull();
    expect(parseCard({ allergies: [""], medicines: [{ name: "", dose: "5" }] })).toBeNull();
    expect(parseCard("junk")).toBeNull();
    expect(parseCard({ contactPhone: "000" })).not.toBeNull();
  });
});

describe("cardSuggestions", () => {
  const item = (extra: object) => parseItem({ id: "i1", createdAt: "2026-01-01", ...extra })!;
  const items = [
    item({ kind: "medication", name: "Examplol", dose: "5 mg", schedule: "daily" }),
    item({ kind: "medication", name: "examplol" }),
    item({ kind: "note", text: "allergic to something", date: "2026-01-01" }),
  ];

  it("offers medicines, contact and birth year from the file and profile", () => {
    expect(
      cardSuggestions(items, { emergencyContact: "Sam Sample, +41 00 000 00 00", birthYear: 1980 }),
    ).toEqual({
      medicines: [{ name: "Examplol", dose: "5 mg, daily" }],
      contact: { name: "Sam Sample", phone: "+41 00 000 00 00" },
      birth: "1980",
    });
  });

  it("guesses nothing from an empty file or from notes", () => {
    expect(cardSuggestions([], {})).toEqual({ medicines: [], contact: null, birth: null });
    expect(cardSuggestions(items.slice(2), {}).medicines).toEqual([]);
  });

  it("keeps a contact with no number as a name", () => {
    expect(cardSuggestions([], { emergencyContact: "my sister" }).contact).toEqual({
      name: "my sister",
      phone: "",
    });
  });
});

describe("the card on this device", () => {
  let storage: ReturnType<typeof memoryStorage>;
  let fetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    storage = memoryStorage();
    fetch = vi.fn(async () => Response.json({ version: 1 }));
    vi.stubGlobal("window", {
      localStorage: storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    vi.stubGlobal("fetch", fetch);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is saved under its own key, read back and deleted", async () => {
    const store = await import("./store");
    store.saveCard(parseCard(full));
    expect(JSON.parse(storage.getItem(KEY)!)).toEqual(full);
    vi.resetModules();
    const reloaded = await import("./store");
    expect(reloaded.readCard()).toEqual(full);
    reloaded.deleteCard();
    expect(storage.getItem(KEY)).toBeNull();
    expect(reloaded.readCard()).toBeNull();
  });

  it("reads damaged storage as no card", async () => {
    storage.setItem(KEY, "{not json");
    expect((await import("./store")).readCard()).toBeNull();
  });

  it("sends nothing while the card is built, saved or deleted", async () => {
    const store = await import("./store");
    const card = parseCard(full)!;
    buildCardText(card, "en");
    cardSuggestions([], {});
    store.saveCard(card);
    store.deleteCard();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("is not in what the server copy sends", async () => {
    const store = await import("./store");
    store.saveCard(parseCard(full));
    expect(JSON.stringify(store.readFileData())).not.toContain("Alex Example");
    const sync = await import("./file-sync");
    await sync.enableFileCopy();
    const bodies = fetch.mock.calls.map((c) => String((c[1] as RequestInit | undefined)?.body));
    expect(bodies.some((b) => b.includes('"reports"'))).toBe(true);
    for (const body of bodies) expect(body).not.toMatch(/Alex Example|Penicillin|allergies/);
    sync.stopFileSync();
  });
});
