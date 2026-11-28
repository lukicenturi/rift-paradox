/**
 * Names in dialogue: people and places are shown in bold color, so that the player learns them.
 * People: warm gold. Places: teal. The longest name wins ("Mara Venn" before "Mara").
 * It works on a half-typed line too: the highlight grows with the typewriter.
 */

type Kind = 'person' | 'place';

const TERMS: [string, Kind][] = [
  ['Commander Ilse Rourke', 'person'],
  ['Commander Rourke', 'person'],
  ['Ilse Rourke', 'person'],
  ['Mara Venn', 'person'],
  ['Dosh Okafor', 'person'],
  ['Halden Relay Station', 'place'],
  ['Halden Station', 'place'],
  ['Oro Station', 'place'],
  ['Mara', 'person'],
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
];

const KIND = new Map(TERMS.map(([t, k]) => [t, k]));
// Longest first, whole words only (so "Dad" is not found inside another word).
const RE = new RegExp(`\\b(${TERMS.map(([t]) => t.replace(/ /g, '\\s')).join('|')})\\b`, 'g');

interface Span {
  start: number;
  end: number;
  kind: Kind;
}

function spans(text: string): Span[] {
  const out: Span[] = [];
  for (const m of text.matchAll(RE)) out.push({ start: m.index!, end: m.index! + m[0].length, kind: KIND.get(m[0].replace(/\s/g, ' ')) ?? 'person' });
  return out;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The first `n` characters of `text` as HTML, with the names marked. */
export function highlight(text: string, n = text.length): string {
  const limit = Math.min(n, text.length);
  let html = '';
  let at = 0;
  for (const s of spans(text)) {
    if (s.start >= limit) break;
    html += esc(text.slice(at, s.start));
    html += `<span class="hl-${s.kind}">${esc(text.slice(s.start, Math.min(s.end, limit)))}</span>`;
    at = Math.min(s.end, limit);
  }
  return html + esc(text.slice(at, limit));
}
