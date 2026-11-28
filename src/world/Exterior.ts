/** The planet surface around the station: terrain, rocks, trees, the landing pad and the radiator. */
import * as THREE from 'three';
import type { BuildContext } from './Layout';
import type { WorldContext } from '../state/Causality';
import { materials, mat, glow, PALETTE } from './Materials';
import { rbox, rockGeo, wobble, mesh, group, labelPlane } from './Geo';
import { rng } from './Dressing';
import { buildScatter, detailTerrain } from './Scatter';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function terrainHeight(x: number, z: number): number {
  const d = Math.hypot(x, z - 4);
  const ramp = THREE.MathUtils.smoothstep(d, 42, 110);
  const n =
    Math.sin(x * 0.045) * Math.cos(z * 0.05) * 6 +
    Math.sin(x * 0.11 + z * 0.07) * 2.5 +
    Math.sin(z * 0.17 - x * 0.03) * 1.2;
  return ramp * (n + 4 + ramp * 22) - 0.02;
}

export function buildTerrain(bc: BuildContext): void {
  const geo = new THREE.PlaneGeometry(700, 700, 140, 140);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  const low = new THREE.Color(0xb57d4b);
  const mid = new THREE.Color(0x9a5f3a);
  const high = new THREE.Color(0xd9b47a);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const h = terrainHeight(x, z);
    p.setY(i, h);
    const k = THREE.MathUtils.clamp(h / 30, 0, 1);
    c.copy(low).lerp(mid, Math.min(1, k * 2)).lerp(high, Math.max(0, k * 2 - 1));
    c.offsetHSL(0, 0, (Math.sin(x * 0.7) * Math.cos(z * 0.6)) * 0.02);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = materials().ground;
  m.vertexColors = true;
  const ground = new THREE.Mesh(geo, m);
  ground.userData.noCast = true;
  detailTerrain(m, bc.props);
  buildScatter(bc, terrainHeight);
  bc.scene.add(ground);

  // A path of flat stones from the pad to the entrance.
  const stone = mat(0xc9b08a);
  for (let i = 0; i < 9; i++) {
    const s = mesh(wobble(new THREE.CylinderGeometry(0.7, 0.75, 0.08, 8), 0.12, i), stone, (i % 2) * 0.6 - 0.3, 0.02, 27.5 + i * 0.9);
    s.rotation.y = i;
    bc.scene.add(s);
  }

  // Rocks around the station.
  const rand = rng(42);
  const rockMat = materials().rock;
  const rockDark = materials().rockDark;
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2;
    const r = 30 + rand() * 70;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r + 4;
    if (Math.abs(x) < 6 && z > 20) continue;
    if (x > 6 && x < 38 && z > -28 && z < 0) continue;
    const size = 0.6 + rand() * (r > 50 ? 4 : 1.8);
    const rock = mesh(rockGeo(size, i), rand() < 0.5 ? rockMat : rockDark, x, terrainHeight(x, z) + size * 0.2, z);
    rock.rotation.y = rand() * 6;
    bc.scene.add(rock);
    if (r < 72) bc.col.circle(x, z, size * 0.8);
  }
  // Tall rock spires far away: readable silhouettes on the horizon.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.3;
    const r = 130 + rand() * 60;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 18 + rand() * 30;
    const sp = mesh(wobble(new THREE.CylinderGeometry(1.5 + rand() * 2, 5 + rand() * 4, h, 7, 4), 1.6, i), rockDark, x, terrainHeight(x, z) + h / 2 - 2, z);
    bc.scene.add(sp);
  }
  // The player cannot walk far away from the station.
  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * Math.PI * 2;
    const a1 = ((i + 1) / 48) * Math.PI * 2;
    bc.col.segment(Math.cos(a0) * 70, Math.sin(a0) * 70 + 4, Math.cos(a1) * 70, Math.sin(a1) * 70 + 4, 0.5);
  }
}

/** A stylized tree. `kind` gives the look. */
export function makeTree(kind: 'alive' | 'dead' | 'giant' | 'ice' | 'charred' | 'crystal', seed: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const rand = rng(seed);
  const trunkCol = kind === 'charred' ? 0x241c18 : kind === 'ice' ? 0x8fa8b4 : kind === 'dead' ? 0x6b5a4a : 0x6e4a30;
  const trunkMat = mat(trunkCol);
  const h = (kind === 'giant' ? 7.5 : 3.2) * scale;
  const trunk = mesh(wobble(new THREE.CylinderGeometry(0.16 * scale * (kind === 'giant' ? 2.4 : 1), 0.32 * scale * (kind === 'giant' ? 2.4 : 1), h, 7, 4), 0.1 * scale, seed), trunkMat, 0, h / 2, 0, g);
  trunk.rotation.z = (rand() - 0.5) * 0.15;
  // Branches.
  const nb = kind === 'giant' ? 7 : 4;
  for (let i = 0; i < nb; i++) {
    const bl = (1 + rand() * 1.2) * scale * (kind === 'giant' ? 2 : 1);
    const b = mesh(new THREE.CylinderGeometry(0.05 * scale, 0.1 * scale, bl, 5), trunkMat, 0, h * (0.55 + rand() * 0.4), 0, g);
    const a = (i / nb) * Math.PI * 2 + rand();
    b.rotation.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9);
    b.position.x += Math.sin(a) * bl * 0.35;
    b.position.z -= Math.cos(a) * bl * 0.35;
  }
  if (kind === 'alive' || kind === 'giant') {
    const leafCols = [0xe08a3a, 0xd9a441, 0xc7652e];
    const nl = kind === 'giant' ? 9 : 5;
    for (let i = 0; i < nl; i++) {
      const r = (0.8 + rand() * 0.7) * scale * (kind === 'giant' ? 2.2 : 1);
      const a = rand() * Math.PI * 2;
      const rad = rand() * 1.1 * scale * (kind === 'giant' ? 2 : 1);
      mesh(wobble(new THREE.IcosahedronGeometry(r, 1), r * 0.3, seed + i), mat(leafCols[i % 3]), Math.cos(a) * rad, h + (rand() - 0.3) * r, Math.sin(a) * rad, g);
    }
  }
  if (kind === 'crystal') {
    const cm = mat(0xa07cff, { emissive: 0x7a4cff, emissiveIntensity: 1.2, roughness: 0.2 });
    for (let i = 0; i < 8; i++) {
      const c = mesh(new THREE.OctahedronGeometry(0.3 * scale, 0).scale(0.5, 2.4, 0.5), cm, (rand() - 0.5) * 1.4 * scale, h * (0.3 + rand() * 0.8), (rand() - 0.5) * 1.4 * scale, g);
      c.rotation.set(rand(), rand() * 3, rand());
    }
  }
  if (kind === 'ice') {
    const im = mat(0xd8f0f8, { roughness: 0.1, transparent: true, opacity: 0.8 });
    mesh(wobble(new THREE.IcosahedronGeometry(1.2 * scale, 1), 0.5, seed), im, 0, 0.6, 0, g);
  }
  return g;
}

export function buildExterior(bc: BuildContext): void {
  const m = materials();
  const P = bc.props;

  // Landing pad.
  const pad = group(bc.scene, 0, 0, 34);
  mesh(new THREE.CylinderGeometry(5, 5.3, 0.3, 24), m.hullDark, 0, 0.15, 0, pad);
  mesh(new THREE.RingGeometry(3.6, 4.0, 32).rotateX(-Math.PI / 2), mat(PALETTE.mutedYellow), 0, 0.31, 0, pad);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const l = mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(0xffb060, 2), Math.cos(a) * 4.7, 0.35, Math.sin(a) * 4.7, pad);
    l.userData.padLight = true;
  }
  // The station shuttle (only in the past).
  const shuttle = group(undefined, -9, 0, 33);
  mesh(rbox(3.2, 1.6, 6, 0.6), mat(PALETTE.cream), 0, 1.2, 0, shuttle);
  mesh(rbox(3.3, 0.3, 6.1, 0.12), mat(PALETTE.orange), 0, 1.3, 0, shuttle);
  mesh(rbox(2.2, 0.7, 1.2, 0.3), mat(0x9fd8e0, { emissive: 0x4a8a90, emissiveIntensity: 0.5 }), 0, 1.7, -2.6, shuttle);
  mesh(rbox(5.4, 0.15, 1.4, 0.07), mat(PALETTE.cream), 0, 1.1, 1.8, shuttle);
  mesh(new THREE.CylinderGeometry(0.4, 0.6, 0.8, 10).rotateX(Math.PI / 2), m.hullDark, 0, 1.2, 3.3, shuttle);
  const shuttlePad = group(undefined, -9, 0, 33);
  mesh(new THREE.CylinderGeometry(4, 4.2, 0.25, 20), m.hullDark, 0, 0.12, 0, shuttlePad);
  bc.scene.add(shuttlePad);
  void shuttle; // The Wren now lives in the hangar.

  // The tree near the entrance.
  P.prop(
    'entrance-tree',
    {
      alive: makeTree('alive', 5),
      dead: makeTree('dead', 5),
      giant: makeTree('giant', 5, 0.8),
      ice: makeTree('ice', 5),
      charred: makeTree('charred', 5),
      crystal: makeTree('crystal', 5),
    },
    (c) => {
      if (c.timeline === 'past') return 'alive';
      if (c.timeline === 'present') return c.d.burned ? 'charred' : 'dead';
      return { overgrown: 'giant', frozen: 'ice', ash: 'charred', seam: 'crystal' }[c.d.futureLook];
    },
    V(-8, 1, 23),
  ).root.position.set(-8, 0, 23);
  bc.col.circle(-8, 23, 0.6);

  // Small alien plants: glowing bulbs in the past, dry in the present, wild in the future.
  const rand = rng(7);
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2;
    const r = 26 + rand() * 18;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r + 4;
    if (Math.abs(x) < 5 && z > 20) continue;
    const mk = (col: number, bulb: number | null, s: number) => {
      const g = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const st = mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.9 * s, 5).translate(0, 0.45 * s, 0), mat(col), 0, 0, 0, g);
        st.rotation.set((k - 1.5) * 0.25, k, (k % 2) * 0.3 - 0.15);
        if (bulb !== null) mesh(new THREE.SphereGeometry(0.1 * s, 8, 6), glow(bulb, 1.8), Math.sin(st.rotation.z) * -0.8 * s, 0.85 * s, Math.sin(st.rotation.x) * 0.8 * s, g);
      }
      return g;
    };
    const pr = P.prop(
      'plant' + i,
      { past: mk(0x8a7a3a, 0xffb85a, 1), dry: mk(0x6b5a48, null, 0.8), wild: mk(0x5f7a3a, 0xc8f08a, 1.8), seam: mk(0x5a4a7a, 0xb08aff, 1.3) },
      (c) => (c.timeline === 'past' ? 'past' : c.timeline === 'present' ? 'dry' : c.d.futureLook === 'seam' ? 'seam' : c.d.futureLook === 'overgrown' ? 'wild' : 'dry'),
      V(x, 0.5, z),
    );
    pr.root.position.set(x, 0, z);
  }

  // The memorial (only in futures where Bella did not survive).
  const memorial = group(undefined, 8, 0, 30);
  mesh(wobble(new THREE.BoxGeometry(1.1, 1.3, 0.35, 2, 2, 1), 0.08, 11), mat(0x8f8a80), 0, 0.65, 0, memorial);
  const plate = labelPlane(['BELLA VENN', 'Engineer', 'She held the door.'], 0.9, 0.55, { bg: '#5a4a38', color: '#f0dcb0', font: 30 });
  plate.position.set(0, 0.8, 0.181);
  memorial.add(plate);
  for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.06, 6, 4), glow(0xffd28a, 2), -0.4 + i * 0.2, 0.06, 0.45, memorial);
  memorial.rotation.y = -0.4;
  P.prop('memorial', { memorial }, (c) => (c.timeline === 'future' && !c.d.bellaSurvived ? 'memorial' : ''), V(8, 1, 30));
  bc.col.circle(8, 30, 0.7, (c) => c.timeline === 'future' && !c.d.bellaSurvived);

  // Dosh's memorial (only in futures where he stayed aboard).
  const dm = group(undefined, 11.2, 0, 30.4);
  mesh(wobble(new THREE.BoxGeometry(1.0, 1.1, 0.35, 2, 2, 1), 0.08, 17), mat(0x8a8478), 0, 0.55, 0, dm);
  const dplate = labelPlane(['DOSH OKAFOR', 'Mechanic', 'He kept the lights on.'], 0.85, 0.5, { bg: '#4a4a38', color: '#f0dcb0', font: 30 });
  dplate.position.set(0, 0.68, 0.181);
  dm.add(dplate);
  const wr = group(dm, 0, 0.02, 0.45);
  mesh(rbox(0.05, 0.03, 0.42, 0.01), mat(0x8a7a6a, { metalness: 0.4 }), 0, 0, 0, wr).rotation.y = 0.5;
  dm.rotation.y = -0.6;
  P.prop('dosh-memorial', { dm }, (c) => (c.timeline === 'future' && c.d.doshStayed ? 'dm' : ''), V(11.2, 1, 30.4));
  bc.col.circle(11.2, 30.4, 0.6, (c) => c.timeline === 'future' && c.d.doshStayed);
}

/** The exterior radiator on the east wall of the pump room, with its shutters. */
export function buildRadiator(bc: BuildContext): { slats: THREE.Object3D[]; lever: THREE.Object3D } {
  const m = materials();
  const g = group(bc.scene, 22.9, 0, 8);
  mesh(rbox(1.0, 3.4, 5.2, 0.12), m.hullDark, 0.2, 1.9, 0, g);
  // Fins.
  for (let i = 0; i < 12; i++) mesh(new THREE.BoxGeometry(0.6, 3.0, 0.05), m.metal, 0.55, 1.9, -2.2 + i * 0.4, g);
  // Shutter slats (they turn open).
  const slats: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const s = mesh(rbox(0.06, 0.42, 5.0, 0.02), mat(PALETTE.orange), 0.95, 0.4 + i * 0.4 + 0.2, 0, g);
    slats.push(s);
  }
  // The lever to open the shutters.
  const base = mesh(rbox(0.4, 0.6, 0.4, 0.06), m.trim, 1.0, 1.1, 3.1, g);
  const lever = group(base, 0.1, 0.15, 0);
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6).translate(0, 0.35, 0), m.metal, 0, 0, 0, lever);
  mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(0xb03a2a), 0, 0.72, 0, lever);
  // A sign.
  const sign = labelPlane(['PIPE A · RADIATOR', 'SHUTTERS'], 1.4, 0.5, { bg: '#2a3350', color: '#e3c565', font: 28 });
  sign.position.set(1.02, 3.3, 0);
  sign.rotation.y = Math.PI / 2;
  g.add(sign);
  bc.col.box(23.4, 8, 1.4, 5.4);
  bc.col.box(23.9, 11.1, 0.6, 0.6);
  return { slats, lever };
}

export function setRadiator(slats: THREE.Object3D[], lever: THREE.Object3D, open: number): void {
  for (const s of slats) s.rotation.z = open * 1.2;
  lever.rotation.z = -0.7 + open * 1.4;
}

export type { WorldContext };
