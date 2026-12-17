// Weapon range data transcribed by hand from the Hyperborea 3E Player's Manual:
// Table 76 (melee weapons with a hurled range), Table 77 (missile weapons) and
// the grenade rules in Chapter 9. Values are S/M/L in feet indoors, yards outdoors.

export type WeaponGroup = "Launched" | "Hurled" | "Hurled melee weapons" | "Other";

export type WeaponRange =
  | { kind: "bands"; short: number; medium: number; long: number }
  // A single reach given in feet by the book; it does not become yards outdoors.
  | { kind: "fixed"; feet: number };

export interface Weapon {
  id: string;
  name: string;
  group: WeaponGroup;
  range: WeaponRange;
  /** Outer edge of point-blank range in feet (bows 30, crossbows 50). */
  pointBlankFeet?: number;
  note?: string;
}

const BOW_POINT_BLANK = 30;
const CROSSBOW_POINT_BLANK = 50;

function bands(short: number, medium: number, long: number): WeaponRange {
  return { kind: "bands", short, medium, long };
}

export const WEAPONS: Weapon[] = [
  { id: "bow-long", name: "Bow, Long-", group: "Launched", range: bands(70, 140, 210), pointBlankFeet: BOW_POINT_BLANK },
  { id: "bow-long-composite", name: "Bow, Long-, Composite", group: "Launched", range: bands(80, 160, 240), pointBlankFeet: BOW_POINT_BLANK },
  { id: "bow-short", name: "Bow, Short", group: "Launched", range: bands(50, 100, 150), pointBlankFeet: BOW_POINT_BLANK },
  { id: "bow-short-composite", name: "Bow, Short, Composite", group: "Launched", range: bands(60, 120, 180), pointBlankFeet: BOW_POINT_BLANK },
  { id: "crossbow-heavy", name: "Crossbow, Heavy", group: "Launched", range: bands(80, 160, 240), pointBlankFeet: CROSSBOW_POINT_BLANK },
  { id: "crossbow-light", name: "Crossbow, Light", group: "Launched", range: bands(60, 120, 180), pointBlankFeet: CROSSBOW_POINT_BLANK },
  { id: "crossbow-repeating", name: "Crossbow, Repeating", group: "Launched", range: bands(50, 100, 150), pointBlankFeet: CROSSBOW_POINT_BLANK },
  { id: "blowgun", name: "Blowgun", group: "Launched", range: bands(30, 60, 90) },
  {
    id: "sling",
    name: "Sling",
    group: "Launched",
    range: bands(50, 100, 150),
    note: "Indoors, short range only unless the roof is 20+ feet high.",
  },
  {
    id: "sling-improvised",
    name: "Sling (improvised stones)",
    group: "Launched",
    range: bands(40, 80, 120),
    note: "Indoors, short range only unless the roof is 20+ feet high.",
  },

  { id: "bola", name: "Bola", group: "Hurled", range: bands(15, 30, 45) },
  { id: "boomerang", name: "Boomerang", group: "Hurled", range: bands(50, 100, 150) },
  { id: "dart", name: "Dart", group: "Hurled", range: bands(15, 30, 45) },
  { id: "hooked-throwing-knife", name: "Hooked Throwing Knife", group: "Hurled", range: bands(30, 60, 90) },
  { id: "stone", name: "Stone", group: "Hurled", range: bands(30, 60, 90) },

  { id: "axe-hand", name: "Axe, Hand", group: "Hurled melee weapons", range: bands(15, 30, 45) },
  { id: "club-light", name: "Club, Light", group: "Hurled melee weapons", range: bands(10, 20, 30) },
  { id: "dagger", name: "Dagger", group: "Hurled melee weapons", range: bands(10, 20, 30) },
  { id: "hammer-horsemans", name: "Hammer, Horseman’s", group: "Hurled melee weapons", range: bands(10, 20, 30) },
  { id: "javelin", name: "Javelin", group: "Hurled melee weapons", range: bands(20, 40, 80) },
  { id: "spear-short", name: "Spear, Short", group: "Hurled melee weapons", range: bands(15, 30, 45) },
  { id: "trident-long", name: "Trident, Long", group: "Hurled melee weapons", range: bands(10, 20, 30) },

  { id: "grenade", name: "Flask / grenade", group: "Other", range: bands(10, 20, 30) },
  { id: "lasso", name: "Lasso", group: "Other", range: { kind: "fixed", feet: 20 } },
  { id: "net-fighting", name: "Net, Fighting", group: "Other", range: { kind: "fixed", feet: 10 } },
];

export const WEAPON_GROUPS: WeaponGroup[] = ["Launched", "Hurled", "Hurled melee weapons", "Other"];

export const DEFAULT_WEAPON_ID = "bow-long";

/** Tolerates unknown ids (stale or foreign metadata) by falling back to the default. */
export function findWeapon(id: unknown): Weapon {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS.find((w) => w.id === DEFAULT_WEAPON_ID)!;
}
