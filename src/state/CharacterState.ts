/**
 * The state of each character in each timeline. It comes from the causal model,
 * so a change in the history of a character also changes the other timelines.
 */
import type { WorldContext } from './Causality';

export type BellaForm = 'alive' | 'hologram' | 'absent';
export type BellaSpot = 'tree' | 'recycler' | 'bench' | 'lantern';
export type BellaMood = 'busy' | 'curious' | 'warm' | 'anxious';

export interface BellaState {
  form: BellaForm;
  spot: BellaSpot;
  mood: BellaMood;
}

export const BELLA_SPOTS: Record<BellaSpot, { x: number; z: number; face: number }> = {
  /** At the south-west side of the planter, so that she is the first thing you see when you come into the hall. */
  tree: { x: -2.6, z: 4.6, face: Math.atan2(1.8, -1.2) },
  recycler: { x: -0.8, z: 0.1, face: Math.PI },
  bench: { x: -11.6, z: -8.2, face: -Math.PI / 2 },
  lantern: { x: -6.2, z: -7.0, face: Math.PI },
};

export function bellaState(c: WorldContext): BellaState {
  if (c.timeline === 'present') return { form: 'absent', spot: 'lantern', mood: 'busy' };
  if (c.timeline === 'future') {
    // Bella left a recording only in the history where she survived.
    return { form: c.d.bellaSurvived ? 'hologram' : 'absent', spot: 'lantern', mood: 'warm' };
  }
  const f = c.facts;
  // At her tree when you first meet her (she looks at its leaves), and at the air machine when she asks for help with it.
  const atFan = f.fanAsked && !f.recyclerFixed;
  const spot: BellaSpot = !f.metBella ? 'tree' : atFan ? 'recycler' : c.d.coolingRerouted ? 'lantern' : 'bench';
  let mood: BellaMood = 'busy';
  if (f.hasTorqueKey) mood = 'curious';
  if (f.lantern1) mood = 'warm';
  if (f.heardRecording && !f.bellaKnows) mood = 'anxious';
  return { form: 'alive', spot, mood };
}
