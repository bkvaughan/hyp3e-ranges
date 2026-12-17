import { describe, expect, it } from "vitest";
import { computeBands, feetPerCell, feetToPixels, parseSetting } from "./rules";
import { findWeapon, WEAPONS } from "./weapons";

const edges = (id: string, setting: "indoor" | "outdoor") =>
  computeBands(findWeapon(id), setting).map((b) => [b.key, b.innerFeet, b.outerFeet]);

describe("computeBands", () => {
  it("gives short/medium/long in feet indoors, starting at the six-foot minimum", () => {
    expect(edges("dagger", "indoor")).toEqual([
      ["short", 6, 10],
      ["medium", 10, 20],
      ["long", 20, 30],
    ]);
  });

  it("reads listed ranges as yards outdoors", () => {
    expect(edges("javelin", "outdoor")).toEqual([
      ["short", 6, 60],
      ["medium", 60, 120],
      ["long", 120, 240],
    ]);
  });

  it("adds a point-blank band for bows that stays in feet outdoors", () => {
    expect(edges("bow-long", "indoor")[0]).toEqual(["pointBlank", 6, 30]);
    expect(edges("bow-long", "indoor")[1]).toEqual(["short", 30, 70]);
    expect(edges("bow-long", "outdoor")[0]).toEqual(["pointBlank", 6, 30]);
    expect(edges("bow-long", "outdoor")[3]).toEqual(["long", 420, 630]);
  });

  it("drops the short band when point-blank covers all of it", () => {
    expect(edges("crossbow-repeating", "indoor")).toEqual([
      ["pointBlank", 6, 50],
      ["medium", 50, 100],
      ["long", 100, 150],
    ]);
  });

  it("gives fixed-reach weapons one band that ignores the setting", () => {
    expect(edges("lasso", "indoor")).toEqual([["reach", 0, 20]]);
    expect(edges("lasso", "outdoor")).toEqual([["reach", 0, 20]]);
  });

  it("names bands without distances or modifiers", () => {
    const names = computeBands(findWeapon("dagger"), "outdoor").map((b) => b.name);
    expect(names).toEqual(["Short", "Medium", "Long"]);
  });

  it("produces contiguous, increasing bands for every weapon", () => {
    for (const weapon of WEAPONS) {
      for (const setting of ["indoor", "outdoor"] as const) {
        const bands = computeBands(weapon, setting);
        expect(bands.length).toBeGreaterThan(0);
        bands.forEach((band, i) => {
          expect(band.outerFeet).toBeGreaterThan(band.innerFeet);
          if (i > 0) expect(band.innerFeet).toBe(bands[i - 1].outerFeet);
        });
      }
    }
  });
});

describe("weapons", () => {
  it("has unique ids", () => {
    expect(new Set(WEAPONS.map((w) => w.id)).size).toBe(WEAPONS.length);
  });

  it("falls back to the default for unknown ids", () => {
    expect(findWeapon("nope").id).toBe("bow-long");
    expect(findWeapon(undefined).id).toBe("bow-long");
  });
});

describe("parseSetting", () => {
  it("defaults anything unexpected to indoor", () => {
    expect(parseSetting("outdoor")).toBe("outdoor");
    expect(parseSetting("indoor")).toBe("indoor");
    expect(parseSetting(undefined)).toBe("indoor");
    expect(parseSetting(42)).toBe("indoor");
  });
});

describe("grid conversion", () => {
  it("converts grid scale units to feet per cell", () => {
    expect(feetPerCell(5, "ft")).toBe(5);
    expect(feetPerCell(10, " FT ")).toBe(10);
    expect(feetPerCell(2, "yd")).toBe(6);
    expect(feetPerCell(1.5, "m")).toBeCloseTo(4.92, 2);
  });

  it("treats unknown units as feet and bad multipliers as 5 ft", () => {
    expect(feetPerCell(5, "")).toBe(5);
    expect(feetPerCell(0, "ft")).toBe(5);
    expect(feetPerCell(Number.NaN, "ft")).toBe(5);
  });

  it("converts feet to pixels", () => {
    expect(feetToPixels(70, 150, 5)).toBe(2100);
  });
});
