/**
 * Bella's tree: a tree from Tessaly, grown from the seed that her father sent.
 * It is built by code: a curved trunk with roots, branches that split and taper,
 * layered clusters of warm leaves, and small seed pods that glow like tiny lanterns.
 * One generator makes every version: young (2614), big (2914), huge (3207), and the dead, burned,
 * frozen and crystal versions of the other histories.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type TreeLook = 'young' | 'big' | 'huge' | 'dead' | 'burned' | 'ice' | 'crystal';

interface Style {
  /** Height of the trunk before it splits (m). */
  trunk: number;
  /** Radius of the trunk at the base (m). */
  radius: number;
  /** Levels of branches after the trunk. */
  levels: number;
  /** Length of the first branches (m). */
  reach: number;
  bark: number;
  leaves: number[] | null;
  /** Size of a leaf cluster (m). */
  leafSize: number;
  pods: boolean;
  /** What grows on the branch tips when there are no leaves. */
  tips?: 'ice' | 'crystal';
}

const AUTUMN = [0xe0782e, 0xd9a441, 0xb8462a, 0xf0c060];
const SPRING = [0xc9c24a, 0xe3b04a, 0x9fb848, 0xe08a3a];

const STYLES: Record<TreeLook, Style> = {
  young: { trunk: 1.1, radius: 0.08, levels: 2, reach: 0.75, bark: 0x7a5236, leaves: SPRING, leafSize: 0.38, pods: false },
  big: { trunk: 1.7, radius: 0.36, levels: 4, reach: 2.5, bark: 0x6b4a30, leaves: AUTUMN, leafSize: 0.85, pods: true },
  huge: { trunk: 2.3, radius: 0.52, levels: 4, reach: 3.4, bark: 0x5e4130, leaves: AUTUMN, leafSize: 1.15, pods: true },
  dead: { trunk: 1.7, radius: 0.36, levels: 3, reach: 2.5, bark: 0x6e6256, leaves: null, leafSize: 0, pods: false },
  burned: { trunk: 1.7, radius: 0.36, levels: 3, reach: 2.1, bark: 0x221a16, leaves: null, leafSize: 0, pods: false },
  ice: { trunk: 1.7, radius: 0.36, levels: 3, reach: 2.5, bark: 0x9ab4c0, leaves: null, leafSize: 0, pods: false, tips: 'ice' },
  crystal: { trunk: 1.7, radius: 0.36, levels: 3, reach: 2.5, bark: 0x2e2638, leaves: null, leafSize: 0, pods: false, tips: 'crystal' },
};

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const UP = new THREE.Vector3(0, 1, 0);

export function makeBellaTree(look: TreeLook, seed = 11): THREE.Group {
  const st = STYLES[look];
  const r = rng(seed);
  const bark: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[][] = (st.leaves ?? []).map(() => []);
  const pods: THREE.BufferGeometry[] = [];
  const stems: THREE.BufferGeometry[] = [];
  const tips: THREE.BufferGeometry[] = [];

  /** A tapered piece of wood from a to b. */
  const limb = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number) => {
    const d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(rb, ra, d.length(), 7, 1);
    g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)));
    bark.push(g);
    // A ball at the joint, so that the pieces join smoothly.
    const j = new THREE.SphereGeometry(rb * 1.02, 7, 5);
    j.translate(b.x, b.y, b.z);
    bark.push(j);
  };

  /** A cluster of leaves: a few soft blobs around one point, a little flat. */
  const cluster = (p: THREE.Vector3, size: number) => {
    if (!st.leaves) return;
    const n = 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const s = size * (0.55 + r() * 0.5);
      const g = new THREE.IcosahedronGeometry(s, 1);
      // A little noise on the surface, so the blobs are not perfect spheres.
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) {
        const f = 1 + (r() - 0.5) * 0.22;
        pos.setXYZ(k, pos.getX(k) * f, pos.getY(k) * f * 0.72, pos.getZ(k) * f);
      }
      g.computeVertexNormals();
      g.translate(p.x + (r() - 0.5) * size * 1.3, p.y + (r() - 0.3) * size * 0.6, p.z + (r() - 0.5) * size * 1.3);
      leaves[Math.floor(r() * leaves.length)].push(g);
    }
    // Seed pods: small glowing drops that hang under the leaves.
    if (st.pods && r() < 0.55) {
      const hang = 0.25 + r() * 0.3;
      const top = p.clone().add(new THREE.Vector3((r() - 0.5) * size, -size * 0.35, (r() - 0.5) * size));
      const stem = new THREE.CylinderGeometry(0.008, 0.008, hang, 4);
      stem.translate(top.x, top.y - hang / 2, top.z);
      stems.push(stem);
      const pod = new THREE.SphereGeometry(0.07, 8, 6);
      pod.scale(1, 1.35, 1);
      pod.translate(top.x, top.y - hang - 0.06, top.z);
      pods.push(pod);
    }
  };

  /** Ice or crystal on a bare branch tip (the frozen and the Rift futures). */
  const tip = (p: THREE.Vector3) => {
    if (!st.tips) return;
    for (let i = 0; i < 2; i++) {
      const g = st.tips === 'ice' ? new THREE.IcosahedronGeometry(0.18 + r() * 0.12, 0) : new THREE.OctahedronGeometry(0.12, 0).scale(0.6, 2.4, 0.6);
      g.rotateY(r() * 3);
      g.rotateZ((r() - 0.5) * 0.8);
      g.translate(p.x + (r() - 0.5) * 0.2, p.y + 0.1, p.z + (r() - 0.5) * 0.2);
      tips.push(g);
    }
  };

  /** A branch, and the branches that split from it. */
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, level: number) => {
    // Bent a little upward and a little at random, in two pieces (so it curves).
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(new THREE.Vector3((r() - 0.5) * len * 0.15, len * 0.08, (r() - 0.5) * len * 0.15));
    const bend = dir.clone().add(new THREE.Vector3((r() - 0.5) * 0.3, 0.18, (r() - 0.5) * 0.3)).normalize();
    const end = mid.clone().addScaledVector(bend, len * 0.5);
    const rEnd = rad * 0.62;
    limb(from, mid, rad, rad * 0.8);
    limb(mid, end, rad * 0.8, rEnd);
    if (level >= st.levels) {
      cluster(end, st.leafSize);
      tip(end);
      return;
    }
    const kids = level === 0 ? 4 : 2 + (r() < 0.5 ? 1 : 0);
    const turn = r() * Math.PI * 2;
    for (let i = 0; i < kids; i++) {
      const az = turn + (i / kids) * Math.PI * 2 + (r() - 0.5) * 0.6;
      const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const tilt = (level === 0 ? 0.75 : 0.45) + r() * 0.35 + level * 0.08;
      const d = bend.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(out, Math.sin(tilt)).normalize();
      branch(end, d, len * (0.62 + r() * 0.12), rEnd, level + 1);
    }
    // Leaves along the outer branches too, not only at the tips: a fuller crown.
    if (level >= st.levels - 1) cluster(mid, st.leafSize * 0.8);
  };

  // The roots: thick fingers that flare out into the soil.
  const base = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r() * 0.5;
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    limb(base.clone().add(new THREE.Vector3(0, st.radius * 1.4, 0)), base.clone().addScaledVector(out, st.radius * 2.6).setY(-0.05), st.radius * 0.5, st.radius * 0.18);
  }
  // The trunk: three pieces with a soft S-curve.
  const p1 = new THREE.Vector3((r() - 0.5) * st.radius, st.trunk * 0.35, (r() - 0.5) * st.radius);
  const p2 = new THREE.Vector3((r() - 0.5) * st.radius * 1.6, st.trunk * 0.7, (r() - 0.5) * st.radius * 1.6);
  const p3 = new THREE.Vector3((r() - 0.5) * st.radius, st.trunk, (r() - 0.5) * st.radius);
  limb(base, p1, st.radius, st.radius * 0.88);
  limb(p1, p2, st.radius * 0.88, st.radius * 0.78);
  limb(p2, p3, st.radius * 0.78, st.radius * 0.7);
  branch(p3, new THREE.Vector3(0, 1, 0), st.reach, st.radius * 0.7, 0);

  const g = new THREE.Group();
  const add = (geos: THREE.BufferGeometry[], m: THREE.Material) => {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(geos.map((x) => x.toNonIndexed())), m);
    mesh.castShadow = true;
    g.add(mesh);
  };
  add(bark, new THREE.MeshStandardMaterial({ color: st.bark, roughness: 0.95, flatShading: true }));
  (st.leaves ?? []).forEach((c, i) => add(leaves[i], new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true })));
  add(stems, new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 1 }));
  add(pods, new THREE.MeshStandardMaterial({ color: 0xffc070, emissive: 0xff9a3a, emissiveIntensity: 1.6, roughness: 0.4 }));
  if (st.tips === 'ice') add(tips, new THREE.MeshStandardMaterial({ color: 0xd8f0f8, roughness: 0.1, transparent: true, opacity: 0.85 }));
  if (st.tips === 'crystal') add(tips, new THREE.MeshStandardMaterial({ color: 0xa07cff, emissive: 0x7a4cff, emissiveIntensity: 1.3, roughness: 0.25 }));
  return g;
}
