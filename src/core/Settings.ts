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
