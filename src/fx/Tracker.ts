/**
 * The signal tracker in the player's hand: a small 3D device drawn over the scene (its own scene and camera).
 * Lowered, it rests in the lower right of the view. Raised (F), the player reads its screen.
 * The screen shows: no power, the signal search (a needle and a strength bar), or the years it can reach.
 */
import * as THREE from 'three';
import type { Timeline } from '../state/types';
import { buildTrackerModel } from '../world/TrackerModel';
import { drawSeg } from '../ui/SevenSeg';

export type TrackerScreen =
  | { kind: 'dead' }
  /** Listening for a signal: how well the tracker hears it now (aim and distance, 0..1), and the distance in meters. */
  | { kind: 'search'; reception: number; distance: number; label?: string }
  /** Near the Rift: loud noise, and no signal to follow (the Rift carries signals, it does not make one). */
  | { kind: 'noise'; level: number }
  | {
      kind: 'time';
      current: Timeline;
      /** The years that the tracker can reach, in key order. */
      reach: { key: string; t: Timeline }[];
      /** 0..1 while a time jump runs, else -1. */
      shift: number;
      target: Timeline | null;
    };

export interface TrackerState {
  visible: boolean;
  raised: boolean;
  screen: TrackerScreen;
  /** Player speed (m/s), walk-bob phase and mouse motion, for the hand sway. */
  speed: number;
  bob: number;
  mouseX: number;
  mouseY: number;
}

const YEAR: Record<Timeline, string> = { past: '2614', present: '2914', future: '3207' };
const COLOR: Record<Timeline, string> = { past: '#f0a848', present: '#8fb8e0', future: '#b99cff' };
/** The unlit segments: the same color, very faint. */
const faint = (hex: string) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},0.1)`;

/** Items that the player receives: they are shown for a moment in 3D, in front of the camera. */
export type ItemKind = 'relay' | 'key' | 'wrench' | 'keeper' | 'lantern-core' | 'wren-cell';

function itemModel(kind: ItemKind): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  // Low metalness: the overlay has no reflections, so very metallic materials would look black.
  const metal = new THREE.MeshStandardMaterial({ color: 0xaab3bd, metalness: 0.3, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a4050, metalness: 0.25, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd0a85a, metalness: 0.3, roughness: 0.4 });
  const glowMat = (c: number, k = 1) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k * 0.45 });
  switch (kind) {
    case 'relay':
      // A relay core: a metal cylinder with glowing rings and pins at one end.
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16), dark);
      for (const y of [-0.045, 0, 0.045]) add(new THREE.TorusGeometry(0.052, 0.008, 6, 20).rotateX(Math.PI / 2), glowMat(0x7fe0d0), 0, y, 0);
      add(new THREE.CylinderGeometry(0.035, 0.05, 0.03, 16), metal, 0, 0.095, 0);
      for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 6), brass, Math.cos(i * 1.57) * 0.02, -0.095, Math.sin(i * 1.57) * 0.02);
      break;
    case 'key':
      // The torque key: a T-handle with a square socket.
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 10), metal);
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd0402a, roughness: 0.5 }), 0, 0.1, 0);
      add(new THREE.BoxGeometry(0.035, 0.04, 0.035), dark, 0, -0.11, 0);
      break;
    case 'wrench': {
      const rust = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, metalness: 0.4, roughness: 0.8 });
      add(new THREE.BoxGeometry(0.025, 0.2, 0.012), rust);
      add(new THREE.TorusGeometry(0.03, 0.01, 6, 12, Math.PI * 1.5), rust, 0, 0.115, 0).rotation.z = Math.PI * 0.75;
      break;
    }
    case 'keeper': {
      // The Keeper: a brass box with a dial, a small window and a carry handle (same look as in the world).
      add(new THREE.BoxGeometry(0.16, 0.115, 0.12), brass);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf0e6cc }), -0.037, 0.006, 0.062);
      add(new THREE.BoxGeometry(0.004, 0.024, 0.004), new THREE.MeshStandardMaterial({ color: 0xb03a2a }), -0.037, 0.014, 0.068);
      add(new THREE.CircleGeometry(0.019, 14), new THREE.MeshStandardMaterial({ color: 0x2a3a3a, roughness: 0.2 }), 0.037, 0.01, 0.061);
      add(new THREE.TorusGeometry(0.028, 0.005, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: 0x3a2a18 }), 0, 0.058, 0);
      break;
    }
    case 'lantern-core': {
      add(new THREE.SphereGeometry(0.045, 18, 14), glowMat(0xffd28a, 3));
      for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.065, 0.005, 6, 24), brass).rotation.set(i * 1.05, i * 0.7, 0);
      break;
    }
    case 'wren-cell':
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.17, 16), glowMat(0x9ff0ff, 2.4));
      for (const y of [-0.09, 0.09]) add(new THREE.CylinderGeometry(0.046, 0.046, 0.02, 16), dark, 0, y, 0);
      break;
  }
  return g;
}

export class TrackerView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.01, 5);
  /** 0 = lowered, 1 = raised. */
  raise = 0;
  private readonly root = new THREE.Group();
  private readonly device = new THREE.Group();
  private readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly tex: THREE.CanvasTexture;
  private readonly cracks = document.createElement('canvas');
  private show = 0;
  private swayX = 0;
  private swayY = 0;
  private redraw = 0;
  private time = 0;
  private item: THREE.Group | null = null;
  private itemT = -1;

  constructor() {
    this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x3a2a20, 1.4));
    const key = new THREE.DirectionalLight(0xfff0dd, 1.6);
    key.position.set(-1, 2, 1.5);
    this.scene.add(key);

    this.canvas.width = 256;
    this.canvas.height = 256;
    this.g = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.drawCracks();

    // The device (the same model as on the ground and on the desk in 2914).
    this.device.add(buildTrackerModel(new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })).group);
    this.root.add(this.device);
    this.scene.add(this.root);
    this.root.visible = false;
  }

  /** Show an item that the player just received: it rises into view, turns, then sinks away. */
  showItem(kind: ItemKind): void {
    if (this.item) this.scene.remove(this.item);
    this.item = itemModel(kind);
    this.item.scale.setScalar(0.62);
    this.scene.add(this.item);
    this.itemT = 0;
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, s: TrackerState): void {
    this.time += dt;
    this.updateItem(dt);
    this.show += ((s.visible ? 1 : 0) - this.show) * Math.min(1, dt * 6);
    this.raise += ((s.raised && s.visible ? 1 : 0) - this.raise) * Math.min(1, dt * 7);
    this.root.visible = this.show > 0.01;
    if (!this.root.visible) return;

    // The hand sway: the device lags behind the mouse and bobs with the steps.
    this.swayX += (THREE.MathUtils.clamp(-s.mouseX * 0.0008, -0.04, 0.04) - this.swayX) * Math.min(1, dt * 8);
    this.swayY += (THREE.MathUtils.clamp(s.mouseY * 0.0008, -0.03, 0.03) - this.swayY) * Math.min(1, dt * 8);
    const walk = Math.min(1, s.speed / 3.4);
    const bobX = Math.sin(s.bob) * 0.008 * walk;
    const bobY = Math.abs(Math.cos(s.bob)) * 0.01 * walk;
    const k = smooth(this.raise);
    const shake = s.screen.kind === 'time' && s.screen.shift >= 0 ? Math.sin(this.time * 70) * 0.003 : 0;
    const hide = 1 - this.show;
    this.root.position.set(
      lerp(0.2, 0.0, k) + this.swayX + bobX + shake,
      lerp(-0.2, -0.075, k) + this.swayY - bobY * (1 - k * 0.6) - hide * 0.25,
      lerp(-0.4, -0.46, k),
    );
    this.root.rotation.set(lerp(-0.95, -0.12, k), lerp(-0.45, 0, k), lerp(-0.2, 0, k));

    this.redraw -= dt;
    if (this.redraw <= 0) {
      this.redraw = 1 / 24;
      this.drawScreen(s.screen);
      this.tex.needsUpdate = true;
    }
  }

  private updateItem(dt: number): void {
    if (!this.item || this.itemT < 0) return;
    this.itemT += dt;
    const t = this.itemT;
    const inK = Math.min(1, t / 0.5);
    const outK = Math.max(0, (t - 3.2) / 0.5);
    const ease = (k: number) => k * k * (3 - 2 * k);
    this.item.position.set(0.11, -0.3 + ease(inK) * 0.3 - ease(outK) * 0.35, -0.55);
    this.item.rotation.set(0.35, t * 1.3, 0.15);
    if (t > 3.7) {
      this.scene.remove(this.item);
      this.item = null;
      this.itemT = -1;
    }
  }

  // ---------- The screen ----------

  private drawCracks(): void {
    this.cracks.width = 256;
    this.cracks.height = 256;
    const g = this.cracks.getContext('2d')!;
    g.strokeStyle = 'rgba(230, 240, 255, 0.28)';
    g.lineWidth = 1.2;
    const crack = (x: number, y: number, a: number, len: number, depth: number) => {
      let px = x;
      let py = y;
      g.beginPath();
      g.moveTo(px, py);
      for (let i = 0; i < 6; i++) {
        a += (Math.sin(x * 13 + i * 7 + depth) * 0.5) * 0.8;
        px += Math.cos(a) * len / 6;
        py += Math.sin(a) * len / 6;
        g.lineTo(px, py);
        if (depth < 2 && i === 3) crack(px, py, a + 0.9, len * 0.5, depth + 1);
      }
      g.stroke();
    };
    for (let i = 0; i < 5; i++) crack(196, 44, 2.2 + i * 0.55, 90 + i * 14, 0);
  }

  private drawScreen(s: TrackerScreen): void {
    const g = this.g;
    const W = 256;
    g.fillStyle = s.kind === 'dead' ? '#050608' : '#08141a';
    g.fillRect(0, 0, W, W);
    if (s.kind !== 'dead') {
      // Scan lines.
      g.fillStyle = 'rgba(0, 0, 0, 0.25)';
      for (let y = 0; y < W; y += 3) g.fillRect(0, y, W, 1);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    if (s.kind === 'dead') {
      if (Math.sin(this.time * 3) > 0.3) {
        g.fillStyle = 'rgba(255, 80, 60, 0.55)';
        g.font = '24px "Share Tech Mono", monospace';
        g.fillText('NO POWER', W / 2, W / 2);
      }
    } else if (s.kind === 'noise') {
      // Static: grey snow, a shaking line, and the message.
      for (let i = 0; i < 260 * s.level + 40; i++) {
        const v = 120 + Math.floor(Math.random() * 135);
        g.fillStyle = `rgba(${v},${v},${v + 20},${0.25 + Math.random() * 0.4})`;
        g.fillRect(Math.random() * W, Math.random() * W, 2 + Math.random() * 3, 1 + Math.random() * 2);
      }
      g.strokeStyle = '#c8a8ff';
      g.lineWidth = 2;
      g.beginPath();
      for (let x = 20; x <= W - 20; x += 4) {
        const y = 140 + (Math.random() - 0.5) * 70 * s.level;
        x === 20 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = '#ff5a48';
      g.font = '700 26px "Chakra Petch", sans-serif';
      g.fillText('RIFT NOISE', W / 2, 44);
      g.fillStyle = '#cfd3d8';
      g.font = '18px "Share Tech Mono", monospace';
      g.fillText('NOTHING TO FOLLOW', W / 2, 224);
    } else if (s.kind === 'search') {
      // Like a radio: aim at the source and the signal gets loud, and the screen shows how far away it is.
      const teal = '#7fe0d0';
      g.fillStyle = teal;
      g.font = '20px "Share Tech Mono", monospace';
      g.fillText(s.label ?? 'SIGNAL', W / 2, 24);
      // The distance, in seven-segment digits. Only readable while the tracker hears the signal well.
      const heard = s.reception > 0.12;
      const dist = heard ? String(Math.round(s.distance)).padStart(3, ' ') : '---';
      drawSeg(g, dist, 34, 46, 58, heard ? teal : 'rgba(127,224,208,0.35)', 'rgba(127,224,208,0.08)');
      g.font = '22px "Share Tech Mono", monospace';
      g.fillStyle = heard ? teal : 'rgba(127,224,208,0.35)';
      g.fillText('m', 214, 90);
      // The waveform: it grows with the reception.
      g.strokeStyle = teal;
      g.lineWidth = 2.5;
      g.beginPath();
      for (let x = 20; x <= W - 20; x += 3) {
        const k = (x - 20) / (W - 40);
        const amp = 4 + s.reception * 30;
        const y = 150 + Math.sin(k * 26 + this.time * 14) * amp * Math.sin(k * Math.PI) + (Math.random() - 0.5) * (1 - s.reception) * 6;
        x === 20 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
      // The reception bar.
      g.strokeStyle = teal;
      g.lineWidth = 2;
      g.strokeRect(28, 196, 200, 18);
      g.fillStyle = teal;
      const n = Math.round(s.reception * 10);
      for (let i = 0; i < n; i++) g.fillRect(31 + i * 19.7, 199, 16, 12);
      g.font = '17px "Share Tech Mono", monospace';
      g.fillText(s.reception < 0.12 ? 'TURN TO FIND IT' : s.reception > 0.75 ? 'LOUD AND CLEAR' : 'GETTING LOUDER', W / 2, 234);
    } else {
      const shifting = s.shift >= 0;
      if (shifting) {
        // During a jump: the year counts from the current year to the target year (slow, fast, slow),
        // and the screen flashes white at the middle.
        const flash = Math.max(0, 1 - Math.abs(s.shift - 0.5) * 4);
        g.fillStyle = `rgba(255, 255, 255, ${flash * 0.85})`;
        g.fillRect(0, 0, W, W);
        const to = s.target ?? s.current;
        const k = s.shift * s.shift * (3 - 2 * s.shift);
        const year = Math.round(+YEAR[s.current] + (+YEAR[to] - +YEAR[s.current]) * k);
        const col = k < 0.5 ? COLOR[s.current] : COLOR[to];
        drawSeg(g, String(year), 44, 50, 60, col, faint(col));
      } else {
        g.fillStyle = COLOR[s.current];
        g.font = '20px "Share Tech Mono", monospace';
        g.fillText('NOW', W / 2, 30);
        // The year, in seven-segment digits.
        drawSeg(g, YEAR[s.current], 44, 50, 60, COLOR[s.current], faint(COLOR[s.current]));
      }
      // The years that the tracker can reach, with their keys.
      const rowY = 152;
      const w = W / Math.max(1, s.reach.length);
      s.reach.forEach((r, i) => {
        const x = w * i + w / 2;
        const on = r.t === s.current;
        g.fillStyle = on ? COLOR[r.t] : 'rgba(200, 220, 230, 0.35)';
        g.font = '16px "Share Tech Mono", monospace';
        g.fillText(`[${r.key}]`, x, rowY);
        g.font = `${on ? 700 : 500} 22px "Chakra Petch", sans-serif`;
        g.fillText(YEAR[r.t], x, rowY + 24);
      });
    }
    g.drawImage(this.cracks, 0, 0);
  }
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);
