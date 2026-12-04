import { describe, expect, it } from "vitest";
import { analyteLabel, formatValue } from "./format";
import { appointmentWith } from "./health-item";

describe("a printed value", () => {
  it("never renders '13 . 8'", () => {
    expect(formatValue("13 . 8", "en")).toBe("13.8");
    expect(formatValue("13 .8", "de")).toBe("13.8");
    expect(formatValue("13. 8", "en")).toBe("13.8");
  });
  it("uses the reader's decimal separator and keeps the printed decimals", () => {
    expect(formatValue("13.8", "fr")).toBe("13,8");
    expect(formatValue("13,8", "en")).toBe("13.8");
    expect(formatValue("5.80", "es")).toBe("5,80");
    expect(formatValue("14", "de")).toBe("14");
  });
  it("leaves what is not a plain number alone", () => {
    expect(formatValue("<0.5", "de")).toBe("<0.5");
    expect(formatValue("negativ", "en")).toBe("negativ");
    expect(formatValue("5.8-6.1", "en")).toBe("5.8-6.1");
  });
});

describe("an analyte label", () => {
  it("shows one name when the two are spellings of the same word", () => {
    expect(analyteLabel("Hämoglobin", "Hemoglobin")).toEqual({ name: "Hämoglobin" });
    expect(analyteLabel("Hemoglobin", "hemoglobin")).toEqual({ name: "Hemoglobin" });
    expect(analyteLabel("LDL-Cholesterin", "LDL cholesterol")).toEqual({ name: "LDL-Cholesterin" });
    expect(analyteLabel("Hb  ", undefined)).toEqual({ name: "Hb" });
  });
  it("adds the other name in muted text only when it differs", () => {
    expect(analyteLabel("Speichereisen", "Ferritin")).toEqual({
      name: "Speichereisen",
      alt: "Ferritin",
    });
  });
});

describe("who an appointment is with", () => {
  it("shows it once when it only repeats the title", () => {
    expect(appointmentWith({ title: "GP", who: "GP" })).toBeUndefined();
    expect(appointmentWith({ title: "GP visit", who: "gp" })).toBeUndefined();
    expect(appointmentWith({ title: "Check-up", who: undefined })).toBeUndefined();
  });
  it("keeps a real name", () => {
    expect(appointmentWith({ title: "Check-up", who: "Practice One" })).toBe("Practice One");
  });
});
