import OBR, { type Theme } from "@owlbear-rodeo/sdk";
import { useEffect, useState } from "react";
import { getCellFeet, getSelectedWeapon, getSetting, selectWeapon, setSetting, settingFromMetadata } from "./obr";
import { computeBands, type Setting } from "./rules";
import { DEFAULT_WEAPON_ID, findWeapon, WEAPON_GROUPS, WEAPONS } from "./weapons";

type Role = "GM" | "PLAYER";

function useObrReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (OBR.isAvailable) OBR.onReady(() => setReady(true));
  }, []);
  return ready;
}

function useSceneReady(obrReady: boolean): boolean {
  const [sceneReady, setSceneReady] = useState(false);
  useEffect(() => {
    if (!obrReady) return;
    void OBR.scene.isReady().then(setSceneReady);
    return OBR.scene.onReadyChange(setSceneReady);
  }, [obrReady]);
  return sceneReady;
}

function applyTheme(theme: Theme): void {
  const style = document.documentElement.style;
  style.setProperty("--text", theme.text.primary);
  style.setProperty("--text-muted", theme.text.secondary);
  style.setProperty("--accent", theme.primary.main);
  style.setProperty("--accent-text", theme.primary.contrastText);
  style.colorScheme = theme.mode === "DARK" ? "dark" : "light";
}

function useTheme(obrReady: boolean): void {
  useEffect(() => {
    if (!obrReady) return;
    void OBR.theme.getTheme().then(applyTheme);
    return OBR.theme.onChange(applyTheme);
  }, [obrReady]);
}

export function App() {
  const obrReady = useObrReady();
  const sceneReady = useSceneReady(obrReady);
  useTheme(obrReady);

  const [role, setRole] = useState<Role>("PLAYER");
  const [weaponId, setWeaponId] = useState(DEFAULT_WEAPON_ID);
  const [setting, setSettingState] = useState<Setting>("indoor");
  const [cellFeet, setCellFeet] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  useEffect(() => {
    if (!obrReady) return;
    void OBR.player.getRole().then(setRole);
    getSelectedWeapon().then((weapon) => setWeaponId(weapon.id)).catch(fail);
    return OBR.player.onChange((player) => setRole(player.role));
  }, [obrReady]);

  useEffect(() => {
    if (!sceneReady) return;
    getSetting().then(setSettingState).catch(fail);
    getCellFeet().then(setCellFeet).catch(fail);
    const stopMetadata = OBR.scene.onMetadataChange((metadata) => setSettingState(settingFromMetadata(metadata)));
    const stopGrid = OBR.scene.grid.onChange(() => void getCellFeet().then(setCellFeet).catch(fail));
    return () => {
      stopMetadata();
      stopGrid();
    };
  }, [sceneReady]);

  if (!OBR.isAvailable) {
    return <p className="notice">This page is an Owlbear Rodeo extension. Add its manifest in Owlbear Rodeo to use it.</p>;
  }
  if (!obrReady) return <p className="notice">Loading…</p>;

  const weapon = findWeapon(weaponId);
  const bands = computeBands(weapon, setting);
  const isGm = role === "GM";

  const onWeaponChange = (id: string) => {
    setWeaponId(id);
    selectWeapon(id).catch(fail);
  };

  const onSettingChange = (next: Setting) => {
    setSettingState(next);
    setSetting(next).catch(fail);
  };

  return (
    <main>
      <label className="field">
        <span>Weapon</span>
        <select value={weaponId} onChange={(e) => onWeaponChange(e.target.value)}>
          {WEAPON_GROUPS.map((group) => (
            <optgroup key={group} label={group}>
              {WEAPONS.filter((w) => w.group === group).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <div className="field">
        <span>Setting {isGm ? "" : "(set by the Referee)"}</span>
        {sceneReady ? (
          <div className="toggle" role="group" aria-label="Indoor or outdoor">
            {(["indoor", "outdoor"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={setting === option ? "active" : ""}
                aria-pressed={setting === option}
                disabled={!isGm}
                onClick={() => onSettingChange(option)}
              >
                {option === "indoor" ? "Indoor (feet)" : "Outdoor (yards)"}
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">Open a scene to set this.</p>
        )}
      </div>

      <table>
        <thead>
          <tr>
            <th>Band</th>
            <th>Distance</th>
            <th>To hit</th>
          </tr>
        </thead>
        <tbody>
          {bands.map((band) => (
            <tr key={band.key} className={`band-${band.key}`}>
              <td>
                <i className="swatch" />
                {band.name}
              </td>
              <td>
                {band.innerFeet}–{band.outerFeet} ft
              </td>
              <td>{band.modifier}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {weapon.note && <p className="muted">{weapon.note}</p>}
      <p className="muted">
        Press and hold a token to show the bands. Click the Range Bands icon again to hide this panel. Only you see the
        bands; they vanish when you release.
        {cellFeet !== null && ` Grid: ${Number(cellFeet.toFixed(2))} ft per square.`}
      </p>
      {error && <p className="error">{error}</p>}
    </main>
  );
}
