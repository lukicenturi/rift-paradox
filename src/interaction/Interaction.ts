/**
 * Look-and-press interaction. The player looks at an interactable and presses E.
 * Each interactable gives a label for the current context, or null when it is not available.
 */
import * as THREE from 'three';
import type { WorldContext } from '../state/Causality';

export interface Interactable {
  id: string;
  position: THREE.Vector3 | (() => THREE.Vector3);
  /** The maximum distance from the eye. */
  range?: number;
  label: (c: WorldContext) => string | null;
  use: (c: WorldContext) => void;
}

export class InteractionSystem {
  readonly items: Interactable[] = [];
  target: Interactable | null = null;
  targetLabel = '';
  private tmp = new THREE.Vector3();

  add(i: Interactable): void {
    this.items.push(i);
  }

  update(camera: THREE.Camera, ctx: WorldContext): void {
    const eye = camera.position;
    const fwd = camera.getWorldDirection(new THREE.Vector3());
    let best: Interactable | null = null;
    let bestScore = Infinity;
    let bestLabel = '';
    for (const it of this.items) {
      const label = it.label(ctx);
      if (!label) continue;
      const p = typeof it.position === 'function' ? it.position() : it.position;
      this.tmp.copy(p).sub(eye);
      const dist = this.tmp.length();
      if (dist > (it.range ?? 2.8)) continue;
      const along = this.tmp.dot(fwd);
      if (along <= 0.1) continue;
      // The distance from the view ray to the point.
      const perp = Math.sqrt(Math.max(0, dist * dist - along * along));
      const allowed = 0.35 + dist * 0.16;
      if (perp > allowed) continue;
      const score = perp / allowed + dist * 0.15;
      if (score < bestScore) {
        bestScore = score;
        best = it;
        bestLabel = label;
      }
    }
    this.target = best;
    this.targetLabel = bestLabel;
  }

  use(ctx: WorldContext): boolean {
    if (!this.target) return false;
    this.target.use(ctx);
    return true;
  }
}
