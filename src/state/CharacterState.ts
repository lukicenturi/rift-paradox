/**
 * The state of each character in each timeline. It comes from the causal model,
 * so a change in the history of a character also changes the other timelines.
 */
import type { WorldContext } from './Causality';

export type MaraForm = 'alive' | 'hologram' | 'absent';
export type MaraSpot = 'recycler' | 'bench' | 'lantern';
export type MaraMood = 'busy' | 'curious' | 'warm' | 'anxious';

export interface MaraState {
  form: MaraForm;
  spot: MaraSpot;
  mood: MaraMood;
}

export const MARA_SPOTS: Record<MaraSpot, { x: number; z: number; face: number }> = {
  recycler: { x: -8.05, z: 2.4, face: -Math.PI / 2 },
  bench: { x: -11.6, z: -8.2, face: -Math.PI / 2 },
  lantern: { x: -6.2, z: -7.0, face: Math.PI },
};

export function maraState(c: WorldContext): MaraState {
  if (c.timeline === 'present') return { form: 'absent', spot: 'lantern', mood: 'busy' };
  if (c.timeline === 'future') {
    // Mara left a recording only in the history where she survived.
    return { form: c.d.maraSurvived ? 'hologram' : 'absent', spot: 'lantern', mood: 'warm' };
  }
  const f = c.facts;
  // At the air machine when you first meet her, and again when she asks for help with it.
  const atFan = !f.metMara || (f.fanAsked && !f.recyclerFixed);
  const spot: MaraSpot = atFan ? 'recycler' : c.d.coolingRerouted ? 'lantern' : 'bench';
  let mood: MaraMood = 'busy';
  if (f.hasTorqueKey) mood = 'curious';
  if (f.lantern1) mood = 'warm';
  if (f.heardRecording && !f.maraKnows) mood = 'anxious';
  return { form: 'alive', spot, mood };
}
