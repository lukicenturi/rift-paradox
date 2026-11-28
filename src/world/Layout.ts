/**
 * The layout of Halden Station: rooms, walls, floors and ceilings.
 * Units are meters. North is -z. The landing pad is at the south.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CollisionWorld } from './Colliders';
import type { PropSystem } from './TimelineProps';
import type { WorldContext } from '../state/Causality';
import { materials, mat, PALETTE, roomMaterials, type RoomTheme, type RoomMaterials } from './Materials';
import { rbox } from './Geo';
import type { Rect } from './Dressing';

export interface BuildContext {
  scene: THREE.Scene;
  props: PropSystem;
  col: CollisionWorld;
}

export const ROOMS = {
  hall: { minX: -10, maxX: 10, minZ: -2, maxZ: 18 },
  gen: { minX: -22, maxX: -10, minZ: 2, maxZ: 14 },
  pump: { minX: 10, maxX: 22, minZ: 2, maxZ: 14 },
  workshop: { minX: -14, maxX: -3, minZ: -10, maxZ: -2 },
  corridor: { minX: 2, maxX: 6, minZ: -10, maxZ: -2 },
  control: { minX: -3, maxX: 11, minZ: -22, maxZ: -10 },
  tunnel: { minX: -2, maxX: 2, minZ: 18, maxZ: 26 },
  hangar: { minX: 12, maxX: 28, minZ: -22, maxZ: -6 },
} satisfies Record<string, Rect>;

export type RoomName = keyof typeof ROOMS;

export const HALL_HEIGHT = 4.6;
export const ROOM_HEIGHT = 4.2;

/** True when the point is inside the station (used for water, sound and ambience). */
export function insideStation(x: number, z: number): RoomName | null {
  for (const [name, r] of Object.entries(ROOMS) as [RoomName, Rect][]) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      if (name === 'hall') {
        // The chamfered corners of the hall.
        const dx = Math.max(0, Math.abs(x) - 7);
        const dz = z < 8 ? Math.max(0, 1 - z) : Math.max(0, z - 15);
        if (dx + dz > 3 && dx > 0 && dz > 0) continue;
      }
      return name;
    }
  }
  return null;
}

interface Gap {
  from: number;
  to: number;
}

/**
 * The look of each room. Each room has its own colors, so that the player remembers it:
 *   hall: warm cream and ochre (the heart of the station, with the garden);
 *   gen: dark steel with a hazard stripe and a tread-plate floor;
 *   pump: pale teal tiles, wet and shiny;
 *   workshop: Bella's warm wooden boards;
 *   control: deep navy with a gold stripe, serious and quiet;
 *   hangar: rust-red corrugated metal.
 */
export const ROOM_THEMES: Record<RoomName | 'outside', RoomTheme> = {
  outside: { wall: PALETTE.cream, stripe: PALETTE.ochre, rib: 0x37415a, floor: 0xb59b7a, ceiling: 0x2a3350 },
  hall: { wall: PALETTE.cream, stripe: PALETTE.ochre, rib: 0x37415a, floor: 0xb59b7a, ceiling: 0x2a3350 },
  gen: { wall: 0x6a7282, wallTex: 'panel', stripe: 0xe0b020, rib: 0x2a2e36, floor: 0x7a7670, floorTex: 'plate', ceiling: 0x22252c, rough: 0.7 },
  pump: { wall: 0xa9cfc8, wallTex: 'small', stripe: 0x2f5e8a, rib: 0x2f4a5a, floor: 0x86a8a6, floorTex: 'small', ceiling: 0x24384a, rough: 0.45 },
  workshop: { wall: 0xc08a5a, wallTex: 'planks', stripe: 0x6e3a22, rib: 0x4a3324, floor: 0x8a6646, floorTex: 'planks', ceiling: 0x3a2a22 },
  corridor: { wall: 0xbfc3c8, wallTex: 'plain', stripe: PALETTE.ochre, rib: 0x37415a, floor: 0x9a948c, ceiling: 0x2a3350 },
  control: { wall: 0x46557a, wallTex: 'panel', stripe: PALETTE.mutedYellow, rib: 0x1d2640, floor: 0x4e5468, floorTex: 'tile', ceiling: 0x151b2e, rough: 0.6 },
  tunnel: { wall: 0xa39d90, wallTex: 'plain', stripe: PALETTE.orange, rib: 0x4a4a4a, floor: 0x8f887c, ceiling: 0x2a2a2a },
  hangar: { wall: 0xa8644a, wallTex: 'ribbed', stripe: 0x2c2c30, rib: 0x3a2a24, floor: 0x8f8b84, floorTex: 'plate', ceiling: 0x2a2624, rough: 0.75 },
};

/** The materials of the room at this point (outside the station: the hull). */
function roomAt(x: number, z: number): RoomMaterials {
  return roomMaterials(ROOM_THEMES[insideStation(x, z) ?? 'outside']);
}

/** Build a wall from a to b, with door gaps (distances along the wall). */
export function wall(
  bc: BuildContext,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  opts: { height?: number; gaps?: Gap[]; thickness?: number; ribs?: boolean } = {},
): THREE.Group {
  const m = materials();
  const h = opts.height ?? ROOM_HEIGHT;
  const t = opts.thickness ?? 0.4;
  const len = Math.hypot(bx - ax, bz - az);
  const dirX = (bx - ax) / len;
  const dirZ = (bz - az) / len;
  const angle = Math.atan2(-(bz - az), bx - ax);
  const g = new THREE.Group();
  const gaps = [...(opts.gaps ?? [])].sort((p, q) => p.from - q.from);
  const solids: Gap[] = [];
  let cur = 0;
  for (const gp of gaps) {
    if (gp.from > cur) solids.push({ from: cur, to: gp.from });
    cur = gp.to;
  }
  if (cur < len) solids.push({ from: cur, to: len });

  const at = (d: number) => ({ x: ax + dirX * d, z: az + dirZ * d });
  // The local +z of the wall box in the world, after rotation.y = angle.
  const nx = Math.sin(angle);
  const nz = Math.cos(angle);
  const piece = (from: number, to: number, y0: number, y1: number) => {
    const l = to - from;
    if (l <= 0.01) return;
    const c = at((from + to) / 2);
    const geo = new THREE.BoxGeometry(l, y1 - y0, t);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (l / 2.4), uv.getY(i) * ((y1 - y0) / 2.4));
    // Each face of the wall takes the look of the room on its side. Box faces: +x, -x, +y, -y, +z, -z.
    const front = roomAt(c.x + nx * (t / 2 + 0.3), c.z + nz * (t / 2 + 0.3));
    const back = roomAt(c.x - nx * (t / 2 + 0.3), c.z - nz * (t / 2 + 0.3));
    const sides = (k: 'wall' | 'stripe' | 'rib') => [front[k], front[k], front[k], front[k], front[k], back[k]];
    const w = new THREE.Mesh(geo, sides('wall'));
    w.position.set(c.x, (y0 + y1) / 2, c.z);
    w.rotation.y = angle;
    g.add(w);
    if (y0 < 0.1) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(l, 0.55, t + 0.06), sides('stripe'));
      stripe.position.set(c.x, 0.275, c.z);
      stripe.rotation.y = angle;
      g.add(stripe);
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(l, 0.18, t + 0.1), m.trim);
    trim.position.set(c.x, y1 - 0.09, c.z);
    trim.rotation.y = angle;
    g.add(trim);
  };
  for (const s of solids) {
    piece(s.from, s.to, 0, h);
    const a = at(s.from);
    const b = at(s.to);
    bc.col.segment(a.x, a.z, b.x, b.z, t / 2 + 0.05);
  }
  for (const gp of gaps) {
    piece(gp.from, gp.to, 2.7, h);
    // A door frame.
    for (const d of [gp.from, gp.to]) {
      const p = at(d);
      const post = new THREE.Mesh(rbox(0.3, 2.8, t + 0.25, 0.08), m.trim);
      post.position.set(p.x, 1.4, p.z);
      post.rotation.y = angle;
      g.add(post);
    }
  }
  if (opts.ribs !== false) {
    const n = Math.floor(len / 3.2);
    for (let i = 1; i <= n; i++) {
      const d = (i * len) / (n + 1);
      if (gaps.some((gp) => d > gp.from - 0.6 && d < gp.to + 0.6)) continue;
      const p = at(d);
      const f = roomAt(p.x + nx * (t / 2 + 0.3), p.z + nz * (t / 2 + 0.3));
      const b = roomAt(p.x - nx * (t / 2 + 0.3), p.z - nz * (t / 2 + 0.3));
      // A rib sticks out on both sides. It takes the color of the room, not of the hull outside.
      const outside = roomMaterials(ROOM_THEMES.outside);
      const rib = new THREE.Mesh(rbox(0.32, h - 0.1, t + 0.22, 0.08), (f === outside ? b : f).rib);
      rib.position.set(p.x, h / 2, p.z);
      rib.rotation.y = angle;
      g.add(rib);
    }
  }
  bc.scene.add(g);
  return g;
}

/** A floor (and optionally a ceiling) for a rect room. */
/** The hole in the control room floor: the viewing pit over the Seam. */
export const SEAM_PIT: Rect = { minX: 2.2, maxX: 5.8, minZ: -21.6, maxZ: -19.6 };

export function floorAndCeiling(bc: BuildContext, r: Rect, height: number, ceiling = true, hole?: Rect): void {
  const m = materials();
  const look = roomAt((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2);
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  // The floor: one plane, or up to four planes around a hole.
  const parts: Rect[] = hole
    ? [
        { minX: r.minX, maxX: r.maxX, minZ: hole.maxZ, maxZ: r.maxZ },
        { minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: hole.minZ },
        { minX: r.minX, maxX: hole.minX, minZ: hole.minZ, maxZ: hole.maxZ },
        { minX: hole.maxX, maxX: r.maxX, minZ: hole.minZ, maxZ: hole.maxZ },
      ].filter((p) => p.maxX - p.minX > 0.01 && p.maxZ - p.minZ > 0.01)
    : [r];
  for (const p of parts) {
    const pw = p.maxX - p.minX;
    const pd = p.maxZ - p.minZ;
    const fg = new THREE.PlaneGeometry(pw, pd);
    scaleUV(fg, pw / 2.5, pd / 2.5);
    const f = new THREE.Mesh(fg, look.floor);
    f.rotation.x = -Math.PI / 2;
    f.position.set((p.minX + p.maxX) / 2, 0.012, (p.minZ + p.maxZ) / 2);
    bc.scene.add(f);
  }
  if (ceiling) {
    const cg = new THREE.PlaneGeometry(w, d);
    scaleUV(cg, w / 3, d / 3);
    const c = new THREE.Mesh(cg, look.ceiling);
    c.rotation.x = Math.PI / 2;
    c.position.set((r.minX + r.maxX) / 2, height - 0.01, (r.minZ + r.maxZ) / 2);
    bc.scene.add(c);
    const roof = new THREE.Mesh(rbox(w + 0.8, 0.35, d + 0.8, 0.12), m.hull);
    roof.position.set((r.minX + r.maxX) / 2, height + 0.17, (r.minZ + r.maxZ) / 2);
    bc.scene.add(roof);
  }
}

function scaleUV(g: THREE.BufferGeometry, sx: number, sy: number): void {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
}

const HALL_OUTLINE: [number, number][] = [
  [-7, 18],
  [7, 18],
  [10, 15],
  [10, 1],
  [7, -2],
  [-7, -2],
  [-10, 1],
  [-10, 15],
];

/** The main hall: a chamfered room with a dome. Returns the dome props. */
export function buildHall(bc: BuildContext): void {
  const m = materials();
  const H = HALL_HEIGHT;
  // Walls with gaps: tunnel (south), generator (west), pump (east), corridor and workshop (north).
  wall(bc, -7, 18, 7, 18, { height: H, gaps: [{ from: 5, to: 9 }] });
  wall(bc, 7, 18, 10, 15, { height: H });
  wall(bc, 10, 15, 10, 1, { height: H, gaps: [{ from: 5, to: 9 }] });
  wall(bc, 10, 1, 7, -2, { height: H });
  // The corridor door (x 2 to 6, to the control room) and the workshop door (x -4 to -6.2).
  wall(bc, 7, -2, -7, -2, { height: H, gaps: [{ from: 1, to: 5 }, { from: 11, to: 13.2 }] });
  wall(bc, -7, -2, -10, 1, { height: H });
  wall(bc, -10, 1, -10, 15, { height: H, gaps: [{ from: 5, to: 9 }] });
  wall(bc, -10, 15, -7, 18, { height: H });

  // Floor: the octagon shape.
  const shape = new THREE.Shape(HALL_OUTLINE.map(([x, z]) => new THREE.Vector2(x, -z)));
  const fg = new THREE.ShapeGeometry(shape);
  const uv = fg.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.5, uv.getY(i) / 2.5);
  const floor = new THREE.Mesh(fg, m.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.012;
  bc.scene.add(floor);
  // A round inlay in the floor.
  const inlay = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.8, 40), mat(PALETTE.ochre));
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.set(0, 0.02, 8);
  bc.scene.add(inlay);

  // Flat roof ring with a round hole for the dome.
  const roofShape = new THREE.Shape(HALL_OUTLINE.map(([x, z]) => new THREE.Vector2(x, -(z - 8))));
  const hole = new THREE.Path();
  hole.absarc(0, 0, 9.4, 0, Math.PI * 2, true);
  roofShape.holes.push(hole);
  const rg = new THREE.ShapeGeometry(roofShape, 24);
  const under = new THREE.Mesh(rg, m.ceiling);
  under.rotation.x = -Math.PI / 2;
  under.position.set(0, H - 0.01, 8);
  m.ceiling.side = THREE.DoubleSide;
  bc.scene.add(under);
  const top = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 0.35, bevelEnabled: false, curveSegments: 24 }), m.hull);
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, H, 8);
  bc.scene.add(top);
}

/** The dome over the hall, built from panels. `missing` panels are holes (for a damaged dome). */
export function domeGeometry(missing: (ring: number, seg: number) => boolean, glassRing: boolean): {
  panels: THREE.BufferGeometry | null;
  ribs: THREE.BufferGeometry;
  glass: THREE.BufferGeometry | null;
} {
  const R = 9.4;
  const SEG = 16;
  const RINGS = 4;
  const panels: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const ribs: THREE.BufferGeometry[] = [];
  const thetaTop = 0.32;
  for (let ri = 0; ri < RINGS; ri++) {
    const t0 = thetaTop + ((Math.PI / 2 - thetaTop) * ri) / RINGS;
    const t1 = thetaTop + ((Math.PI / 2 - thetaTop) * (ri + 1)) / RINGS;
    for (let s = 0; s < SEG; s++) {
      if (missing(ri, s)) continue;
      // No gaps between panels: a gap lets the sky (and the low sun) shine through. The ribs and rings give the panel lines.
      const g = new THREE.SphereGeometry(R, 2, 2, (s / SEG) * Math.PI * 2, (Math.PI * 2) / SEG, t0, t1 - t0);
      g.deleteAttribute('uv');
      panels.push(g);
    }
  }
  if (glassRing) {
    const g = new THREE.SphereGeometry(R - 0.05, SEG, 3, 0, Math.PI * 2, 0, thetaTop);
    g.deleteAttribute('uv');
    glass.push(g);
  }
  for (let s = 0; s < SEG; s++) {
    const a = (s / SEG) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 8 }, (_, i) => {
        const th = (i / 7) * (Math.PI / 2);
        // The same angle convention as SphereGeometry (x = -cos, z = sin), so each rib sits on a panel seam.
        return new THREE.Vector3(-Math.sin(th) * Math.cos(a) * (R + 0.02), Math.cos(th) * (R + 0.02), Math.sin(th) * Math.sin(a) * (R + 0.02));
      }),
    );
    const tg = new THREE.TubeGeometry(curve, 10, 0.1, 5, false);
    tg.deleteAttribute('uv');
    ribs.push(tg);
  }
  // Thin rings on the seams between the rows of panels, inside and outside.
  for (let ri = 1; ri <= RINGS; ri++) {
    const t = thetaTop + ((Math.PI / 2 - thetaTop) * ri) / RINGS;
    for (const off of [-0.03, 0.03]) {
      const ring = new THREE.TorusGeometry(Math.sin(t) * (R + off), 0.05, 4, 64);
      ring.rotateX(Math.PI / 2);
      ring.translate(0, Math.cos(t) * (R + off), 0);
      ring.deleteAttribute('uv');
      ribs.push(ring);
    }
  }
  {
    const t = thetaTop;
    const ring = new THREE.TorusGeometry(Math.sin(t) * R, 0.07, 4, 48);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, Math.cos(t) * R, 0);
    ring.deleteAttribute('uv');
    ribs.push(ring);
  }
  return {
    panels: panels.length ? mergeGeometries(panels) : null,
    ribs: mergeGeometries(ribs),
    glass: glass.length ? mergeGeometries(glass) : null,
  };
}

/** All rect rooms. */
export function buildRooms(bc: BuildContext): void {
  const R = ROOMS;
  // Generator room (west).
  wall(bc, -22, 2, -10, 2);
  wall(bc, -22, 2, -22, 14);
  wall(bc, -22, 14, -10, 14);
  floorAndCeiling(bc, R.gen, ROOM_HEIGHT);
  // Pump room (east).
  wall(bc, 10, 2, 22, 2);
  wall(bc, 22, 2, 22, 14);
  wall(bc, 10, 14, 22, 14);
  floorAndCeiling(bc, R.pump, ROOM_HEIGHT);
  // Workshop (north-west).
  // The workshop (west) and the control room (east) touch at x = -3.
  wall(bc, -14, -10, -3, -10);
  wall(bc, -14, -10, -14, -2);
  wall(bc, -14, -2, -7, -2);
  wall(bc, -3, -10, -3, -2);
  floorAndCeiling(bc, R.workshop, ROOM_HEIGHT);
  // Corridor to the control room.
  wall(bc, 2, -2, 2, -10, { ribs: false });
  wall(bc, 6, -2, 6, -10, { ribs: false });
  floorAndCeiling(bc, R.corridor, ROOM_HEIGHT);
  // Control room (north). The door gap is closed by a door prop.
  wall(bc, -3, -10, 11, -10, { gaps: [{ from: 5.5, to: 8.5 }] });
  wall(bc, -3, -22, 11, -22);
  wall(bc, -3, -22, -3, -10);
  wall(bc, 11, -22, 11, -10);
  floorAndCeiling(bc, R.control, ROOM_HEIGHT, true, SEAM_PIT);
  // Entrance tunnel (south). Its roof is a prop (it collapsed in the present).
  wall(bc, -2, 18, -2, 26, { ribs: false, height: 3.6 });
  wall(bc, 2, 18, 2, 26, { ribs: false, height: 3.6 });
  floorAndCeiling(bc, R.tunnel, 3.6, false);
}

/** A helper for props that only check the timeline. */
export const era = (c: WorldContext) => c.timeline;
