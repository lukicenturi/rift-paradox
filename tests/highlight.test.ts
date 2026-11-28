import { describe, it, expect } from 'vitest';
import { highlight } from '../src/ui/Highlight';

describe('names in dialogue', () => {
  it('marks people and places', () => {
    expect(highlight("Dad sent the seeds from Tessaly.")).toBe('<span class="hl-person">Dad</span> sent the seeds from <span class="hl-place">Tessaly</span>.');
  });

  it('the longest name wins, and a possessive keeps the mark on the name', () => {
    expect(highlight('I am Mara Venn.')).toBe('I am <span class="hl-person">Mara Venn</span>.');
    expect(highlight("Mara's garden")).toBe('<span class="hl-person">Mara</span>&#39;s garden'.replace('&#39;', "'"));
  });

  it('works on a half-typed line', () => {
    expect(highlight('Elias lives on Tessaly.', 3)).toBe('<span class="hl-person">Eli</span>');
    expect(highlight('Elias lives on Tessaly.', 18)).toBe('<span class="hl-person">Elias</span> lives on <span class="hl-place">Tes</span>');
  });

  it('does not mark a name inside another word, or lower-case "dad"', () => {
    expect(highlight('Daddy and our dad.')).toBe('Daddy and our dad.');
  });
});
