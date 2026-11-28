/**
 * Look-and-press interaction. The player looks at an interactable and presses E.
 * Each interactable gives a label for the current context, or null when it is not available.
 */
import * as THREE from 'three';
import type { WorldContext } from '../state/Causality';
import type { CollisionWorld } from '../world/Colliders';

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
  /** The walls: an object behind a wall cannot be used (set by the game). */
  col: CollisionWorld | null = null;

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
      // A wall between the eye and the object hides it. The line stops 15 cm short of the object,
      // so that things mounted on a wall still work from the room side.
      if (this.col && dist > 0.2) {
        const k = (dist - 0.15) / dist;
        if (this.col.wallBetween(eye.x, eye.z, eye.x + this.tmp.x * k, eye.z + this.tmp.z * k, ctx)) continue;
      }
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
