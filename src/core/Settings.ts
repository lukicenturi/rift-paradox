/**
 * Player settings that are not graphics: the mouse sensitivity. Kept in local storage.
 * (The graphics quality has its own module, Quality.ts.)
 */
const SENS_KEY = 'rift-paradox-sensitivity';

/** The default mouse sensitivity (radians per pixel of mouse movement). */
export const BASE_SENSITIVITY = 0.0022;

/** The mouse sensitivity as a multiplier of the default (1 = default), from 0.25 to 3. */
export function loadSensitivity(): number {
  try {
    const v = Number(localStorage.getItem(SENS_KEY));
    if (v >= 0.25 && v <= 3) return v;
  } catch {
    // No storage: use the default.
  }
  return 1;
}

export function saveSensitivity(v: number): void {
  try {
    localStorage.setItem(SENS_KEY, String(v));
  } catch {
    // No storage: the setting lasts for this session only.
  }
}

/** The two volumes (0 to 1): the music, and all other sounds. */
export interface Volumes {
  music: number;
  sounds: number;
}
const VOL_KEY = 'rift-paradox-volume';

export function loadVolumes(): Volumes {
  try {
    const v = JSON.parse(localStorage.getItem(VOL_KEY) ?? 'null') as Partial<Volumes> | null;
    const ok = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 1;
    if (v && ok(v.music) && ok(v.sounds)) return { music: v.music!, sounds: v.sounds! };
  } catch {
    // No storage, or a damaged value: use the default.
  }
  return { music: 0.8, sounds: 0.8 };
}

export function saveVolumes(v: Volumes): void {
  try {
    localStorage.setItem(VOL_KEY, JSON.stringify(v));
  } catch {
    // No storage: the setting lasts for this session only.
  }
}
