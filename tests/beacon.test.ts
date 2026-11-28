import { describe, it, expect } from 'vitest';
import { derive } from '../src/state/Causality';
import { DEFAULT_FACTS, type Facts } from '../src/state/WorldState';
import { currentObjective } from '../src/mission/Mission';

const f = (p: Partial<Facts>): Facts => ({ ...DEFAULT_FACTS, ...p });

describe('the beacon cell', () => {
  it('after the cell goes back into the beacon, the hint says how to travel again', () => {
    const facts = f({ hatchOpen: true, hasChronometer: true, chronoPowered: false, cellReturned: true, pastUnlocked: true });
    expect(currentObjective(facts, derive(facts)).text).toMatch(/back in the beacon/);
  });

  it('before the first take, the hint is the usual one', () => {
    const facts = f({ hatchOpen: true, hasChronometer: true });
    expect(currentObjective(facts, derive(facts)).text).toMatch(/Take the power cell/);
  });
});
