/**
 * Seven-segment digits, like on an old calculator or an instrument panel.
 * Each digit has all 7 segments; the unlit ones show faintly, and only the needed ones glow.
 *    a
 *  f   b
 *    g
 *  e   c
 *    d
 * Used for the cooling gauge (in the world on a canvas, and in the reader as SVG).
 */

const MAP: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  ' ': '',
  A: 'abcefg',
  C: 'adef',
  E: 'adefg',
  F: 'aefg',
  H: 'bcefg',
  I: 'ef',
  L: 'def',
  O: 'abcdef',
  P: 'abefg',
  S: 'afgcd',
  U: 'bcdef',
  r: 'eg',
  b: 'cdefg',
  d: 'bcdeg',
  y: 'bcdfg',
  t: 'defg',
  n: 'ceg',
  o: 'cdeg',
  h: 'cefg',
};

/** The 7 segments of one digit as polygons, in a 40 × 70 box. */
const W = 40;
const H = 70;
const T = 7; // Segment thickness.
function hseg(x: number, y: number, len: number): number[][] {
  const h = T / 2;
  return [
    [x, y],
    [x + h, y - h],
    [x + len - h, y - h],
    [x + len, y],
    [x + len - h, y + h],
    [x + h, y + h],
  ];
}
function vseg(x: number, y: number, len: number): number[][] {
  const h = T / 2;
  return [
    [x, y],
    [x + h, y + h],
    [x + h, y + len - h],
    [x, y + len],
    [x - h, y + len - h],
    [x - h, y + h],
  ];
}
const G = 1.5; // The small gap between segments.
const SEGS: Record<string, number[][]> = {
  a: hseg(T / 2 + G, T / 2, W - T - 2 * G),
  b: vseg(W - T / 2, T / 2 + G, H / 2 - T / 2 - 2 * G),
  c: vseg(W - T / 2, H / 2 + G, H / 2 - T / 2 - 2 * G),
  d: hseg(T / 2 + G, H - T / 2, W - T - 2 * G),
  e: vseg(T / 2, H / 2 + G, H / 2 - T / 2 - 2 * G),
  f: vseg(T / 2, T / 2 + G, H / 2 - T / 2 - 2 * G),
  g: hseg(T / 2 + G, H / 2, W - T - 2 * G),
};
// A slight forward slant, like real displays.
const SLANT = 0.1;
const slant = ([x, y]: number[]) => [x + (H - y) * SLANT, y];

/** One line of digits as an SVG string (height = 1em by default; the color comes from CSS). */
export function segSvg(text: string): string {
  const step = W + 10;
  const chars = [...text];
  let x = 0;
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '.') continue;
    if (ch === ':') {
      // A colon: two dots, half a digit wide.
      for (const cy of [H * 0.3, H * 0.7]) out += `<circle class="on" cx="${x + 10}" cy="${cy}" r="${T / 2 + 0.5}"/>`;
      x += 22;
      continue;
    }
    const on = MAP[ch] ?? '';
    const dot = chars[i + 1] === '.';
    for (const [k, poly] of Object.entries(SEGS)) {
      const pts = poly.map(slant).map(([px, py]) => `${(px + x).toFixed(1)},${py.toFixed(1)}`).join(' ');
      out += `<polygon class="${on.includes(k) ? 'on' : 'off'}" points="${pts}"/>`;
    }
    out += `<circle class="${dot ? 'on' : 'off'}" cx="${x + W + 4}" cy="${H - T / 2}" r="${T / 2}"/>`;
    x += step;
  }
  return `<svg class="seg" viewBox="-2 -2 ${x + 4} ${H + 4}" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
}

/** Draw one line of digits on a canvas. h = digit height in pixels. Returns the width drawn. */
export function drawSeg(g: CanvasRenderingContext2D, text: string, x0: number, y0: number, h: number, on: string, off: string): number {
  const s = h / H;
  const step = (W + 10) * s;
  const chars = [...text];
  let x = x0;
  const poly = (pts: number[][], color: string, glow: boolean) => {
    g.beginPath();
    pts.map(slant).forEach(([px, py], j) => (j ? g.lineTo(x + px * s, y0 + py * s) : g.moveTo(x + px * s, y0 + py * s)));
    g.closePath();
    g.fillStyle = color;
    g.shadowColor = glow ? color : 'transparent';
    g.shadowBlur = glow ? h * 0.18 : 0;
    g.fill();
  };
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '.') continue;
    if (ch === ':') {
      g.fillStyle = on;
      for (const cy of [H * 0.3, H * 0.7]) {
        g.beginPath();
        g.arc(x + 10 * s, y0 + cy * s, (T / 2 + 0.5) * s, 0, Math.PI * 2);
        g.fill();
      }
      x += 22 * s;
      continue;
    }
    const lit = MAP[ch] ?? '';
    for (const [k, pts] of Object.entries(SEGS)) poly(pts, lit.includes(k) ? on : off, lit.includes(k));
    if (chars[i + 1] === '.') {
      g.beginPath();
      g.arc(x + (W + 4) * s, y0 + (H - T / 2) * s, (T / 2) * s, 0, Math.PI * 2);
      g.fillStyle = on;
      g.fill();
    }
    x += step;
  }
  g.shadowBlur = 0;
  return x - x0;
}
