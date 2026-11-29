import { describe, it, expect } from 'vitest';
import { PIECES, pickPiece, pickTint, type MusicPiece } from '../src/audio/Music';
import { derive, type WorldContext } from '../src/state/Causality';
import { WorldState, type Facts } from '../src/state/WorldState';
import type { Timeline } from '../src/state/types';
import { RESONANCE, TESSALY } from '../src/state/glyphs';

/** A world context with some facts changed. */
function ctx(timeline: Timeline, change: Partial<Facts> = {}): WorldContext {
  const facts = { ...new WorldState().snapshot(), ...change };
  return { timeline, facts, d: derive(facts) };
}
const stable: Partial<Facts> = { generatorRepaired: true, valveRadiatorOpen: true, valveReservoirOpen: false, shutterOpen: true };
const sent: Partial<Facts> = { ...stable, ring2: RESONANCE, ring3: TESSALY };

describe('music', () => {
  it('each melody and each cello line has the length of its chords', () => {
    const beats = (notes: (readonly [number | null, number])[]) => notes.reduce((sum, n) => sum + n[1], 0);
    for (const [name, p] of Object.entries(PIECES)) {
      const total = p.chords.length * (p.beatsPerChord ?? 4);
      for (const m of p.melodies) expect(beats(m), name).toBe(total);
      if (p.cello) expect(beats(p.cello), name).toBe(total);
      // The bent pad reads 2 notes of each chord. The left hand of the piano reads 3.
      for (const c of p.chords) expect(c.notes.length, name).toBeGreaterThanOrEqual(p.hand ? 3 : 2);
    }
  });

  it('the piece follows the state of the world', () => {
    const cases: [MusicPiece | null, WorldContext, number][] = [
      [null, ctx('present'), -1],
      ['wake', ctx('present'), 0],
      ['present-dark', ctx('present'), 1],
      ['present-flooded', ctx('present', { generatorRepaired: true, valveReservoirOpen: true }), 1],
      ['present-burned', ctx('present', { generatorRepaired: true, valveReservoirOpen: false }), 1],
      ['present-powered', ctx('present', stable), 2],
      ['present-grief', ctx('present', { ...stable, seenBellaRemains: true }), 2],
      ['present-late', ctx('present', { ...stable, seenBellaRemains: true }), 4],
      ['present-torn', ctx('present', sent), 3],
      ['present-held', ctx('present', { ...stable, governorCell: 'wren' }), 4],
      ['past-1', ctx('past'), 1],
      ['past-danger', ctx('past', { generatorRepaired: true, valveReservoirOpen: true }), 1],
      ['past-2', ctx('past', stable), 2],
      ['past-letter', ctx('past', { ...stable, commsRepaired: true }), 2],
      ['past-3', ctx('past', stable), 3],
      ['past-risk', ctx('past', sent), 3],
      ['past-4', ctx('past', stable), 4],
      ['past-vigil', ctx('past', { ...stable, governorCell: 'lantern' }), 4],
      ['future-green', ctx('future'), 3],
      ['future-frozen', ctx('future', { generatorRepaired: true, valveReservoirOpen: true }), 3],
      ['future-ash', ctx('future', { generatorRepaired: true, valveReservoirOpen: false }), 3],
      ['future-seam', ctx('future', sent), 3],
      ['future-held', ctx('future', { ...stable, governorCell: 'wren' }), 4],
    ];
    for (const [want, c, act] of cases) expect(pickPiece(c, act, null), String(want)).toBe(want);
    expect(pickPiece(ctx('past'), 4, 'dosh')).toBe('end-dosh');
  });

  it('the choices give the music a colour', () => {
    expect(pickTint(ctx('past'), null)).toBe('plain');
    expect(pickTint(ctx('past', { recyclerFixed: true, commsRepaired: true, toldFault: true }), null)).toBe('warm');
    expect(pickTint(ctx('past', { recyclerFixed: true, commsRepaired: true, toldFault: true, replyRefused: true }), null)).toBe('shadow');
    expect(pickTint(ctx('past', { recyclerFixed: true, commsRepaired: true, toldFault: true }), 'restore')).toBe('plain');
  });
});
