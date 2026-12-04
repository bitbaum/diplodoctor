import { describe, expect, it } from "vitest";
import { bmi, completeness, parseProfile, profileContext } from "./profile";

describe("the profile", () => {
  it("keeps what is valid and drops the rest instead of failing", () => {
    expect(
      parseProfile({ birthYear: 1980, sex: "robot", heightCm: 1800, canton: "ZH", extra: 1 }),
    ).toEqual({
      birthYear: 1980,
      canton: "ZH",
    });
    expect(parseProfile("nonsense")).toEqual({});
    expect(parseProfile(null)).toEqual({});
  });

  it("measures completeness and names the one next field", () => {
    expect(completeness({})).toMatchObject({ done: 0, percent: 0, next: "birthYear" });
    expect(completeness({ birthYear: 1980, sex: "female" })).toMatchObject({
      done: 1,
      total: 4,
      next: "heightCm",
    });
    const full = parseProfile({
      birthYear: 1980,
      sex: "male",
      heightCm: 180,
      insuranceModel: "telmed",
      postcode: "8001",
      canton: "ZH",
      languages: ["de"],
      emergencyContact: "A relative, 000",
    });
    expect(completeness(full)).toMatchObject({ percent: 100, next: null });
    expect(completeness({ languages: [] }).done).toBe(0);
  });

  it("skips optional fields: not in the meter, never the next one", () => {
    const core = {
      birthYear: 1980,
      heightCm: 180,
      insuranceModel: "telmed",
      postcode: "8001",
    } as const;
    expect(completeness(core)).toMatchObject({ done: 4, total: 4, percent: 100, next: null });
    expect(completeness({ ...core, sex: "male", canton: "ZH" })).toMatchObject({ percent: 100 });
    expect(completeness({ sex: "male", canton: "ZH", languages: ["de"] })).toMatchObject({
      done: 0,
      percent: 0,
      next: "birthYear",
    });
    expect(completeness({ birthYear: 1980, heightCm: 180 }).next).toBe("insuranceModel");
  });

  it("computes BMI to one decimal and only with both numbers", () => {
    expect(bmi(72, 180)).toBe(22.2);
    expect(bmi(undefined, 180)).toBeNull();
    expect(bmi(72, undefined)).toBeNull();
  });

  it("sends a model no postcode, no emergency contact, no insurance", () => {
    const lines = profileContext(
      {
        birthYear: 1980,
        sex: "female",
        heightCm: 170,
        postcode: "8001",
        emergencyContact: "Someone, 079 000",
        insuranceModel: "hmo",
        canton: "ZH",
      },
      68,
      2026,
    ).join("\n");
    expect(lines).toContain("age: about 46");
    expect(lines).toContain("BMI from the latest weight: 23.5");
    expect(lines).toContain("canton: ZH");
    expect(lines).not.toMatch(/8001|Someone|079|hmo/);
  });
});
