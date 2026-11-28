/**
 * One clock for the lander alarm, so that the siren and the red lights keep the same beat.
 * Each cycle: the siren sounds and the lights come on together, hold, and fade as the siren ends.
 */
export const ALARM_PERIOD = 1.25;

/** The number of the alarm cycle at this game time (a new number = a new siren). */
export function alarmCycle(time: number): number {
  return Math.floor(time / ALARM_PERIOD);
}

/** The brightness of the alarm lights at this game time, 0 to 1. It matches the siren's sound envelope. */
export function alarmLight(time: number): number {
  const t = (time % ALARM_PERIOD) * (1.25 / ALARM_PERIOD);
  if (t < 0.05) return t / 0.05; // Attack, with the siren.
  if (t < 0.8) return 1; // Hold, while the siren sounds.
  if (t < 1.0) return 1 - (t - 0.8) / 0.2; // Release, with the siren.
  return 0;
}
