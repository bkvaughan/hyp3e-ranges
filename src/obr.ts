// Every Owlbear Rodeo SDK call lives here.
import OBR, {
  buildEffect,
  buildLabel,
  buildShape,
  isShape,
  type Item,
  type Metadata,
  type Uniform,
  type Vector2,
} from "@owlbear-rodeo/sdk";
import { BAND_FILL_SKSL, DIM_SKSL, MAX_SHADER_BANDS } from "./bandShader";
import {
  computeBands,
  feetPerCell,
  feetToPixels,
  parseSetting,
  type Band,
  type BandKey,
  type Setting,
} from "./rules";
import { findWeapon, type Weapon } from "./weapons";

const NAMESPACE = "com.hyp3e-ranges";
// Owlbear's built-in measure tool. Range Bands is a mode inside it rather than
// a toolbar tool of its own, so the extension adds no extra toolbar icon.
const MEASURE_TOOL_ID = "rodeo.owlbear.tool/measure";
const MODE_ID = `${NAMESPACE}/mode`;
const SETTING_KEY = `${NAMESPACE}/setting`;
const BAND_ITEM_KEY = `${NAMESPACE}/band`;
const WEAPON_KEY = `${NAMESPACE}/weaponId`;

type Rgb = [number, number, number];

const BAND_COLORS: Record<BandKey, Rgb> = {
  pointBlank: [140, 75, 235],
  short: [25, 141, 230],
  medium: [108, 191, 21],
  long: [222, 170, 25],
  reach: [140, 75, 235],
};

// Scene pixels between a band's outer edge and the top of its label.
const LABEL_INSET = 16;

// TEMPORARY: reports each stage of a press as an Owlbear notification so a
// failure can be located without the background page's console. Set to false
// once the tool is confirmed working.
const DEBUG = false;
function debug(message: string): void {
  if (DEBUG) void OBR.notification.show(`[range debug] ${message}`, "INFO");
}

// Tokens only: pressing the map or a drawing does nothing.
const TOKEN_LAYERS = new Set(["CHARACTER", "MOUNT", "PROP"]);

export function isToken(item: Item | undefined): item is Item {
  return item !== undefined && TOKEN_LAYERS.has(item.layer);
}

function iconUrl(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}icon.svg`;
}

// --- Indoor / outdoor (scene metadata, written by the GM only) ---

export function settingFromMetadata(metadata: Metadata): Setting {
  return parseSetting(metadata[SETTING_KEY]);
}

export async function getSetting(): Promise<Setting> {
  return settingFromMetadata(await OBR.scene.getMetadata());
}

export async function setSetting(setting: Setting): Promise<void> {
  await OBR.scene.setMetadata({ [SETTING_KEY]: setting });
}

// --- Selected weapon (player metadata: each player has their own, and both
// the popover and the background page can read it) ---

export function weaponFromMetadata(metadata: Metadata | undefined): Weapon {
  return findWeapon(metadata?.[WEAPON_KEY]);
}

export async function getSelectedWeapon(): Promise<Weapon> {
  return weaponFromMetadata(await OBR.player.getMetadata());
}

export async function selectWeapon(weaponId: string): Promise<void> {
  await OBR.player.setMetadata({ [WEAPON_KEY]: weaponId });
}

// --- Grid ---

export async function getCellFeet(): Promise<number> {
  const scale = await OBR.scene.grid.getScale();
  return feetPerCell(scale.parsed.multiplier, scale.parsed.unit);
}

// --- Drawing (local items: only this client sees them, nothing is saved) ---

interface PixelBand {
  band: Band;
  innerPx: number;
  outerPx: number;
}

function cssColor([r, g, b]: Rgb): string {
  return `rgb(${r}, ${g}, ${b})`;
}

function shaderColor(band: Band | undefined): Uniform["value"] {
  const [r, g, b] = band ? BAND_COLORS[band.key] : [0, 0, 0];
  return { x: r / 255, y: g / 255, z: b / 255 };
}

// Everything drawn for a press shares these: tagged for clean-up, and
// impossible to click or drag.
const BAND_ITEM_METADATA = { [BAND_ITEM_KEY]: true };

// The translucent tint. Drawn as a viewport shader rather than filled circles
// so bands never overlap and tokens underneath keep their own detail.
function buildFillEffects(center: Vector2, bands: PixelBand[]): Item[] {
  const shown = bands.slice(0, MAX_SHADER_BANDS);
  const innermost = shown[0]?.innerPx ?? 0;
  // Outer edge of band i, or the last real edge again for an unused slot.
  const outer = (i: number) => shown[Math.min(i, shown.length - 1)]?.outerPx ?? innermost;

  const dim = buildEffect()
    .sksl(DIM_SKSL)
    .effectType("VIEWPORT")
    .layer("POINTER")
    .zIndex(0)
    .blendMode("MULTIPLY")
    .locked(true)
    .disableHit(true)
    .metadata(BAND_ITEM_METADATA)
    .build();

  const fill = buildEffect()
    .sksl(BAND_FILL_SKSL)
    .effectType("VIEWPORT")
    .position(center)
    .layer("POINTER")
    .zIndex(1)
    .blendMode("COLOR")
    .uniforms([
      { name: "edgesA", value: { x: innermost, y: outer(0), z: outer(1) } },
      { name: "edgesB", value: { x: outer(2), y: outer(3) } },
      { name: "color1", value: shaderColor(shown[0]?.band) },
      { name: "color2", value: shaderColor(shown[1]?.band) },
      { name: "color3", value: shaderColor(shown[2]?.band) },
      { name: "color4", value: shaderColor(shown[3]?.band) },
      { name: "minStrength", value: 0.1 },
      { name: "maxStrength", value: 0.6 },
    ])
    .locked(true)
    .disableHit(true)
    .metadata(BAND_ITEM_METADATA)
    .build();

  return [dim, fill];
}

// Thin dashed circle on the band's outer edge.
function buildOutline(center: Vector2, { band, outerPx }: PixelBand): Item {
  return buildShape()
    .shapeType("CIRCLE")
    .width(outerPx * 2)
    .height(outerPx * 2)
    .position(center) // circles are positioned by their centre
    .fillOpacity(0)
    .strokeColor(cssColor(BAND_COLORS[band.key]))
    .strokeOpacity(0.9)
    .strokeWidth(2)
    .strokeDash([10, 10])
    .layer("POPOVER") // above fog and tokens, so the edge is never hidden
    .locked(true)
    .disableHit(true)
    .metadata(BAND_ITEM_METADATA)
    .build();
}

// One pill hanging just inside the top of the band's outer edge.
function buildBandLabel(center: Vector2, { band, outerPx }: PixelBand): Item {
  return buildLabel()
    .plainText(band.name)
    .position({ x: center.x, y: center.y - outerPx + LABEL_INSET })
    .pointerDirection("UP") // the label sits below its position
    .pointerHeight(0)
    .backgroundColor(cssColor(BAND_COLORS[band.key]))
    .backgroundOpacity(0.8)
    .fillColor("white")
    .fillOpacity(1)
    .padding(8)
    .cornerRadius(20)
    .minViewScale(1) // stays readable when zoomed out
    .layer("POPOVER")
    .locked(true)
    .disableHit(true)
    .metadata(BAND_ITEM_METADATA)
    .build();
}

async function buildBandItems(token: Item, weapon: Weapon): Promise<Item[]> {
  const [bounds, dpi, cellFeet, setting] = await Promise.all([
    OBR.scene.items.getItemBounds([token.id]),
    OBR.scene.grid.getDpi(),
    getCellFeet(),
    getSetting(),
  ]);
  const center = bounds.center;
  const bands: PixelBand[] = computeBands(weapon, setting).map((band) => ({
    band,
    innerPx: feetToPixels(band.innerFeet, dpi, cellFeet),
    outerPx: feetToPixels(band.outerFeet, dpi, cellFeet),
  }));

  return [
    ...buildFillEffects(center, bands),
    ...bands.map((band) => buildOutline(center, band)),
    ...bands.map((band) => buildBandLabel(center, band)),
  ];
}

async function clearBands(): Promise<void> {
  const existing = await OBR.scene.local.getItems((item) => item.metadata[BAND_ITEM_KEY] === true);
  if (existing.length > 0) await OBR.scene.local.deleteItems(existing.map((item) => item.id));
}

// Bumped on every press and release. Drawing is asynchronous, so a draw that
// finishes after the mouse was released (or after a newer press) must notice
// it is stale and not leave bands behind.
let pressCounter = 0;

async function showBands(token: Item): Promise<void> {
  const myPress = ++pressCounter;
  const weapon = await getSelectedWeapon();
  const items = await buildBandItems(token, weapon);
  if (myPress !== pressCounter) {
    debug("released before the bands were built");
    return;
  }
  await OBR.scene.local.addItems(items);
  const widths = items.filter(isShape).map((item) => Math.round(item.width));
  debug(`added ${items.length} items for ${weapon.name}; ring diameters px: ${widths.join(", ")}`);
  if (myPress !== pressCounter) await clearBands();
}

async function hideBands(): Promise<void> {
  pressCounter++;
  await clearBands();
}

// The background page has no window, so its errors would otherwise be invisible.
function report(action: string) {
  return (error: unknown) => {
    const message = error instanceof Error ? error.message : JSON.stringify(error);
    console.error(`[hyp3e-ranges] ${action}`, error);
    void OBR.notification.show(`Range Bands: ${action} failed: ${message}`, "ERROR");
  };
}

// --- Weapon panel (opened from the mode's icon in the measure tool) ---

const PANEL_ID = `${NAMESPACE}/panel`;
// Click-away is disabled so the panel survives presses on the map; that makes
// this the only code that closes it, so a plain flag can track it.
let panelOpen = false;

async function openPanel(anchorElementId: string): Promise<void> {
  await OBR.popover.open({
    id: PANEL_ID,
    url: `${import.meta.env.BASE_URL}index.html`,
    width: 340,
    height: 400,
    anchorElementId,
    anchorOrigin: { horizontal: "CENTER", vertical: "BOTTOM" },
    transformOrigin: { horizontal: "CENTER", vertical: "TOP" },
    disableClickAway: true,
  });
  panelOpen = true;
}

async function closePanel(): Promise<void> {
  panelOpen = false;
  await OBR.popover.close(PANEL_ID);
}

// --- Measure-tool mode (registered from the background page) ---

export async function registerRangeTool(): Promise<void> {
  const release = () => void hideBands().catch(report("clearing bands"));

  await OBR.tool.createMode({
    id: MODE_ID,
    icons: [
      {
        icon: iconUrl(),
        label: "Range Bands: click for weapons, hold on a token to show bands",
        filter: { activeTools: [MEASURE_TOOL_ID] },
      },
    ],
    cursors: [{ cursor: "crosshair" }],
    // Clicking the mode's icon selects the mode and toggles the weapon panel.
    onClick: (_context, elementId) => {
      void (panelOpen ? closePanel() : openPanel(elementId)).catch(report("opening the weapon panel"));
      return true; // still activate the mode
    },
    onToolDown: (_context, event) => {
      debug(`press: target ${event.target ? `${event.target.type} on ${event.target.layer}` : "none"}`);
      if (!isToken(event.target)) return;
      void showBands(event.target).catch(report("drawing bands"));
    },
    // A press that moves becomes a drag and ends with a drag event instead of
    // onToolUp, so every way a press can end must clear the bands.
    onToolUp: release,
    onToolDragEnd: release,
    onToolDragCancel: release,
    onDeactivate: () => {
      release();
      void closePanel().catch(report("closing the weapon panel"));
    },
  });

  debug("mode registered");
  // Remove anything left from a press that was interrupted by a reload.
  if (await OBR.scene.isReady()) await clearBands().catch(report("clearing bands"));
}
