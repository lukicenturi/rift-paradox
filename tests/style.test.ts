import { describe, it, expect } from 'vitest';

/** Every source file of the game, the tests and the page, as text. */
const sources = import.meta.glob(['../src/**/*.{ts,css}', './*.ts', '../index.html'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('house style', () => {
  it('reads the game files', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(30);
  });

  it('the game never uses an em dash or an en dash', () => {
    const bad = Object.entries(sources)
      .filter(([, text]) => /[\u2013\u2014]/.test(text))
      .map(([path]) => path);
    expect(bad).toEqual([]);
  });
});
