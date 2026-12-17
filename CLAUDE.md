# Hyperborea Range Bands

Owlbear Rodeo extension. Pick a missile weapon in the panel, choose the Range
Bands mode of the measure tool, press and hold a token: translucent short/medium/long bands
appear around it for that player only and vanish on release.

Read `docs/owlbear-extension-guide.md` before changing SDK code.

## Commands
- `npm run dev` then add `http://localhost:5173/hyp3e-ranges/manifest.json` as a custom extension in Owlbear
- `npm test` (vitest, pure logic) · `npm run build` (typecheck + build)

## Layout
- `src/weapons.ts` weapon range data, hand-transcribed from the rulebook
- `src/rules.ts` pure band and grid maths, unit tested, no SDK imports
- `src/obr.ts` every SDK call: tool registration, drawing, metadata
- `src/bandShader.ts` SKSL for the band tint; compile-check with `canvaskit-wasm` after editing (a broken shader draws nothing, silently)
- `src/background.ts` registers the tool for every client
- `src/App.tsx` weapon panel (popover opened from the mode icon): weapon drop-down, indoor/outdoor toggle, band table
- Base path `/hyp3e-ranges/` is in both `vite.config.ts` and `public/manifest.json`

## Data model
- Indoor/outdoor: scene metadata `com.hyp3e-ranges/setting`, written by the GM only
- Selected weapon: player metadata `com.hyp3e-ranges/weaponId` (per player; read by popover and background page)
- No toolbar tool of its own: Range Bands is mode `com.hyp3e-ranges/mode` inside the built-in measure tool (`rodeo.owlbear.tool/measure`); no manifest `action` either. Clicking the mode icon toggles the weapon panel (`index.html`) as a popover with click-away disabled; it closes when the mode deactivates
- Bands: local scene items tagged `com.hyp3e-ranges/band`; never saved or synced. Look copies the official Ranges extension: viewport shader tint (max 4 bands), dashed outline on each outer edge, one pill label at the top

## Rules encoded
- Listed S/M/L ranges are feet indoors, yards outdoors; modifiers +0 / −2 / −5
- Minimum missile distance 6 ft (book says 5 and 6; 6 matches point-blank)
- Point-blank band: bows 6–30 ft, crossbows 6–50 ft, always feet
- Lasso (20 ft) and fighting net (10 ft) are fixed feet, one ring
- Distances are Euclidean circles from the token's centre, scaled by the scene grid scale

## Constraints
- `hyp3e-vol-1_clean.txt` is copyrighted reference text: gitignored, never publish it
- Claude cannot run Owlbear: anything at SDK runtime needs the user to try it
