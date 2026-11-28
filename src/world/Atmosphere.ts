/**
 * The atmosphere of each timeline: sky, fog, light colors and the tint of the station.
 * The past is warm and alive. The present is cold and quiet. The future depends on the history.
 */
import * as THREE from 'three';
import type { WorldContext } from '../state/Causality';
import type { TimelineManager } from '../core/TimelineManager';
import type { CausalModel } from '../state/Causality';
import { applyTint } from './Materials';
import { smooth } from './TimelineProps';
import { SkySystem, SUN_DIR, NIGHT_DIR } from './Sky';
import { genProc } from '../state/GeneratorProcedure';

export interface Atmos {
  skyTop: number;
  skyHorizon: number;
  fog: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sun: number;
  sunIntensity: number;
  tint: number;
  stars: number;
  rift: number;
  exposure: number;
}

const PAST: Atmos = {
  skyTop: 0x1f2d55,
  skyHorizon: 0xe58a4a,
  fog: 0x7a5048,
  fogDensity: 0.011,
  hemiSky: 0xffdcae,
  hemiGround: 0x5a3a2a,
  hemiIntensity: 1.25,
  sun: 0xffc07a,
  sunIntensity: 2.4,
  tint: 0xfff1de,
  stars: 0.45,
  rift: 0,
  exposure: 1.05,
};

const PRESENT: Record<string, Atmos> = {
  dark: {
    skyTop: 0x060a17,
    skyHorizon: 0x2b3f5c,
    fog: 0x18222f,
    fogDensity: 0.02,
    hemiSky: 0x8fb0d4,
    hemiGround: 0x15161d,
    hemiIntensity: 0.83,
    sun: 0x9fc0ff,
    sunIntensity: 1.35,
    tint: 0x95a6b8,
    stars: 1,
    rift: 0,
    exposure: 1.0,
  },
  powered: {
    skyTop: 0x060a17,
    skyHorizon: 0x2b3f5c,
    fog: 0x1c2532,
    fogDensity: 0.018,
    hemiSky: 0x9fb8d4,
    hemiGround: 0x2a2420,
    hemiIntensity: 0.98,
    sun: 0x9fc0ff,
    sunIntensity: 1.35,
    tint: 0xc8c0b0,
    stars: 1,
    rift: 0,
    exposure: 1.0,
  },
  flooded: {
    skyTop: 0x060a17,
    skyHorizon: 0x24405a,
    fog: 0x1a2c34,
    fogDensity: 0.024,
    hemiSky: 0x8fc0d0,
    hemiGround: 0x12202a,
    hemiIntensity: 0.90,
    sun: 0x9fc0ff,
    sunIntensity: 1.35,
    tint: 0x8fb0b4,
    stars: 1,
    rift: 0,
    exposure: 1.0,
  },
  burned: {
    skyTop: 0x0a0a12,
    skyHorizon: 0x3a2e34,
    fog: 0x221c1c,
    fogDensity: 0.026,
    hemiSky: 0x907870,
    hemiGround: 0x140e0c,
    hemiIntensity: 0.75,
    sun: 0xb0a0c0,
    sunIntensity: 1.15,
    tint: 0x54493f,
    stars: 0.9,
    rift: 0,
    exposure: 1.0,
  },
};

const FUTURE: Record<string, Atmos> = {
  overgrown: {
    skyTop: 0x243463,
    skyHorizon: 0xb08ab8,
    fog: 0x52625e,
    fogDensity: 0.015,
    hemiSky: 0xd0ead0,
    hemiGround: 0x3a4a2a,
    hemiIntensity: 1.0,
    sun: 0xffe2b8,
    sunIntensity: 1.6,
    tint: 0xb4c8a2,
    stars: 0.6,
    rift: 0,
    exposure: 1.05,
  },
  frozen: {
    skyTop: 0x1a2c46,
    skyHorizon: 0xb8dcea,
    fog: 0x9ab8c8,
    fogDensity: 0.024,
    hemiSky: 0xd8ecff,
    hemiGround: 0x6080a0,
    hemiIntensity: 1.0,
    sun: 0xe8f4ff,
    sunIntensity: 1.3,
    tint: 0xc4dcea,
    stars: 0.5,
    rift: 0,
    exposure: 1.0,
  },
  ash: {
    skyTop: 0x1a1012,
    skyHorizon: 0x7a4030,
    fog: 0x3a2a24,
    fogDensity: 0.03,
    hemiSky: 0x907060,
    hemiGround: 0x201212,
    hemiIntensity: 0.6,
    sun: 0xff9a68,
    sunIntensity: 0.9,
    tint: 0x5e5048,
    stars: 0.4,
    rift: 0,
    exposure: 1.0,
  },
  seam: {
    skyTop: 0x140a2e,
    skyHorizon: 0x7040a0,
    fog: 0x2c1c44,
    fogDensity: 0.02,
    hemiSky: 0xb898ff,
    hemiGround: 0x201030,
    hemiIntensity: 0.85,
    sun: 0xd8b0ff,
    sunIntensity: 1.1,
    tint: 0xa898c8,
    stars: 0.8,
    rift: 1,
    exposure: 1.0,
  },
};

export function atmosFor(c: WorldContext): Atmos {
  if (c.timeline === 'past') return PAST;
  if (c.timeline === 'present') return PRESENT[c.d.presentLook];
  return FUTURE[c.d.futureLook];
}

const cA = new THREE.Color();
const cB = new THREE.Color();
function lerpColor(a: number, b: number, k: number, out: THREE.Color): THREE.Color {
  return out.copy(cA.set(a).lerp(cB.set(b), k));
}

export class AtmosphereSystem {
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  readonly fog = new THREE.FogExp2(0x000000, 0.02);
  private sky: SkySystem;
  private rift: THREE.Mesh;
  private lightDir = new THREE.Vector3();
  private blackout = 0;
  private skyParams = { top: new THREE.Color(), horizon: new THREE.Color(), sunColor: new THREE.Color(), sunAmount: 0, starAmount: 1 };
  private tint = new THREE.Color();
  current!: Atmos;

  constructor(
    scene: THREE.Scene,
    private readonly renderer: THREE.WebGLRenderer,
  ) {
    scene.fog = this.fog;
    scene.add(this.hemi);
    this.sun.position.copy(SUN_DIR).multiplyScalar(100);
    scene.add(this.sun);
    scene.add(this.sun.target);
    // Shadows: an area of 80 m around the player. The light follows the player.
    const sc = this.sun.shadow.camera;
    sc.left = -40;
    sc.right = 40;
    sc.top = 40;
    sc.bottom = -40;
    sc.near = 1;
    sc.far = 260;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;

    this.sky = new SkySystem(scene);

    // The rift: a tear of violet light in the sky (only when the Seam is open).
    const rg = new THREE.BufferGeometry();
    const pts: number[] = [];
    let x = -160;
    let y = 120;
    for (let i = 0; i < 26; i++) {
      const nx = x + 14;
      const ny = y + (Math.random() - 0.5) * 22;
      const w = 2 + Math.sin(i * 0.4) * 5 + 4;
      pts.push(x, y - w, 0, nx, ny - w, 0, x, y + w, 0, x, y + w, 0, nx, ny - w, 0, nx, ny + w, 0);
      x = nx;
      y = ny;
    }
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.rift = new THREE.Mesh(
      rg,
      new THREE.MeshBasicMaterial({ color: 0xd8a8ff, transparent: true, opacity: 0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.rift.position.set(0, 40, -400);
    this.rift.rotation.z = -0.2;
    scene.add(this.rift);
  }

  /** Shadow map size, or 0 for no shadows. */
  setShadows(size: number): void {
    this.sun.castShadow = size > 0;
    if (size > 0 && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  update(tm: TimelineManager, causal: CausalModel, camera: THREE.Camera, time: number): void {
    const a = atmosFor(causal.context(tm.active ? tm.from : tm.current));
    const b = atmosFor(causal.context(tm.active ? tm.to : tm.current));
    const k = tm.active ? smooth(tm.progress) : 0;
    const L = (x: number, y: number) => x + (y - x) * k;
    const sp = this.skyParams;
    lerpColor(a.skyTop, b.skyTop, k, sp.top);
    lerpColor(a.skyHorizon, b.skyHorizon, k, sp.horizon);
    lerpColor(a.fog, b.fog, k, this.fog.color);
    this.fog.density = L(a.fogDensity, b.fogDensity);
    lerpColor(a.hemiSky, b.hemiSky, k, this.hemi.color);
    lerpColor(a.hemiGround, b.hemiGround, k, this.hemi.groundColor);
    this.hemi.intensity = L(a.hemiIntensity, b.hemiIntensity);
    // In 2614, while the generator is stopped for the coupler, the station is dark (only the red emergency lights).
    const dark = tm.current === 'past' && !tm.active && genProc.phase === 'stopped' ? 1 : 0;
    this.blackout += (dark - this.blackout) * 0.08;
    this.hemi.intensity *= 1 - this.blackout * 0.75;
    lerpColor(a.sun, b.sun, k, this.sun.color);
    this.sun.intensity = L(a.sunIntensity, b.sunIntensity);
    lerpColor(a.tint, b.tint, k, this.tint);
    applyTint(this.tint);
    lerpColor(a.sun, b.sun, k, sp.sunColor);
    // The sun disc shows when the sun light is strong (a low sun in the past, a weak one at night).
    const sunAmt = (x: Atmos) => THREE.MathUtils.clamp((x.sunIntensity - 1.4) / 0.9, 0, 1);
    sp.sunAmount = L(sunAmt(a), sunAmt(b));
    sp.starAmount = L(a.stars, b.stars);
    this.sky.update(sp, camera, time);
    // The shadow area follows the camera, in steps of whole shadow texels (no shimmer when you move).
    const step = 80 / Math.max(1, this.sun.shadow.mapSize.x);
    const fx = Math.round(camera.position.x / step) * step;
    const fz = Math.round(camera.position.z / step) * step;
    this.sun.target.position.set(fx, 0, fz);
    // The light comes from the sun by day and from the gas giant by night.
    this.lightDir.copy(NIGHT_DIR).lerp(SUN_DIR, sp.sunAmount).normalize();
    this.sun.position.set(fx, 0, fz).addScaledVector(this.lightDir, 130);
    const rift = L(a.rift, b.rift);
    (this.rift.material as THREE.MeshBasicMaterial).opacity = rift * (0.75 + 0.25 * Math.sin(time * 2.1));
    this.rift.visible = rift > 0.01;
    this.renderer.toneMappingExposure = L(a.exposure, b.exposure);
    this.current = b;
  }
}
