/**
 * The photos on the field log cards. Each card has a fixed camera view in one time.
 * The game takes the photo when the card is new and the player is in that time (or later, when they go there).
 */
import * as THREE from 'three';
import type { Timeline } from '../state/types';

export interface Shot {
  time: Timeline;
  from: [number, number, number];
  to: [number, number, number];
  fov?: number;
}

export const LOG_SHOTS: Record<string, Shot> = {
  lander: { time: 'present', from: [2.4, 1.9, 36.2], to: [6, 1.3, 40.6] },
  chronometer: { time: 'present', from: [1.4, 1.5, 33.9], to: [2.6, 0.32, 35.4], fov: 50 },
  entrance: { time: 'present', from: [3, 1.8, 34], to: [0, 2.2, 24] },
  signal: { time: 'present', from: [2.6, 1.8, -13.2], to: [0, 2.2, -18] },
  seam: { time: 'past', from: [-0.6, 2.9, -19.3], to: [0, -1.8, -20.8] },
  console: { time: 'present', from: [1.4, 1.7, -11.4], to: [-0.8, 0.9, -13.6], fov: 55 },
  garden: { time: 'past', from: [-1.5, 1.8, 6.5], to: [-6.6, 1.3, 2.6] },
  mara: { time: 'past', from: [-3.6, 1.7, -4.4], to: [-6.2, 1.4, -8.4] },
  generator: { time: 'past', from: [-12, 2.0, 4.4], to: [-17, 1.4, 8] },
  cooling: { time: 'past', from: [12.2, 2.0, 9.5], to: [16.5, 1.4, 3] },
  lantern: { time: 'past', from: [-9.6, 1.9, -5.2], to: [-6.4, 1.6, -8.4], fov: 55 },
  comms: { time: 'past', from: [24, 1.9, -8.6], to: [27, 1.2, -11] },
  dosh: { time: 'past', from: [16.9, 1.7, -11.3], to: [15.2, 1.4, -13.4] },
  future: { time: 'future', from: [7, 3.2, 38], to: [0, 3.5, 12] },
  anchor: { time: 'present', from: [-0.4, 1.8, -12.1], to: [-3.1, 1.5, -14.8] },
  keeper: { time: 'past', from: [13.1, 1.75, -9.7], to: [13.1, 1.1, -11.6], fov: 55 },
};

const W = 384;
const H = 216;

/** Takes a photo with the main renderer, then the next normal render draws over it in the same frame. */
export class LogCamera {
  private cam = new THREE.PerspectiveCamera(60, W / H, 0.05, 400);
  private canvas = document.createElement('canvas');

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
  ) {
    this.canvas.width = W;
    this.canvas.height = H;
  }

  take(shot: Shot): string {
    const el = this.renderer.domElement;
    const cam = this.cam;
    cam.fov = shot.fov ?? 60;
    cam.aspect = el.width / el.height;
    cam.position.set(...shot.from);
    cam.lookAt(new THREE.Vector3(...shot.to));
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, cam);
    // Crop the centre to 16:9.
    let sw = el.width;
    let sh = Math.round((sw * H) / W);
    if (sh > el.height) {
      sh = el.height;
      sw = Math.round((sh * W) / H);
    }
    const ctx = this.canvas.getContext('2d')!;
    ctx.drawImage(el, (el.width - sw) / 2, (el.height - sh) / 2, sw, sh, 0, 0, W, H);
    this.autoLevel(ctx);
    return this.canvas.toDataURL('image/jpeg', 0.8);
  }

  /** Like a camera's auto exposure: a dark photo (a dark station at night) is brightened, up to 2.6 times. */
  private autoLevel(ctx: CanvasRenderingContext2D): void {
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const mean = sum / (d.length / 4) / 255;
    const gain = Math.min(2.6, Math.max(1, 0.38 / Math.max(0.01, mean)));
    if (gain < 1.05) return;
    // A soft curve: the shadows come up more than the highlights, so that lamps do not burn out.
    for (let i = 0; i < d.length; i += 4)
      for (let k = 0; k < 3; k++) {
        const v = d[i + k] / 255;
        d[i + k] = 255 * Math.min(1, 1 - Math.pow(1 - v, gain));
      }
    ctx.putImageData(img, 0, 0);
  }
}

/** Before and after photos for each cause and effect. The cause photo is taken in the cause's time. */
const S = (time: Timeline, from: [number, number, number], to: [number, number, number], fov?: number): Shot => ({ time, from, to, fov });
const RECYCLER = S('past', [-5.6, 1.8, 2.0], [-9.2, 1.3, 2.4]);
const COUPLER = S('past', [-12, 1.9, 9.8], [-14.75, 1.5, 8]);
const GEN_ROOM_PAST = S('past', [-12, 2, 4.4], [-17, 1.4, 8]);
const GEN_ROOM_NOW = S('present', [-12, 2, 4.4], [-17, 1.4, 8]);
const VALVES = S('past', [16, 2, 6.5], [16, 1.6, 2.5]);
const PUMP_NOW = S('present', [12.2, 2, 9.5], [16.5, 1, 3]);
const RADIATOR_PAST = S('past', [28.5, 2.4, 8], [23.4, 1.8, 8]);
const RADIATOR_NOW = S('present', [28.5, 2.4, 8], [23.4, 1.8, 8]);
const LANTERN = S('past', [-9.6, 1.9, -5.2], [-6.4, 1.6, -8.4], 55);
const MARA = S('past', [-3.6, 1.7, -4.4], [-6.2, 1.4, -8.4]);
const DOSH = S('past', [16.9, 1.7, -11.3], [15.2, 1.4, -13.4]);
const WREN_CELL = S('past', [19.6, 1.9, -12.4], [22.4, 1.1, -15]);
const CABINET = S('past', [27, 1.8, -11.5], [30.55, 1.3, -14]);
const CHAIR_PAST = S('past', [1.4, 1.7, -11.4], [-0.8, 0.9, -13.6], 55);
const CHAIR_NOW = S('present', [1.4, 1.7, -11.4], [-0.8, 0.9, -13.6], 55);
const KEEPER_ON_CONSOLE = S('past', [1.8, 1.7, -11.8], [0.6, 1.15, -14], 50);
const OUTSIDE_FUTURE = S('future', [7, 3.2, 38], [0, 3.5, 12]);
const SEAM_FUTURE = S('future', [4, 2.6, -13], [0, 0.5, -20.6]);

export const LINK_SHOTS: Record<string, { cause: Shot; effect: Shot }> = {
  garden: { cause: RECYCLER, effect: S('present', [-0.5, 1.8, 7.5], [-6.6, 3.4, 2.6]) },
  'tree-dome': { cause: RECYCLER, effect: S('present', [-5.1, 1.65, 2.6], [-5.1, 1.3, -2], 70) },
  generator: { cause: COUPLER, effect: GEN_ROOM_NOW },
  flood: { cause: VALVES, effect: PUMP_NOW },
  fire: { cause: GEN_ROOM_PAST, effect: GEN_ROOM_NOW },
  ice: { cause: PUMP_NOW, effect: OUTSIDE_FUTURE },
  shutter: { cause: RADIATOR_PAST, effect: RADIATOR_NOW },
  dry: { cause: RADIATOR_PAST, effect: S('present', [0, 1.8, -11], [0, 1.5, -18]) },
  seam: { cause: LANTERN, effect: SEAM_FUTURE },
  note: { cause: MARA, effect: S('future', [0, 1.7, -6], [0.8, 1.4, -9.7]) },
  wrench: { cause: DOSH, effect: S('present', [19.4, 1.6, -15.4], [21.5, 0.1, -18.5]) },
  letter: { cause: CABINET, effect: S('present', [24, 1.9, -8.6], [27, 1.2, -11]) },
  tower: { cause: CABINET, effect: S('present', [24, 1.5, -5], [31.5, 7, -14]) },
  sealed: { cause: KEEPER_ON_CONSOLE, effect: SEAM_FUTURE },
  dosh: { cause: WREN_CELL, effect: S('present', [13.1, 1.75, -9.4], [13.1, 1.1, -11.4], 55) },
  chair: { cause: MARA, effect: CHAIR_NOW },
  'dosh-chair': { cause: WREN_CELL, effect: CHAIR_NOW },
  'you-chair': { cause: LANTERN, effect: CHAIR_NOW },
  memorial: { cause: CHAIR_PAST, effect: S('future', [8, 1.7, 33], [8, 0.9, 30.2]) },
};
