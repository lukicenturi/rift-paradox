/**
 * Procedural room dressing. Each generator fills a room with instanced details
 * for one look of the station: tidy crates, debris, moss, crystals, ash or ice.
 * The details stay near the walls, so they do not block the player.
 */
import * as THREE from 'three';
import { SEAM_PIT } from './Layout';
import { mat, glow, PALETTE, materials } from './Materials';
import { rockGeo, rbox, wobble } from './Geo';

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Door centers: dressing stays clear of them. */
const DOORS: [number, number][] = [
  [0, 18],
  [0, 26],
  [-10, 8],
  [10, 8],
  [0, -2],
  [-5.1, -2],
  [0, -10],
];

/** A random point near the walls of the room, not in a doorway. */
function edgePoint(r: Rect, rand: () => number, inset = 0.4, depth = 1.2): { x: number; z: number; rot: number } {
  for (let i = 0; i < 12; i++) {
    const p = edgePointRaw(r, rand, inset, depth);
    const inPit = p.x > SEAM_PIT.minX - 0.8 && p.x < SEAM_PIT.maxX + 0.8 && p.z > SEAM_PIT.minZ - 0.8 && p.z < SEAM_PIT.maxZ + 0.8;
    if (!inPit && !DOORS.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 2.6)) return p;
  }
  return edgePointRaw(r, rand, inset, depth);
}

function edgePointRaw(r: Rect, rand: () => number, inset: number, depth: number): { x: number; z: number; rot: number } {
  const side = Math.floor(rand() * 4);
  const off = inset + rand() * depth;
  const t = rand();
  switch (side) {
    case 0:
      return { x: r.minX + off, z: r.minZ + (r.maxZ - r.minZ) * t, rot: Math.PI / 2 };
    case 1:
      return { x: r.maxX - off, z: r.minZ + (r.maxZ - r.minZ) * t, rot: -Math.PI / 2 };
    case 2:
      return { x: r.minX + (r.maxX - r.minX) * t, z: r.minZ + off, rot: 0 };
    default:
      return { x: r.minX + (r.maxX - r.minX) * t, z: r.maxZ - off, rot: Math.PI };
  }
}

function anyPoint(r: Rect, rand: () => number, inset = 0.6): { x: number; z: number } {
  return {
    x: r.minX + inset + rand() * (r.maxX - r.minX - inset * 2),
    z: r.minZ + inset + rand() * (r.maxZ - r.minZ - inset * 2),
  };
}

const dummy = new THREE.Object3D();

function instanced(
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
  place: (i: number, o: THREE.Object3D) => void,
): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, material, count);
  for (let i = 0; i < count; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    place(i, dummy);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  }
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}

// Shared geometries and materials for the dressing.
let G: ReturnType<typeof buildShared> | null = null;
function buildShared() {
  const m = materials();
  return {
    crate: rbox(0.8, 0.6, 0.6, 0.06),
    crateMat: mat(PALETTE.ochre, { map: undefined }),
    crateTeal: mat(PALETTE.teal),
    rubble: rockGeo(0.28, 3, 0),
    rubbleMat: m.rubble,
    panel: rbox(1.2, 0.06, 0.8, 0.02),
    panelMat: m.wall,
    moss: wobble(new THREE.SphereGeometry(0.6, 8, 5), 0.25, 5).scale(1, 0.18, 1),
    mossMat: mat(0x6f8f4a),
    mossDark: mat(0x4f6e3a),
    vine: new THREE.CylinderGeometry(0.03, 0.05, 1, 5).translate(0, -0.5, 0),
    vineMat: mat(0x557a3a),
    bulb: new THREE.SphereGeometry(0.07, 8, 6),
    bulbMat: glow(0xc8f08a, 2.2),
    crystal: new THREE.OctahedronGeometry(0.3, 0).scale(0.5, 2.2, 0.5),
    crystalMat: mat(0xa07cff, { emissive: 0x7a4cff, emissiveIntensity: 1.3, roughness: 0.25, transparent: true, opacity: 0.88 }),
    ash: wobble(new THREE.SphereGeometry(0.5, 8, 5), 0.3, 9).scale(1, 0.22, 1),
    ashMat: mat(0x2b2522),
    beam: rbox(2.2, 0.18, 0.18, 0.03),
    beamMat: mat(0x1d1816),
    ember: new THREE.SphereGeometry(0.04, 6, 4),
    emberMat: glow(0xff6a2a, 3),
    ice: wobble(new THREE.IcosahedronGeometry(0.5, 0), 0.25, 2),
    iceMat: mat(0xcfeaf2, { roughness: 0.15, metalness: 0.0, transparent: true, opacity: 0.85, emissive: 0x2a4a5a, emissiveIntensity: 0.3 }),
    icicle: new THREE.ConeGeometry(0.08, 0.7, 5).rotateX(Math.PI).translate(0, -0.35, 0),
    dust: rbox(0.5, 0.04, 0.5, 0.02),
    dustMat: mat(0x8f8a80),
  };
}
function S() {
  if (!G) G = buildShared();
  return G;
}

export type DressingKind = 'tidy' | 'debris' | 'moss' | 'crystal' | 'ash' | 'ice' | 'burned' | 'none';

export function dressRoom(kind: DressingKind, r: Rect, seed: number, ceiling = 4.2): THREE.Group {
  const g = new THREE.Group();
  const s = S();
  const rand = rng(seed * 977 + kind.length * 31);
  const area = (r.maxX - r.minX) * (r.maxZ - r.minZ);
  const n = (k: number) => Math.max(2, Math.round(area * k));

  if (kind === 'tidy') {
    const c = n(0.03);
    const bottoms: { x: number; z: number; rot: number }[] = [];
    g.add(
      instanced(s.crate, s.crateMat, c, (_i, o) => {
        const p = edgePoint(r, rand, 0.5, 0.4);
        const rot = p.rot + (rand() - 0.5) * 0.2;
        o.position.set(p.x, 0.3, p.z);
        o.rotation.y = rot;
        bottoms.push({ x: p.x, z: p.z, rot });
      }),
    );
    // The small teal crates stand ON the big crates (top of a big crate: 0.6 m; a small crate is 0.48 m high).
    g.add(
      instanced(s.crate, s.crateTeal, Math.ceil(c / 2), (i, o) => {
        const b = bottoms[(i * 2) % bottoms.length];
        o.position.set(b.x + (rand() - 0.5) * 0.12, 0.6 + 0.24, b.z + (rand() - 0.5) * 0.08);
        o.scale.setScalar(0.8);
        o.rotation.y = b.rot + (rand() - 0.5) * 0.3;
      }),
    );
  }

  if (kind === 'debris' || kind === 'burned') {
    g.add(
      instanced(s.rubble, kind === 'burned' ? s.ashMat : s.rubbleMat, n(0.22), (_i, o) => {
        const p = rand() < 0.75 ? edgePoint(r, rand, 0.3, 1.4) : anyPoint(r, rand);
        o.position.set(p.x, 0.08, p.z);
        o.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        o.scale.setScalar(0.4 + rand() * 0.9);
      }),
    );
    g.add(
      instanced(s.panel, kind === 'burned' ? s.beamMat : s.panelMat, n(0.03), (_i, o) => {
        const p = edgePoint(r, rand, 0.4, 0.8);
        o.position.set(p.x, 0.25, p.z);
        o.rotation.set((rand() - 0.5) * 1.2, rand() * 3, (rand() - 0.5) * 0.8);
      }),
    );
    g.add(
      instanced(s.crate, s.crateMat, n(0.012), (_i, o) => {
        const p = edgePoint(r, rand, 0.5, 0.6);
        o.position.set(p.x, 0.28, p.z);
        o.rotation.set(0, rand() * 3, rand() < 0.5 ? Math.PI / 2 : 0);
      }),
    );
    g.add(
      instanced(s.dust, s.dustMat, n(0.04), (_i, o) => {
        const p = anyPoint(r, rand);
        o.position.set(p.x, 0.015, p.z);
        o.scale.set(1 + rand() * 2, 1, 1 + rand() * 2);
        o.rotation.y = rand() * 3;
      }),
    );
  }

  if (kind === 'burned') {
    g.add(
      instanced(s.ash, s.ashMat, n(0.06), (_i, o) => {
        const p = anyPoint(r, rand);
        o.position.set(p.x, 0.02, p.z);
        o.scale.setScalar(0.8 + rand() * 1.6);
      }),
    );
    g.add(
      instanced(s.beam, s.beamMat, n(0.015), (_i, o) => {
        const p = edgePoint(r, rand, 0.4, 1.5);
        o.position.set(p.x, 0.4 + rand() * 0.4, p.z);
        o.rotation.set(rand() * 0.6, rand() * 3, rand() * 0.9);
      }),
    );
    g.add(
      instanced(s.ember, s.emberMat, n(0.05), (_i, o) => {
        const p = anyPoint(r, rand);
        o.position.set(p.x, 0.05, p.z);
      }),
    );
  }

  if (kind === 'moss') {
    g.add(
      instanced(s.moss, s.mossMat, n(0.12), (_i, o) => {
        const p = rand() < 0.6 ? edgePoint(r, rand, 0.2, 1.6) : anyPoint(r, rand);
        o.position.set(p.x, 0.02, p.z);
        o.scale.set(0.8 + rand() * 2, 1, 0.8 + rand() * 2);
        o.rotation.y = rand() * 3;
      }),
    );
    g.add(
      // Moss on the walls: flat against the wall (not in the air in front of it).
      instanced(s.moss, s.mossDark, n(0.05), (_i, o) => {
        const p = edgePoint(r, rand, 0.24, 0.0); // The wall surface is 0.2 m in from the room edge.
        o.position.set(p.x, 0.5 + rand() * 2.5, p.z);
        o.scale.set(0.6 + rand(), 0.9, 0.9 + rand() * 0.8);
        // Stand the flat patch up (x), then turn it to face the room (y).
        o.rotation.set(Math.PI / 2, p.rot, 0, 'YXZ');
      }),
    );
    g.add(
      instanced(s.vine, s.vineMat, n(0.08), (_i, o) => {
        const p = rand() < 0.7 ? edgePoint(r, rand, 0.2, 1.2) : anyPoint(r, rand, 1.5);
        o.position.set(p.x, ceiling, p.z);
        o.scale.set(1, 0.8 + rand() * 2.4, 1);
        o.rotation.set((rand() - 0.5) * 0.2, 0, (rand() - 0.5) * 0.2);
      }),
    );
    g.add(
      instanced(s.bulb, s.bulbMat, n(0.05), (_i, o) => {
        const p = edgePoint(r, rand, 0.3, 1.4);
        const k = 0.7 + rand() * 1.2;
        o.position.set(p.x, 0.07 * k * 0.6, p.z); // Resting on the floor, a little sunk in.
        o.scale.setScalar(k);
      }),
    );
  }

  if (kind === 'crystal') {
    g.add(
      instanced(s.crystal, s.crystalMat, n(0.09), (_i, o) => {
        const p = edgePoint(r, rand, 0.2, 1.0);
        const up = rand() < 0.2;
        o.position.set(p.x, up ? ceiling : 0.2, p.z);
        o.rotation.set((rand() - 0.5) * 1.1 + (up ? Math.PI : 0), rand() * 3, (rand() - 0.5) * 1.1);
        o.scale.setScalar(0.6 + rand() * 1.8);
      }),
    );
    g.add(
      instanced(s.rubble, s.rubbleMat, n(0.06), (_i, o) => {
        const p = edgePoint(r, rand, 0.3, 1.2);
        o.position.set(p.x, 0.08, p.z);
        o.scale.setScalar(0.5 + rand() * 0.6);
        o.rotation.set(rand() * 3, rand() * 3, 0);
      }),
    );
  }

  if (kind === 'ice') {
    g.add(
      instanced(s.ice, s.iceMat, n(0.08), (_i, o) => {
        const p = edgePoint(r, rand, 0.2, 1.2);
        o.position.set(p.x, 0.2 + rand() * 0.3, p.z);
        o.scale.set(0.6 + rand() * 1.6, 0.5 + rand() * 1.8, 0.6 + rand() * 1.6);
        o.rotation.set(rand(), rand() * 3, rand());
      }),
    );
    g.add(
      instanced(s.icicle, s.iceMat, n(0.12), (_i, o) => {
        const p = rand() < 0.6 ? edgePoint(r, rand, 0.2, 1.4) : anyPoint(r, rand);
        o.position.set(p.x, ceiling, p.z);
        o.scale.set(1, 0.6 + rand() * 1.8, 1);
      }),
    );
  }
  return g;
}

/** Ambient floating particles in a box (dust, spores, embers, motes). The vertex shader animates them. */
export function particleField(
  r: Rect,
  count: number,
  color: number,
  opts: { size?: number; rise?: number; height?: number; opacity?: number; additive?: boolean } = {},
): THREE.Points {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const rand = rng(count * 13 + Math.round(r.minX * 7 + r.minZ * 3));
  const h = opts.height ?? 4;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = r.minX + rand() * (r.maxX - r.minX);
    pos[i * 3 + 1] = rand() * h;
    pos[i * 3 + 2] = r.minZ + rand() * (r.maxZ - r.minZ);
    seed[i] = rand() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: opts.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      color: { value: new THREE.Color(color) },
      size: { value: opts.size ?? 3.0 },
      rise: { value: opts.rise ?? 0.05 },
      height: { value: h },
      opacity: { value: opts.opacity ?? 0.6 },
    },
    vertexShader: `attribute float seed; uniform float time; uniform float size; uniform float rise; uniform float height;
      varying float vA;
      void main(){ vec3 p = position;
        p.y = mod(p.y + time*rise*(0.5+fract(seed)), height);
        p.x += sin(time*0.3 + seed)*0.3; p.z += cos(time*0.27 + seed*1.3)*0.3;
        vA = 0.5 + 0.5*sin(time*1.5 + seed*6.0);
        vec4 mv = modelViewMatrix*vec4(p,1.0);
        gl_PointSize = size * (8.0 / -mv.z);
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 color; uniform float opacity; varying float vA;
      void main(){ vec2 c = gl_PointCoord-0.5; float d = length(c); if(d>0.5) discard;
        gl_FragColor = vec4(color, (1.0-d*2.0)*opacity*vA); }`,
  });
  const pts = new THREE.Points(geo, material);
  pts.frustumCulled = false;
  return pts;
}

export const fieldMaterials: THREE.ShaderMaterial[] = [];
export function trackField(p: THREE.Points): THREE.Points {
  fieldMaterials.push(p.material as THREE.ShaderMaterial);
  return p;
}
