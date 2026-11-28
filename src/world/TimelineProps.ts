/**
 * Timeline props are scene objects whose look depends on the world context.
 * A prop has a set of variants (keyed objects) and a select function.
 * The prop system finds the timeline at the distance of the prop from the time wave,
 * asks the select function for a key, and morphs the old variant into the new one.
 */
import * as THREE from 'three';
import type { CausalModel, WorldContext } from '../state/Causality';
import type { TimelineManager } from '../core/TimelineManager';
import type { Timeline } from '../state/types';

export type Selector = (c: WorldContext) => string;

const MORPH_SECONDS = 0.55;

export class TimelineProp {
  readonly root = new THREE.Group();
  readonly variants = new Map<string, THREE.Object3D>();
  shown = '';
  private target = '';
  private previous = '';
  private morph = 1;
  readonly anchor = new THREE.Vector3();

  constructor(
    readonly name: string,
    variants: Record<string, THREE.Object3D | null>,
    readonly select: Selector,
    anchor?: THREE.Vector3,
  ) {
    const box = new THREE.Box3();
    for (const [k, obj] of Object.entries(variants)) {
      if (!obj) continue;
      // Each variant goes into a pivot at the bottom center of its bounds,
      // so the morph grows and shrinks it in place.
      obj.updateMatrixWorld(true);
      box.setFromObject(obj);
      const pivot = new THREE.Group();
      if (!box.isEmpty()) {
        pivot.position.set((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
        obj.position.sub(pivot.position);
      }
      pivot.add(obj);
      pivot.userData.baseScale = new THREE.Vector3(1, 1, 1);
      pivot.visible = false;
      this.variants.set(k, pivot);
      this.root.add(pivot);
    }
    if (anchor) this.anchor.copy(anchor);
  }

  /** Set the key at once, with no morph. */
  snap(key: string): void {
    for (const [k, o] of this.variants) {
      o.visible = k === key;
      o.scale.copy(o.userData.baseScale);
    }
    this.shown = this.target = key;
    this.previous = '';
    this.morph = 1;
  }

  /** Returns true when a morph starts. */
  setTarget(key: string): boolean {
    if (key === this.target) return false;
    this.previous = this.target;
    this.target = key;
    this.shown = key;
    this.morph = 0;
    return true;
  }

  update(dt: number): void {
    if (this.morph >= 1) return;
    this.morph = Math.min(1, this.morph + dt / MORPH_SECONDS);
    const m = this.morph;
    const outT = Math.min(1, m * 2); // the old variant goes out in the first half
    const inT = Math.max(0, m * 1.6 - 0.6); // the new variant comes in the second half
    for (const [k, o] of this.variants) {
      const base = o.userData.baseScale as THREE.Vector3;
      if (k === this.target) {
        o.visible = inT > 0;
        const e = easeOutBack(inT);
        o.scale.set(base.x * e, base.y * e, base.z * e);
      } else if (k === this.previous) {
        o.visible = outT < 1;
        const e = 1 - easeInCubic(outT);
        o.scale.set(base.x * Math.max(e, 0.001), base.y * Math.max(e, 0.001), base.z * Math.max(e, 0.001));
      } else {
        o.visible = false;
      }
    }
    if (m >= 1) this.previous = '';
  }
}

function easeOutBack(t: number): number {
  const c1 = 1.3;
  const c3 = c1 + 1;
  return t <= 0 ? 0.001 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
function easeInCubic(t: number): number {
  return t * t * t;
}

/** A light whose color and intensity depend on the world context. */
export interface ContextLight {
  light: THREE.PointLight | THREE.SpotLight;
  get: (c: WorldContext) => { color: number; intensity: number };
  flicker?: number;
}

export type Animator = (dt: number, time: number, ctxOf: (t: Timeline) => WorldContext, shownTimeline: Timeline) => void;

export class PropSystem {
  readonly props: TimelineProp[] = [];
  readonly lights: ContextLight[] = [];
  readonly animators: Animator[] = [];
  onSwap: (p: TimelineProp, during: boolean) => void = () => {};
  private tmpA = new THREE.Color();
  private tmpB = new THREE.Color();

  constructor(
    private readonly scene: THREE.Object3D,
    private readonly causal: CausalModel,
  ) {}

  add(p: TimelineProp): TimelineProp {
    this.props.push(p);
    this.scene.add(p.root);
    return p;
  }

  /** Short form: make and add a prop. */
  prop(name: string, variants: Record<string, THREE.Object3D | null>, select: Selector, anchor: THREE.Vector3): TimelineProp {
    return this.add(new TimelineProp(name, variants, select, anchor));
  }

  light(l: ContextLight): void {
    this.lights.push(l);
    this.scene.add(l.light);
  }

  snapAll(timeline: Timeline): void {
    const ctx = this.causal.context(timeline);
    for (const p of this.props) p.snap(p.select(ctx));
  }

  update(dt: number, time: number, tm: TimelineManager, origin: THREE.Vector3): void {
    const ctxCache = new Map<Timeline, WorldContext>();
    const ctxOf = (t: Timeline) => {
      let c = ctxCache.get(t);
      if (!c) ctxCache.set(t, (c = this.causal.context(t)));
      return c;
    };
    for (const p of this.props) {
      const t = tm.timelineAt(p.anchor.distanceTo(origin));
      if (p.setTarget(p.select(ctxOf(t)))) this.onSwap(p, tm.active);
      p.update(dt);
    }
    // Lights blend with the global progress.
    const a = ctxOf(tm.active ? tm.from : tm.current);
    const b = ctxOf(tm.active ? tm.to : tm.current);
    const k = tm.active ? smooth(tm.progress) : 0;
    for (const l of this.lights) {
      const la = l.get(a);
      const lb = l.get(b);
      this.tmpA.set(la.color);
      this.tmpB.set(lb.color);
      l.light.color.copy(this.tmpA.lerp(this.tmpB, k));
      let i = la.intensity + (lb.intensity - la.intensity) * k;
      if (l.flicker) i *= 1 - l.flicker * Math.max(0, Math.sin(time * 23.0 + l.light.id) * Math.sin(time * 7.3));
      l.light.intensity = i;
      l.light.visible = i > 0.01;
    }
    const shownT = tm.playerTimeline;
    for (const an of this.animators) an(dt, time, ctxOf, shownT);
  }
}

export function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}
