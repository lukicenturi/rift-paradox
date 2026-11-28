import { describe, it, expect } from 'vitest';
import { MouseFilter } from '../src/core/Input';

describe('mouse spikes under pointer lock', () => {
  it('drops the first event after the lock, and a single huge jump in normal movement', () => {
    const f = new MouseFilter();
    f.reset();
    expect(f.accept(40, 0)).toBe(false); // The first event after the lock.
    for (let i = 0; i < 10; i++) expect(f.accept(5, 2)).toBe(true);
    expect(f.accept(-480, 300)).toBe(false); // The spike.
    expect(f.accept(5, 2)).toBe(true);
  });

  it('keeps a fast real flick, which grows over a few events', () => {
    const f = new MouseFilter();
    f.reset();
    f.accept(0, 0);
    for (const dx of [10, 25, 50, 90, 140, 180, 160, 100]) expect(f.accept(dx, 0)).toBe(true);
  });
});
