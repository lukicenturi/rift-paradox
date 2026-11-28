import { describe, it, expect } from 'vitest';
import { highlight } from '../src/ui/Highlight';

describe('names in dialogue', () => {
  it('marks people and places', () => {
    expect(highlight("Dad sent the seeds from Tessaly.")).toBe('<span class="hl-person">Dad</span> sent the seeds from <span class="hl-place">Tessaly</span>.');
  });

  it('the longest name wins, and a possessive keeps the mark on the name', () => {
    expect(highlight('I am Bella Venn.')).toBe('I am <span class="hl-person">Bella Venn</span>.');
    expect(highlight("Bella's garden")).toBe('<span class="hl-person">Bella</span>&#39;s garden'.replace('&#39;', "'"));
  });

  it('works on a half-typed line', () => {
    expect(highlight('Elias lives on Tessaly.', 3)).toBe('<span class="hl-person">Eli</span>');
    expect(highlight('Elias lives on Tessaly.', 18)).toBe('<span class="hl-person">Elias</span> lives on <span class="hl-place">Tes</span>');
  });

  it('does not mark a name inside another word, or lower-case "dad"', () => {
    expect(highlight('Daddy and our dad.')).toBe('Daddy and our dad.');
  });
});

describe('years and numbers in the field log', () => {
  it('colors the three years, and marks other years, numbers and codes', () => {
    const h = highlight('In 2614 the code is 4-1-1-2. Power is 40% since 2608.', undefined, true);
    expect(h).toContain('<span class="hl-past">2614</span>');
    expect(h).toContain('<span class="hl-num">4-1-1-2</span>');
    expect(h).toContain('<span class="hl-num">40%</span>');
    expect(h).toContain('<span class="hl-year">2608</span>');
  });

  it('dialogue does not mark numbers unless asked', () => {
    expect(highlight('In 2914.')).toBe('In 2914.');
  });

  it('marks the number in a name like RIFT-7 or GEN-1', () => {
    expect(highlight('RIFT-7 and GEN-1', undefined, true)).toBe('<span class="hl-rift">RIFT</span>-<span class="hl-num">7</span> and GEN-<span class="hl-num">1</span>');
  });
});

describe('the Rift', () => {
  it('is marked red, also with a possessive', () => {
    expect(highlight("The Rift grows. Ring 2 needs the Rift's symbol.")).toBe(
      'The <span class="hl-rift">Rift</span> grows. Ring 2 needs the <span class="hl-rift">Rift</span>\'s symbol.',
    );
  });
});

describe('the Rift in any case', () => {
  it('marks "a rift" and "RIFT" too, but not a word that only contains it', () => {
    expect(highlight('There is a rift. RIFT: OPEN. Drifting.')).toBe('There is a <span class="hl-rift">rift</span>. <span class="hl-rift">RIFT</span>: OPEN. Drifting.');
  });
});

describe('keys in messages', () => {
  it('shows "Press F" and a key in brackets as key caps, and keeps the year colors', () => {
    const h = highlight('Press 2 to go back to 2914. Crouch (C) to get through.', 999, true);
    expect(h).toContain('Press <b class="kc">2</b> to go back');
    expect(h).toContain('<span class="hl-present">2914</span>');
    expect(h).toContain('Crouch <b class="kc">C</b> to get');
  });

  it('does not mark normal words in brackets or after "hold"', () => {
    const h = highlight('Hold up the tracker (Past). Pipe A works.', 999, true);
    expect(h).not.toContain('kc');
  });
});
