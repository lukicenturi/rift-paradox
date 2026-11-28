/**
 * Ground detail: a noise shader for the terrain, and ground cover drawn with instancing
 * (pebbles, and grass, ice, ash or crystals that depend on the look of the timeline).
 * Each kind is one draw call. The quality setting draws only a part of the instances.
 */
import * as THREE from 'three';
import type { BuildContext } from './Layout';
import { insideStation, ROOMS } from './Layout';
import type { WorldContext } from '../state/Causality';
import { rockGeo } from './Geo';

/** Add noise colour, dust streaks and darker steep slopes to the terrain material. */
/** The ground cover colour and amount (alpha) for each look: snow, ash, moss, violet dust. */
function groundCover(c: WorldContext): [number, number] {
  if (c.timeline === 'past') return [0x000000, 0];
  if (c.timeline === 'present') return c.d.presentLook === 'burned' ? [0x2a2420, 0.45] : [0x000000, 0];
  return (
    ({ frozen: [0xdce8f2, 0.85], ash: [0x2a2420, 0.7], overgrown: [0x4f6a34, 0.45], seam: [0x4a3866, 0.4] } as Record<string, [number, number]>)[
      c.d.futureLook
    ] ?? [0x000000, 0]
  );
}

export function detailTerrain(material: THREE.MeshStandardMaterial, props: BuildContext['props']): void {
  const cover = { value: new THREE.Vector4(0, 0, 0, 0) };
  const target = new THREE.Color();
  props.animators.push((dt, _t, ctxOf, tl) => {
    const [hex, amount] = groundCover(ctxOf(tl));
    target.set(hex);
    const k = Math.min(1, dt * 3);
    const v = cover.value;
    if (amount > 0) v.set(v.x + (target.r - v.x) * k, v.y + (target.g - v.y) * k, v.z + (target.b - v.z) * k, v.w);
    v.w += (amount - v.w) * k;
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCover = cover;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPosT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPosT = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPosT;
        uniform vec4 uCover;
        float tHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
        float tNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(tHash(i), tHash(i+vec2(1,0)), f.x), mix(tHash(i+vec2(0,1)), tHash(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // The viewing pit over the Seam (control room): the ground has a hole there.
        if (vWorldPosT.x > -1.8 && vWorldPosT.x < 1.8 && vWorldPosT.z > -21.6 && vWorldPosT.z < -19.6) discard;
        {
          vec2 q = vWorldPosT.xz;
          float n1 = tNoise(q*0.06); float n2 = tNoise(q*0.45); float n3 = tNoise(q*2.6);
          diffuseColor.rgb *= 0.66 + 0.42*n1 + 0.2*n2 + 0.1*n3;
          float streak = smoothstep(0.62, 0.92, tNoise(vec2(q.x*0.04 + q.y*0.01, q.y*0.55)));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.15, 1.07, 0.95), streak*0.7);
          vec3 wn = normalize(cross(dFdx(vWorldPosT), dFdy(vWorldPosT)));
          float slope = 1.0 - abs(wn.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.62, 0.58, 0.6), smoothstep(0.12, 0.38, slope));
          // The cover of this look (snow, ash, moss): patchy, so a little of the ground still shows.
          float coverMask = smoothstep(0.25, 0.75, n2*0.7 + n1*0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, uCover.rgb*(0.85 + 0.15*n3), uCover.a*(0.55 + 0.45*coverMask));
        }`,
      );
  };
  material.needsUpdate = true;
}

/** True where nothing may grow: inside or near buildings, on pads, paths and props. */
function blocked(x: number, z: number): boolean {
  for (const [dx, dz] of [
    [0, 0],
    [1.2, 0],
    [-1.2, 0],
    [0, 1.2],
    [0, -1.2],
  ])
    if (insideStation(x + dx, z + dz)) return true;
  const h = ROOMS.hangar;
  if (x > h.minX - 1.5 && x < h.maxX + 1.5 && z > h.minZ - 1.5 && z < h.maxZ + 2) return true;
  const near = (cx: number, cz: number, r: number) => (x - cx) ** 2 + (z - cz) ** 2 < r * r;
  if (near(0, 34, 6) || near(-9, 33, 4.8) || near(31.5, -14, 3) || near(23.5, 8, 3)) return true;
  if (near(8, 30.2, 1.4) || near(11.2, 30.6, 1.4) || near(9, 27, 1)) return true;
  if (Math.abs(x - 6) < 4.6 && Math.abs(z - 40.6) < 3) return true; // The lander.
  if (Math.abs(x) < 1.8 && z > 18 && z < 36) return true; // The path and the tunnel.
  return false;
}

type Kind = 'grass' | 'ice' | 'ash' | 'crystal';

/** Which ground cover a timeline look shows. */
function coverFor(c: WorldContext): Kind | 'none' {
  if (c.timeline === 'past') return 'grass';
  if (c.timeline === 'present') return c.d.presentLook === 'burned' ? 'ash' : 'grass';
  return ({ overgrown: 'grass', frozen: 'ice', ash: 'ash', seam: 'crystal' } as Record<string, Kind>)[c.d.futureLook] ?? 'none';
}

/** The grass colour (base and tip) for each look. */
function grassColors(c: WorldContext): [number, number] {
  if (c.timeline === 'past') return [0x6a5a2a, 0xd8c070]; // Dry golden grass.
  if (c.timeline === 'present') return [0x3a3024, 0x8a7656]; // Dead, grey-brown tufts.
  return [0x2e5a2c, 0x9ad06a]; // Lush green in the overgrown future.
}

/** A tuft of grass: 5 thin bent blades. Vertex colour goes from dark at the base to light at the tip. */
function tuftGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + i * 0.7;
    const lean = 0.15 + (i % 3) * 0.08;
    const h = 0.35 + (i % 4) * 0.09;
    const w = 0.028;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const bx = ca * 0.05;
    const bz = sa * 0.05;
    const px = -sa * w;
    const pz = ca * w;
    pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + ca * lean, h, bz + sa * lean);
    col.push(0, 0, 0, 0, 0, 0, 1, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('heightK', new THREE.Float32BufferAttribute(col.filter((_, i) => i % 3 === 0), 1));
  g.computeVertexNormals();
  return g;
}

let densitySetter: ((k: number) => void) | null = null;
let pendingDensity = 1;

/** Draw only a part (0..1) of the ground cover. */
export function setScatterDensity(k: number): void {
  pendingDensity = k;
  densitySetter?.(k);
}

export function buildScatter(bc: BuildContext, terrainHeight: (x: number, z: number) => number): void {
  const rand = mulberry(99);
  const pick = (count: number, rMin: number, rMax: number) => {
    const out: THREE.Vector3[] = [];
    let tries = 0;
    while (out.length < count && tries++ < count * 20) {
      // More cover near the station, less far away.
      const r = rMin + (rMax - rMin) * Math.pow(rand(), 1.6);
      const a = rand() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = 4 + Math.sin(a) * r;
      if (blocked(x, z)) continue;
      out.push(new THREE.Vector3(x, terrainHeight(x, z), z));
    }
    return out;
  };
  const time = { value: 0 };
  const meshes: THREE.InstancedMesh[] = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const place = (mesh: THREE.InstancedMesh, points: THREE.Vector3[], scale: (i: number) => number, tint: (i: number, c: THREE.Color) => void, tilt = 0.15) => {
    points.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.rotation.set((rand() - 0.5) * tilt, rand() * Math.PI * 2, (rand() - 0.5) * tilt);
      dummy.scale.setScalar(scale(i));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tint(i, color);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.userData.noCast = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    bc.scene.add(mesh);
    meshes.push(mesh);
  };

  // ---------- Pebbles (every timeline) ----------
  const pebbles = pick(1100, 6, 95);
  const pebbleMesh = new THREE.InstancedMesh(rockGeo(1, 3, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), pebbles.length);
  place(
    pebbleMesh,
    pebbles,
    () => 0.08 + Math.pow(rand(), 3) * 0.5,
    (_i, c) => c.setHSL(0.06 + rand() * 0.03, 0.25 + rand() * 0.15, 0.22 + rand() * 0.18),
    1,
  );

  // ---------- Grass tufts, with wind ----------
  const tufts = pick(7000, 7, 80);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  const base = { value: new THREE.Color() };
  const tip = { value: new THREE.Color() };
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uBase = base;
    shader.uniforms.uTip = tip;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float heightK;\nuniform float uTime;\nvarying float vH;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vH = heightK;
        vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime*1.7 + ip.x*0.35 + ip.z*0.21) * 0.5 + sin(uTime*3.1 + ip.x*1.3) * 0.15;
        transformed.x += sway * heightK * 0.12;
        transformed.z += sway * heightK * 0.06;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBase;\nuniform vec3 uTip;\nvarying float vH;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(uBase, uTip, vH);');
  };
  const grassMesh = new THREE.InstancedMesh(tuftGeometry(), grassMat, tufts.length);
  place(
    grassMesh,
    tufts,
    () => 0.45 + rand() * 0.6,
    (_i, c) => c.setScalar(0.8 + rand() * 0.4),
  );

  // ---------- Ice shards (the frozen future) ----------
  const shards = pick(900, 6, 70);
  const iceMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.12, 1, 5).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0xcfeaff, roughness: 0.15, metalness: 0.1, emissive: 0x204060, emissiveIntensity: 0.4, flatShading: true }),
    shards.length,
  );
  place(iceMesh, shards, () => 0.3 + Math.pow(rand(), 2) * 1.4, (_i, c) => c.setHSL(0.55, 0.4, 0.75 + rand() * 0.2), 0.6);

  // ---------- Ash stubs (burned histories) ----------
  const stubs = pick(1200, 6, 70);
  const ashMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.02, 0.04, 0.4, 4).translate(0, 0.2, 0),
    new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 1, emissive: 0x401000, emissiveIntensity: 0.15 }),
    stubs.length,
  );
  place(ashMesh, stubs, () => 0.6 + rand() * 0.8, (_i, c) => c.setScalar(0.6 + rand() * 0.4), 0.5);

  // ---------- Violet crystals (the open Seam) ----------
  const crystals = pick(700, 6, 70);
  const crystalMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.25, 0).scale(0.5, 2, 0.5).translate(0, 0.4, 0),
    new THREE.MeshStandardMaterial({ color: 0xd0a8ff, roughness: 0.2, emissive: 0x7040c0, emissiveIntensity: 0.8, flatShading: true }),
    crystals.length,
  );
  place(crystalMesh, crystals, () => 0.4 + Math.pow(rand(), 2) * 1.6, (_i, c) => c.setHSL(0.75 + rand() * 0.06, 0.6, 0.7), 0.8);

  const byKind: Record<Kind, THREE.InstancedMesh> = { grass: grassMesh, ice: iceMesh, ash: ashMesh, crystal: crystalMesh };
  const full = new Map(meshes.map((m) => [m, m.count]));
  densitySetter = (k) => {
    for (const m of meshes) m.count = Math.floor((full.get(m) ?? 0) * k);
  };
  densitySetter(pendingDensity);

  bc.props.animators.push((_dt, t, ctxOf, tl) => {
    time.value = t;
    const c = ctxOf(tl);
    const cover = coverFor(c);
    for (const [kind, mesh] of Object.entries(byKind) as [Kind, THREE.InstancedMesh][]) mesh.visible = cover === kind;
    if (cover === 'grass') {
      const [b, tp] = grassColors(c);
      base.value.set(b);
      tip.value.set(tp);
    }
  });
}

function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
