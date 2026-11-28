/**
 * Names in dialogue: people and places are shown in bold color, so that the player learns them.
 * People: warm gold. Places: teal. The Rift: red, because it is dangerous. The longest name wins ("Bella Venn" before "Bella").
 * It works on a half-typed line too: the highlight grows with the typewriter.
 */

type Kind = 'person' | 'place' | 'rift' | 'past' | 'present' | 'future' | 'year' | 'num' | 'key';

const TERMS: [string, Kind][] = [
  ['Commander Ilse Rourke', 'person'],
  ['Commander Rourke', 'person'],
  ['Ilse Rourke', 'person'],
  ['Bella Venn', 'person'],
  ['Dosh Okafor', 'person'],
  ['Halden Relay Station', 'place'],
  ['Halden Station', 'place'],
  ['Oro Station', 'place'],
  ['Bella', 'person'],
  ['Venn', 'person'],
  ['Dosh', 'person'],
  ['Okafor', 'person'],
  ['Rourke', 'person'],
  ['Elias', 'person'],
  ['Dad', 'person'],
  ['Tessaly', 'place'],
  ['Halden', 'place'],
  ['Ostra', 'place'],
  ['Kesh', 'place'],
  ['Rift', 'rift'],
  ['rift', 'rift'],
  ['RIFT', 'rift'],
];

const KIND = new Map(TERMS.map(([t, k]) => [t, k]));
// Longest first, whole words only (so "Dad" is not found inside another word).
const RE = new RegExp(`\\b(${TERMS.map(([t]) => t.replace(/ /g, '\\s')).join('|')})\\b`, 'g');

interface Span {
  start: number;
  end: number;
  kind: Kind;
}

/** Years (the three times have their own color) and numbers: 40%, 300, 7, a code like 4-1-1-2. */
const YEAR_KIND: Record<string, Kind> = { '2614': 'past', '2914': 'present', '3207': 'future' };
const NUM_RE = /\b(\d+(?:-\d+)+|\d+(?:[.,]\d+)?%?)(?![\w-])/g;

/**
 * Keys that the player presses: "Press F", "hold C", and a key in brackets: "crouch (C)", "the present (2)".
 * They are shown as small key caps, like the controls on the start screen.
 */
const KEYS = 'Tab|Esc|Space|Shift|Wheel|[A-Z]|[1-3]';
const PRESS_RE = new RegExp(`\\b(?:[Pp]ress|[Hh]old)\\s+(${KEYS})\\b`, 'g');
const PAREN_RE = new RegExp(`\\((${KEYS})\\)`, 'g');

function spans(text: string, numbers: boolean): Span[] {
  const out: Span[] = [];
  const free = (start: number, end: number) => !out.some((s) => start < s.end && end > s.start);
  for (const m of text.matchAll(PRESS_RE)) {
    const start = m.index! + m[0].length - m[1].length;
    out.push({ start, end: start + m[1].length, kind: 'key' });
  }
  for (const m of text.matchAll(PAREN_RE)) if (free(m.index!, m.index! + m[0].length)) out.push({ start: m.index!, end: m.index! + m[0].length, kind: 'key' });
  for (const m of text.matchAll(RE)) {
    if (!free(m.index!, m.index! + m[0].length)) continue;
    out.push({ start: m.index!, end: m.index! + m[0].length, kind: KIND.get(m[0].replace(/\s/g, ' ')) ?? 'person' });
  }
  if (numbers)
    for (const m of text.matchAll(NUM_RE)) {
      const start = m.index!;
      const end = start + m[0].length;
      if (out.some((s) => start < s.end && end > s.start)) continue;
      const kind: Kind = /^\d{4}$/.test(m[0]) && +m[0] >= 2500 && +m[0] <= 3300 ? (YEAR_KIND[m[0]] ?? 'year') : 'num';
      out.push({ start, end, kind });
    }
  return out.sort((a, b) => a.start - b.start);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The first `n` characters of `text` as HTML, with the names and the keys marked.
 * With `numbers`, years and numbers are marked too (the field log, the messages and the thoughts).
 */
export function highlight(text: string, n = text.length, numbers = false): string {
  const limit = Math.min(n, text.length);
  let html = '';
  let at = 0;
  for (const s of spans(text, numbers)) {
    if (s.start >= limit) break;
    html += esc(text.slice(at, s.start));
    const part = text.slice(s.start, Math.min(s.end, limit));
    // A key cap shows the key alone, without the brackets around it.
    html += s.kind === 'key' ? `<b class="kc">${esc(part.replace(/[()]/g, ''))}</b>` : `<span class="hl-${s.kind}">${esc(part)}</span>`;
    at = Math.min(s.end, limit);
  }
  return html + esc(text.slice(at, limit));
}
