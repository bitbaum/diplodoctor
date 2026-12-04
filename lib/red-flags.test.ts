import { describe, expect, it } from "vitest";
import { applyFloor, findRedFlags, mergeFlags, urgencyFloor } from "./red-flags";

const FINGER =
  "my index finger has hurt for almost two months since it was squeezed, I can't grip or unscrew bottle caps, it isn't hot or inflamed, it isn't getting better, what should I do?";

const state = (text: string, key: string) => findRedFlags(text).find((f) => f.key === key)?.present;
const present = (text: string) =>
  findRedFlags(text)
    .filter((f) => f.present === true)
    .map((f) => f.key);

describe("red flags", () => {
  it("finds no warning sign in the finger example, and reads its denial as absent", () => {
    expect(present(FINGER)).toEqual([]);
    expect(state(FINGER, "fever_swelling")).toBe(false);
    expect(urgencyFloor(findRedFlags(FINGER))).toBe("routine");
  });

  it("calls a numb and cold finger an emergency", () => {
    const flags = findRedFlags("my finger is numb and cold");
    expect(present("finger numb and cold")).toEqual(expect.arrayContaining(["numbness", "colour"]));
    expect(urgencyFloor(flags)).toBe("emergency");
    expect(urgencyFloor(findRedFlags("finger numb and cold"))).toBe("emergency");
  });

  it("reads negations as absent, not present", () => {
    expect(state("no numbness", "numbness")).toBe(false);
    expect(state("there is no numbness or tingling", "numbness")).toBe(false);
    expect(state("it isn't hot or red", "fever_swelling")).toBe(false);
    expect(state("no fever and the finger is not bleeding", "wound")).toBe(false);
    expect(state("keine Taubheit und kein Kribbeln", "numbness")).toBe(false);
    expect(state("es ist nicht heiss und nicht gerötet", "fever_swelling")).toBe(false);
    expect(state("it hurts", "numbness")).toBeNull();
  });

  it("does not let a denial reach into the next clause", () => {
    expect(state("no swelling and my finger is cold", "colour")).toBe(true);
    expect(state("it isn't numb, but it is hot", "fever_swelling")).toBe(true);
    expect(state("it isn't numb, but it is hot", "numbness")).toBe(false);
  });

  it("finds each warning sign", () => {
    expect(state("I have tingling in the tip", "numbness")).toBe(true);
    expect(state("the finger turned blue", "colour")).toBe(true);
    expect(state("it is an open wound and bleeding", "wound")).toBe(true);
    expect(state("the finger looks crooked", "deformity")).toBe(true);
    expect(state("I have a fever and it is red and hot", "fever_swelling")).toBe(true);
    expect(state("the pain is unbearable", "severe_pain")).toBe(true);
    expect(state("I can't move it at all", "cannot_move")).toBe(true);
    expect(state("I can't grip or unscrew bottle caps", "cannot_move")).toBeNull();
    expect(state("a cold pack helps", "colour")).toBeNull();
  });

  it("reads German", () => {
    expect(present("Der Finger ist taub und kalt")).toEqual(
      expect.arrayContaining(["numbness", "colour"]),
    );
    expect(state("offene Wunde, es blutet", "wound")).toBe(true);
    expect(state("Der Finger ist krumm", "deformity")).toBe(true);
    expect(state("ich kann ihn gar nicht bewegen", "cannot_move")).toBe(true);
    expect(state("unerträgliche Schmerzen", "severe_pain")).toBe(true);
    expect(state("Brustschmerzen und Atemnot", "chest_pain")).toBe(true);
    expect(urgencyFloor(findRedFlags("Atemnot"))).toBe("emergency");
  });

  it("calls chest pain, trouble breathing and stroke signs an emergency, and a single sign soon", () => {
    expect(urgencyFloor(findRedFlags("I have chest pain"))).toBe("emergency");
    expect(urgencyFloor(findRedFlags("I can't breathe properly"))).toBe("emergency");
    expect(urgencyFloor(findRedFlags("slurred speech and a drooping face"))).toBe("emergency");
    expect(urgencyFloor(findRedFlags("no chest pain"))).toBe("routine");
    expect(urgencyFloor(findRedFlags("the finger looks crooked"))).toBe("soon");
  });

  it("can only raise the model's urgency", () => {
    const numbCold = findRedFlags("numb and cold");
    expect(applyFloor("routine", numbCold)).toBe("emergency");
    expect(applyFloor("soon", numbCold)).toBe("emergency");
    expect(applyFloor("emergency", findRedFlags(FINGER))).toBe("emergency");
    expect(applyFloor("soon", findRedFlags(FINGER))).toBe("soon");
    expect(applyFloor("routine", findRedFlags(FINGER))).toBe("routine");
  });

  it("merges two readings: present beats absent beats not mentioned", () => {
    const merged = mergeFlags(
      [
        { key: "a", present: false },
        { key: "b", present: null },
        { key: "c", present: false },
      ],
      [
        { key: "a", present: true },
        { key: "b", present: false },
      ],
    );
    expect(Object.fromEntries(merged.map((f) => [f.key, f.present]))).toEqual({
      a: true,
      b: false,
      c: false,
    });
  });
});
