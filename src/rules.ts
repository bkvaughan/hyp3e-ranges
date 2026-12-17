// Pure range-band logic. No SDK imports so it can be unit tested.
import type { Weapon } from "./weapons";

export type Setting = "indoor" | "outdoor";

export type BandKey = "pointBlank" | "short" | "medium" | "long" | "reach";

export interface Band {
  key: BandKey;
  /** Also the text drawn on the map; distances and modifiers live in the panel. */
  name: string;
  innerFeet: number;
  outerFeet: number;
  /** "To hit" modifier text, e.g. "−2". */
  modifier: string;
}

// The book says six feet on p.138 and five on p.147; point-blank ranges start
// at six, so six is used throughout.
export const MIN_MISSILE_FEET = 6;

const FEET_PER_YARD = 3;

export function parseSetting(value: unknown): Setting {
  return value === "outdoor" ? "outdoor" : "indoor";
}

/**
 * The rings to draw for a weapon, innermost first. Listed ranges are feet
 * indoors and yards outdoors; point-blank and fixed reaches are always feet.
 * Bands with no width are dropped (e.g. a repeating crossbow indoors, whose
 * whole short range is point-blank).
 */
export function computeBands(weapon: Weapon, setting: Setting): Band[] {
  if (weapon.range.kind === "fixed") {
    const feet = weapon.range.feet;
    return [
      { key: "reach", name: "Reach", innerFeet: 0, outerFeet: feet, modifier: "—" },
    ];
  }

  const scale = setting === "outdoor" ? FEET_PER_YARD : 1;
  const { short, medium, long } = weapon.range;
  const candidates: Band[] = [];
  let inner = MIN_MISSILE_FEET;

  if (weapon.pointBlankFeet !== undefined) {
    // Only bow and crossbow masters get the point-blank bonus; for everyone
    // else this is ordinary short range. It cannot extend past short range.
    const outer = Math.min(weapon.pointBlankFeet, short * scale);
    candidates.push({
      key: "pointBlank",
      name: "Point-blank",
      innerFeet: inner,
      outerFeet: outer,
      modifier: "masters +1",
    });
    inner = outer;
  }

  const steps: [BandKey, string, number, string][] = [
    ["short", "Short", short, "+0"],
    ["medium", "Medium", medium, "−2"],
    ["long", "Long", long, "−5"],
  ];
  for (const [key, name, listed, modifier] of steps) {
    const outer = listed * scale;
    candidates.push({
      key,
      name,
      innerFeet: inner,
      outerFeet: outer,
      modifier,
    });
    inner = Math.max(inner, outer);
  }

  return candidates.filter((band) => band.outerFeet > band.innerFeet);
}

const FEET_PER_UNIT: Record<string, number> = {
  ft: 1,
  "ft.": 1,
  foot: 1,
  feet: 1,
  "'": 1,
  "′": 1,
  yd: 3,
  yds: 3,
  yard: 3,
  yards: 3,
  m: 3.28084,
  meter: 3.28084,
  meters: 3.28084,
  metre: 3.28084,
  metres: 3.28084,
};

export const DEFAULT_FEET_PER_CELL = 5;

/**
 * How many feet one grid cell represents, from the scene's grid scale
 * (e.g. multiplier 5, unit "ft"). An unrecognised unit is read as feet; a
 * missing or non-positive multiplier falls back to 5 ft per cell.
 */
export function feetPerCell(multiplier: number, unit: string): number {
  if (!Number.isFinite(multiplier) || multiplier <= 0) return DEFAULT_FEET_PER_CELL;
  const perUnit = FEET_PER_UNIT[unit.trim().toLowerCase()] ?? 1;
  return multiplier * perUnit;
}

/** dpi is the pixel size of one grid cell. */
export function feetToPixels(feet: number, dpi: number, cellFeet: number): number {
  return (feet / cellFeet) * dpi;
}
