/** A small in-world screen with a canvas texture. It redraws only when its text changes. */
import * as THREE from 'three';
import { drawSeg } from '../ui/SevenSeg';
import { rbox } from './Geo';

export interface ScreenContent {
  lines: string[];
  color: string;
  bg: string;
  /** Optional bar from 0 to 1 (for gauges). */
  bar?: number;
  barColor?: string;
}

export class Screen {
  readonly mesh: THREE.Mesh;
  private canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private key = '';
  private material: THREE.MeshBasicMaterial;

  constructor(w: number, h: number, res = 320) {
    this.canvas.width = res;
    this.canvas.height = Math.round(res * (h / w));
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.material);
    addBezel(this.mesh, w, h);
  }

  /** Draw freely on the canvas. It redraws only when the key changes. */
  draw(key: string, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void): void {
    if (key === this.key) return;
    this.key = key;
    this.material.color.setScalar(1);
    fn(this.canvas.getContext('2d')!, this.canvas.width, this.canvas.height);
    this.tex.needsUpdate = true;
  }

  set(c: ScreenContent, brightness = 1): void {
    this.material.color.setScalar(brightness);
    const key = JSON.stringify(c);
    if (key === this.key) return;
    this.key = key;
    const g = this.canvas.getContext('2d')!;
    const W = this.canvas.width;
    const H = this.canvas.height;
    g.fillStyle = c.bg;
    g.fillRect(0, 0, W, H);
    // Scan lines.
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2);
    g.fillStyle = c.color;
    const fs = Math.min(30, Math.floor((H - 20) / Math.max(1, c.lines.length + (c.bar !== undefined ? 1 : 0)) / 1.2));
    g.font = `400 ${fs}px "Share Tech Mono", monospace`;
    g.textBaseline = 'top';
    c.lines.forEach((l, i) => g.fillText(l, 14, 10 + i * fs * 1.2));
    if (c.bar !== undefined) {
      const y = H - fs - 10;
      g.strokeStyle = c.color;
      g.lineWidth = 2;
      g.strokeRect(14, y, W - 28, fs * 0.8);
      g.fillStyle = c.barColor ?? c.color;
      g.fillRect(16, y + 2, (W - 32) * Math.min(1, Math.max(0, c.bar)), fs * 0.8 - 4);
    }
    this.tex.needsUpdate = true;
  }
}

export const SCREEN_DARK: ScreenContent = { lines: [], color: '#000', bg: '#0b0f14' };

/** The colors of an instrument readout: lit segment, unlit segment. */
export type ReadTone = 'good' | 'warn' | 'bad' | 'info' | 'violet';
const SEG: Record<ReadTone, [string, string]> = {
  good: ['#7dffb0', 'rgba(125,255,176,0.08)'],
  warn: ['#ffc24a', 'rgba(255,194,74,0.09)'],
  bad: ['#ff5a40', 'rgba(255,90,64,0.10)'],
  info: ['#8fc4ff', 'rgba(143,196,255,0.08)'],
  violet: ['#c8a8ff', 'rgba(200,168,255,0.09)'],
};

export interface Readout {
  /** A small engraved title at the top. */
  title?: string;
  /** Each row: a label on the left, seven-segment digits in a dark window on the right. */
  rows: { label: string; value: string; unit?: string; tone: ReadTone }[];
  /** A text line at the bottom, with a status lamp. */
  foot?: string;
  footTone?: ReadTone;
  /** Bad values blink: false = the off half of the blink. */
  blinkOn?: boolean;
}

/** Draw an instrument readout (redraws only when it changes). */
export function drawReadout(screen: Screen, r: Readout): void {
  const blink = r.blinkOn ?? true;
  const anyBad = r.rows.some((x) => x.tone === 'bad') || r.footTone === 'bad';
  screen.draw(JSON.stringify([r.title, r.rows, r.foot, r.footTone, anyBad ? blink : true]), (g, W, H) => {
    const k = W / 640; // Everything is laid out for a 640 px wide canvas.
    g.fillStyle = '#1c1f25';
    g.fillRect(0, 0, W, H);
    let top = 10 * k;
    if (r.title) {
      g.fillStyle = '#e3c565';
      g.font = `700 ${26 * k}px "Chakra Petch", sans-serif`;
      g.textBaseline = 'middle';
      g.fillText(r.title, 22 * k, top + 18 * k);
      top += 42 * k;
    }
    const footH = r.foot ? 56 * k : 0;
    const rowH = (H - top - footH - 8 * k) / r.rows.length;
    r.rows.forEach((row, i) => {
      const y = top + i * rowH;
      const [on, off] = SEG[row.tone];
      const dark = row.tone === 'bad' && !blink;
      g.fillStyle = '#9aa1ab';
      g.font = `600 ${Math.min(30, rowH * 0.32 / k) * k}px "Chakra Petch", sans-serif`;
      g.textBaseline = 'middle';
      g.fillText(row.label, 22 * k, y + rowH / 2);
      const lx = 200 * k;
      const lw = W - lx - 20 * k;
      g.fillStyle = '#070a09';
      g.fillRect(lx, y + 5 * k, lw, rowH - 10 * k);
      g.strokeStyle = 'rgba(255,255,255,0.08)';
      g.strokeRect(lx + 0.5, y + 5.5 * k, lw - 1, rowH - 11 * k);
      // The digits fill the window: as tall as the row allows, but never wider than the window.
      const chars = [...row.value];
      const digits = chars.filter((ch) => ch !== ':' && ch !== '.').length;
      const colons = chars.filter((ch) => ch === ':').length;
      const room = lw - 48 * k - (row.unit ? 80 * k : 0);
      const dh = Math.min(rowH - 30 * k, (room * 70) / (digits * 50 + colons * 22));
      drawSeg(g, row.value, lx + 24 * k, y + (rowH - dh) / 2, dh, dark ? off : on, off);
      if (row.unit) {
        g.fillStyle = dark ? off : on;
        g.font = `400 ${34 * k}px "Share Tech Mono", monospace`;
        g.textBaseline = 'alphabetic';
        g.fillText(row.unit, lx + lw - 70 * k, y + rowH - 16 * k);
      }
    });
    if (r.foot) {
      const [lc] = SEG[r.footTone ?? 'good'];
      const y = H - footH / 2 - 4 * k;
      g.fillStyle = r.footTone === 'bad' && !blink ? '#3a1a14' : lc;
      g.beginPath();
      g.arc(30 * k, y, 11 * k, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#cfd3d8';
      g.font = `400 ${28 * k}px "Share Tech Mono", monospace`;
      g.textBaseline = 'middle';
      g.fillText(r.foot, 54 * k, y);
    }
  });
}

// ---------- The bezel: what makes a flat picture look like a real screen ----------

let shared: {
  frame: THREE.MeshStandardMaterial;
  lip: THREE.MeshStandardMaterial;
  screw: THREE.MeshStandardMaterial;
  led: THREE.MeshStandardMaterial;
  glass: THREE.MeshBasicMaterial;
} | null = null;

/** The glass: darker at the edges (the inner shadow of the frame) and one soft diagonal reflection. */
function glassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const edge = g.createRadialGradient(128, 128, 60, 128, 128, 190);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 256, 256);
  for (const [x, w, a] of [
    [40, 70, 0.07],
    [125, 20, 0.05],
  ] as const) {
    g.save();
    g.translate(128, 128);
    g.rotate(-0.6);
    const streak = g.createLinearGradient(x - 128 - w / 2, 0, x - 128 + w / 2, 0);
    streak.addColorStop(0, 'rgba(255,255,255,0)');
    streak.addColorStop(0.5, `rgba(255,255,255,${a})`);
    streak.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = streak;
    g.fillRect(x - 128 - w / 2, -256, w, 512);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function materialsForBezel() {
  if (!shared)
    shared = {
      frame: new THREE.MeshStandardMaterial({ color: 0x2b2f37, roughness: 0.55, metalness: 0.35 }),
      lip: new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.8 }),
      screw: new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.35, metalness: 0.8 }),
      led: new THREE.MeshStandardMaterial({ color: 0x40ff90, emissive: 0x40ff90, emissiveIntensity: 1.6 }),
      glass: new THREE.MeshBasicMaterial({ map: glassTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    };
  return shared;
}

/** A frame around the display plane, a back housing, corner screws, a power light and the glass. */
function addBezel(display: THREE.Mesh, w: number, h: number): void {
  const m = materialsForBezel();
  const b = Math.max(0.035, Math.min(w, h) * 0.07); // Border width.
  const depth = 0.05;
  // The back housing: a rounded box behind the display.
  const back = new THREE.Mesh(rbox(w + 2 * b, h + 2 * b, depth, Math.min(0.04, b * 0.8)), m.frame);
  back.position.z = -depth / 2 - 0.004;
  display.add(back);
  // The front frame: four bars that stand a little in front of the glass, so the display sits inside.
  const bar = (bw: number, bh: number, x: number, y: number) => {
    const piece = new THREE.Mesh(rbox(bw, bh, 0.022, 0.008), m.frame);
    piece.position.set(x, y, 0.006);
    display.add(piece);
  };
  bar(w + 2 * b, b, 0, h / 2 + b / 2);
  bar(w + 2 * b, b, 0, -h / 2 - b / 2);
  bar(b, h, -w / 2 - b / 2, 0);
  bar(b, h, w / 2 + b / 2, 0);
  // A thin dark lip where the glass meets the frame.
  const lipW = Math.min(0.008, b * 0.2);
  for (const [lw, lh, x, y] of [
    [w, lipW, 0, h / 2 - lipW / 2],
    [w, lipW, 0, -h / 2 + lipW / 2],
    [lipW, h, -w / 2 + lipW / 2, 0],
    [lipW, h, w / 2 - lipW / 2, 0],
  ] as const) {
    const lip = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), m.lip);
    lip.position.set(x, y, 0.002);
    display.add(lip);
  }
  // Four screws in the corners of the frame.
  const r = Math.min(0.009, b * 0.18);
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.006, 10).rotateX(Math.PI / 2), m.screw);
    screw.position.set(sx * (w / 2 + b / 2), sy * (h / 2 + b / 2), 0.019);
    display.add(screw);
  }
  // A small power light in the bottom frame, on the right.
  const led = new THREE.Mesh(new THREE.SphereGeometry(Math.min(0.007, b * 0.15), 8, 6), m.led);
  led.position.set(w / 2 - b * 0.6, -h / 2 - b / 2, 0.019);
  display.add(led);
  // The glass over the picture.
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m.glass);
  glass.position.z = 0.003;
  glass.renderOrder = 1;
  display.add(glass);
}
