/**
 * 2D collision on the floor plane (x, z). The player is a circle.
 * Each collider has an optional "active" test, so a collider can exist
 * only in some timelines or world states (for example the debris in the present).
 */
import type { WorldContext } from '../state/Causality';

export interface SegmentCollider {
  kind: 'segment';
  ax: number;
  az: number;
  bx: number;
  bz: number;
  r: number;
  active?: (c: WorldContext) => boolean;
}

export interface BoxCollider {
  kind: 'box';
  /** A low obstacle (for example a slab at hip height): it stops a standing player, not a crouching one. */
  low?: boolean;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  active?: (c: WorldContext) => boolean;
}

export interface CircleCollider {
  kind: 'circle';
  x: number;
  z: number;
  r: number;
  active?: (c: WorldContext) => boolean;
}

export type Collider = SegmentCollider | BoxCollider | CircleCollider;

export class CollisionWorld {
  readonly colliders: Collider[] = [];
  /** The player crouches now: low obstacles let them through. */
  crouching = false;

  add(c: Collider): void {
    this.colliders.push(c);
  }

  segment(ax: number, az: number, bx: number, bz: number, r = 0.3, active?: (c: WorldContext) => boolean): void {
    this.add({ kind: 'segment', ax, az, bx, bz, r, active });
  }

  box(cx: number, cz: number, w: number, d: number, active?: (c: WorldContext) => boolean): void {
    this.add({ kind: 'box', minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, active });
  }

  /** A low obstacle: you can only pass under it crouched. */
  lowBox(cx: number, cz: number, w: number, d: number, active?: (c: WorldContext) => boolean): void {
    this.add({ kind: 'box', low: true, minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, active });
  }

  /** True if a circle at (x, z) is under a low obstacle (there is no room to stand up). */
  underLow(x: number, z: number, radius: number, ctx: WorldContext): boolean {
    for (const c of this.colliders) {
      if (c.kind !== 'box' || !c.low || (c.active && !c.active(ctx))) continue;
      const p = closestPoint(c, x, z);
      if ((x - p.x) ** 2 + (z - p.z) ** 2 < radius * radius) return true;
    }
    return false;
  }

  circle(x: number, z: number, r: number, active?: (c: WorldContext) => boolean): void {
    this.add({ kind: 'circle', x, z, r, active });
  }

  /**
   * True if a wall stands between two points on the floor plane (for "can I reach it from here?").
   * Only walls (segments) count: a desk or a console does not hide the things on it.
   */
  wallBetween(ax: number, az: number, bx: number, bz: number, ctx: WorldContext): boolean {
    for (const c of this.colliders) {
      if (c.kind !== 'segment' || (c.active && !c.active(ctx))) continue;
      if (segmentsCross(ax, az, bx, bz, c.ax, c.az, c.bx, c.bz)) return true;
    }
    return false;
  }

  /** True if a circle at (x, z) overlaps a solid collider in this context. */
  overlaps(x: number, z: number, radius: number, ctx: WorldContext): boolean {
    for (const c of this.colliders) {
      if (c.active && !c.active(ctx)) continue;
      if (c.kind === 'box' && c.low && this.crouching) continue;
      const p = closestPoint(c, x, z);
      const lim = radius + (c.kind === 'segment' ? c.r : c.kind === 'circle' ? c.r : 0);
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < lim * lim - 1e-4) return true;
    }
    return false;
  }

  /** Push a circle out of all colliders. Returns the resolved position. */
  resolve(x: number, z: number, radius: number, ctx: WorldContext): { x: number; z: number } {
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (const c of this.colliders) {
        if (c.active && !c.active(ctx)) continue;
        if (c.kind === 'box' && c.low && this.crouching) continue;
        const p = closestPoint(c, x, z);
        const lim = radius + (c.kind === 'segment' ? c.r : c.kind === 'circle' ? c.r : 0);
        let dx = x - p.x;
        let dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= lim * lim) continue;
        const d = Math.sqrt(d2);
        if (d < 1e-5) {
          dx = 1;
          dz = 0;
        } else {
          dx /= d;
          dz /= d;
        }
        const push = lim - d;
        x += dx * push;
        z += dz * push;
        moved = true;
      }
      if (!moved) break;
    }
    return { x, z };
  }
}

function closestPoint(c: Collider, x: number, z: number): { x: number; z: number } {
  if (c.kind === 'circle') return { x: c.x, z: c.z };
  if (c.kind === 'box') {
    return { x: Math.min(Math.max(x, c.minX), c.maxX), z: Math.min(Math.max(z, c.minZ), c.maxZ) };
  }
  const vx = c.bx - c.ax;
  const vz = c.bz - c.az;
  const len2 = vx * vx + vz * vz || 1;
  let t = ((x - c.ax) * vx + (z - c.az) * vz) / len2;
  t = Math.min(1, Math.max(0, t));
  return { x: c.ax + vx * t, z: c.az + vz * t };
}

/** True if segment p1-p2 crosses segment q1-q2 (proper crossing, on the floor plane). */
function segmentsCross(p1x: number, p1z: number, p2x: number, p2z: number, q1x: number, q1z: number, q2x: number, q2z: number): boolean {
  const cross = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const d1 = cross(q1x, q1z, q2x, q2z, p1x, p1z);
  const d2 = cross(q1x, q1z, q2x, q2z, p2x, p2z);
  const d3 = cross(p1x, p1z, p2x, p2z, q1x, q1z);
  const d4 = cross(p1x, p1z, p2x, p2z, q2x, q2z);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
