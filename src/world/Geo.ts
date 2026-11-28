/** Geometry helpers for a hand-made look: rounded boxes, wobbled shapes, small imperfections. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function hash3(x: number, y: number, z: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return s - Math.floor(s);
}

/** Move each vertex by a small, deterministic amount. */
export function wobble<T extends THREE.BufferGeometry>(geo: T, amount: number, seed = 1): THREE.BufferGeometry {
  const g = mergeVertices(geo.deleteAttribute('normal').deleteAttribute('uv'), 1e-4);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    p.setXYZ(
      i,
      x + (hash3(x, y, z, seed) - 0.5) * amount,
      y + (hash3(y, z, x, seed + 3) - 0.5) * amount,
      z + (hash3(z, x, y, seed + 7) - 0.5) * amount,
    );
  }
  g.computeVertexNormals();
  return g;
}

export function rbox(w: number, h: number, d: number, radius = 0.06, segs = 2): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, segs, Math.min(radius, w / 2, h / 2, d / 2));
}

export function mesh(
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  parent?: THREE.Object3D,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

/** A rock: a wobbled icosahedron. */
export function rockGeo(r: number, seed: number, detail = 1): THREE.BufferGeometry {
  const g = wobble(new THREE.IcosahedronGeometry(r, detail), r * 0.45, seed);
  g.scale(1, 0.7, 1);
  return g;
}

/** A cylinder pipe between two points. */
export function pipeBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material): THREE.Mesh {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, 10);
  const m = new THREE.Mesh(g, material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

export function group(parent?: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}

/** A simple text label on a canvas plane (for screens and signs). */
export function labelPlane(
  lines: string[],
  w: number,
  h: number,
  opts: { color?: string; bg?: string; font?: number; align?: CanvasTextAlign; glow?: boolean } = {},
): THREE.Mesh {
  const c = document.createElement('canvas');
  const px = 256;
  c.width = Math.round(px * (w / h));
  c.height = px;
  const g = c.getContext('2d')!;
  g.fillStyle = opts.bg ?? '#132033';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = opts.color ?? '#9fe3d4';
  const fs = opts.font ?? 34;
  g.font = `600 ${fs}px "Chakra Petch", sans-serif`;
  g.textAlign = opts.align ?? 'center';
  g.textBaseline = 'middle';
  const x = g.textAlign === 'center' ? c.width / 2 : 18;
  lines.forEach((l, i) => g.fillText(l, x, c.height / 2 + (i - (lines.length - 1) / 2) * fs * 1.25));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: opts.bg === 'transparent' });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
}
