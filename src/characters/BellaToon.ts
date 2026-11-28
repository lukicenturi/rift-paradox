/**
 * Bella Venn, in a bright cartoon style: a big head with large brown eyes, long lashes and thick brows,
 * twin high pigtails with red hair ties, pink ball earrings and a happy mouth. She wears a black top with
 * short sleeves, a yellow band with beads at the waist, a short flared black skirt, black leg warmers
 * and orange flat shoes. She always wears black.
 * It returns the same rig as the other characters, so the same animator moves her.
 */
import * as THREE from 'three';
import { mat } from '../world/Materials';
import { rbox, mesh, group } from '../world/Geo';
import { buildHand, type BellaRig, type CharacterStyle } from './BellaModel';

const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 14);

/** A tube along a curve that gets thinner from `r0` at the start to `r1` at the end (for the pigtails). */
function taperedTube(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, segs = 40, radial = 12): THREE.BufferGeometry {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, c);
    // Full at the start, a little fuller in the first third, then thinner to a soft tip.
    const r = THREE.MathUtils.lerp(r0, r1, Math.pow(t, 1.3)) * (1 + 0.25 * Math.sin(Math.min(1, t * 2.2) * Math.PI));
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).normalize().multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function buildBellaToon(style: CharacterStyle): BellaRig {
  const skin = mat(style.skin, { flat: false, roughness: 0.7 });
  const skinShade = mat(new THREE.Color(style.skin).multiplyScalar(0.9).getHex(), { flat: false, roughness: 0.7 });
  const black = mat(style.suit, { flat: false, roughness: 0.75 });
  const blackSoft = mat(style.suit, { flat: false, roughness: 0.8, side: THREE.DoubleSide });
  const hair = mat(style.hairColor, { flat: false, roughness: 0.45, metalness: 0.05 });
  const yellow = mat(0xe8c24a, { flat: false, roughness: 0.55 });
  const shoe = mat(0xd5642a, { flat: false, roughness: 0.5 });
  const red = mat(0xe0442c, { flat: false, roughness: 0.5 });
  const pink = mat(0xe85aa8, { flat: false, roughness: 0.35, emissive: 0x4a0a2a, emissiveIntensity: 0.4 });
  const white = mat(0xffffff, { flat: false, roughness: 0.3 });
  const shine = mat(0xffffff, { flat: false, emissive: 0xffffff, emissiveIntensity: 0.8 });
  const iris = mat(0x6b3b1e, { flat: false, roughness: 0.3 });
  const pupil = mat(0x120a06, { flat: false, roughness: 0.3 });
  const lashMat = mat(0x0e0c10, { flat: false, roughness: 0.6 });
  const lips = mat(0x8a2a35, { flat: false, roughness: 0.5 });
  const tongue = mat(0xe8707a, { flat: false, roughness: 0.6 });
  const blush = new THREE.MeshStandardMaterial({ color: 0xf08a8a, roughness: 0.9, transparent: true, opacity: 0.55 });

  const root = new THREE.Group();
  root.scale.setScalar(style.height ?? 1);
  const body = group(root);
  const hips = group(body, 0, 0.84, 0);

  // ---------- The skirt: short and flared, with a soft wave at the hem ----------
  mesh(rbox(0.28, 0.18, 0.2, 0.07), black, 0, 0, 0, hips);
  const skirtGeo = new THREE.LatheGeometry(
    [
      [0.3, -0.3],
      [0.29, -0.27],
      [0.23, -0.12],
      [0.18, 0.0],
      [0.162, 0.08],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  {
    const p = skirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > -0.2) continue;
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.05 * Math.sin(a * 9);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
      p.setY(i, y + 0.012 * Math.cos(a * 9));
    }
    skirtGeo.computeVertexNormals();
  }
  mesh(skirtGeo, blackSoft, 0, 0, 0, hips).scale.set(1, 1, 0.85);

  // ---------- The top: black, short sleeves, a round neck; a yellow band with beads at the waist ----------
  const chest = group(hips, 0, 0.1, 0);
  mesh(capsule(0.145, 0.22), black, 0, 0.23, 0, chest).scale.set(1.08, 1, 0.78);
  mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20).rotateX(Math.PI / 2), black, 0, 0.455, 0, chest);
  const band = mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.075, 28), yellow, 0, 0.0, 0, chest);
  band.scale.set(1.05, 1, 0.8);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    mesh(new THREE.SphereGeometry(0.014, 8, 6), yellow, Math.cos(a) * 0.166, 0.04, Math.sin(a) * 0.166 * 0.8, chest);
  }

  // ---------- Arms: a short black sleeve, then bare arms and hands ----------
  const arm = (side: 1 | -1) => {
    const sh = group(chest, side * 0.185, 0.41, 0);
    mesh(new THREE.SphereGeometry(0.058, 14, 10), black, 0, 0, 0, sh);
    mesh(capsule(0.054, 0.05), black, 0, -0.05, 0, sh);
    mesh(capsule(0.037, 0.15), skin, 0, -0.13, 0, sh);
    const el = group(sh, 0, -0.25, 0);
    mesh(capsule(0.034, 0.16), skin, 0, -0.1, 0, el);
    buildHand(el, side, skin, 0.86);
    return { sh, el };
  };
  const L = arm(1);
  const R = arm(-1);

  // ---------- Legs: bare knees, black leg warmers, orange flat shoes ----------
  const leg = (side: 1 | -1) => {
    const hp = group(hips, side * 0.075, -0.05, 0);
    mesh(capsule(0.055, 0.26), skin, 0, -0.19, 0, hp);
    const kn = group(hp, 0, -0.39, 0);
    mesh(capsule(0.046, 0.26), skin, 0, -0.17, 0, kn);
    mesh(capsule(0.056, 0.19), black, 0, -0.21, 0, kn);
    mesh(rbox(0.085, 0.06, 0.17, 0.028), shoe, 0, -0.37, 0.03, kn);
    mesh(rbox(0.088, 0.015, 0.175, 0.006), mat(0x8a3a18, { flat: false }), 0, -0.4, 0.03, kn);
    return { hp, kn };
  };
  const LL = leg(1);
  const RL = leg(-1);

  // ---------- Neck and head (a big cartoon head) ----------
  const neck = group(chest, 0, 0.5, 0);
  mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.1, 12), skin, 0, 0.02, 0, neck);
  const head = group(neck, 0, 0.06, 0);
  head.scale.setScalar(1.25);

  // The face: round full cheeks and a small soft chin, one smooth shape.
  const faceGeo = new THREE.SphereGeometry(0.16, 40, 30);
  {
    const p = faceGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.16;
      const below = Math.max(0, -y);
      const taper = THREE.MathUtils.smoothstep(below, 0.35, 1.0);
      const cheeks = 0.06 * Math.exp(-(((y + 0.3) / 0.28) ** 2));
      p.setX(i, p.getX(i) * (1 + cheeks - 0.22 * taper));
      p.setZ(i, p.getZ(i) * (1 + cheeks * 0.6 - 0.1 * taper));
      if (y > 0) p.setY(i, p.getY(i) * (1 - 0.06 * y));
    }
    faceGeo.computeVertexNormals();
  }
  mesh(faceGeo, skin, 0, 0.13, 0, head).scale.set(1, 0.98, 0.95);

  // Ears, with pink ball earrings.
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.036, 12, 10), skinShade, s * 0.152, 0.11, -0.005, head).scale.set(0.55, 1, 0.8);
    mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4), mat(0xd8b25a, { flat: false, metalness: 0.4 }), s * 0.158, 0.07, 0.0, head);
    mesh(new THREE.SphereGeometry(0.019, 14, 10), pink, s * 0.158, 0.047, 0.0, head);
  }

  // Big eyes: white, a brown iris, a dark pupil, two catch lights; a dark upper lid line and long lashes.
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const e = group(head, s * 0.062, 0.12, 0.129);
    mesh(new THREE.SphereGeometry(0.034, 18, 14), white, 0, 0, 0, e).scale.set(0.85, 1.0, 0.45);
    mesh(new THREE.SphereGeometry(0.024, 18, 14), iris, 0, -0.002, 0.008, e).scale.set(1, 1.05, 0.35);
    mesh(new THREE.SphereGeometry(0.012, 14, 10), pupil, 0, -0.002, 0.012, e).scale.set(1, 1.05, 0.3);
    mesh(new THREE.SphereGeometry(0.0065, 8, 6), shine, s * 0.008, 0.011, 0.016, e);
    mesh(new THREE.SphereGeometry(0.0035, 6, 5), shine, -s * 0.007, -0.009, 0.016, e);
    const lid = mesh(new THREE.TorusGeometry(0.031, 0.0045, 6, 20, Math.PI), lashMat, 0, 0, 0.006, e);
    lid.scale.set(0.95, 1.05, 1);
    // Lashes: four short strokes at the outer top of the eye, pointing out.
    for (let k = 0; k < 4; k++) {
      const a = THREE.MathUtils.degToRad(18 + k * 16);
      const lash = mesh(rbox(0.0045, 0.017, 0.004, 0.0015), lashMat, s * Math.cos(a) * 0.036, Math.sin(a) * 0.038, 0.004, e);
      lash.rotation.z = s * (a - Math.PI / 2);
    }
    eyes.push(e);
  }

  // Thick, dark, gently arched brows.
  const browY = 0.185;
  const brow = (s: number) => {
    const b = group(head, s * 0.064, browY, 0.142);
    const arc = mesh(new THREE.TorusGeometry(0.045, 0.0075, 6, 16, Math.PI * 0.5), lashMat, 0, -0.045, 0, b);
    arc.rotation.z = Math.PI / 2 - Math.PI * 0.25;
    arc.scale.set(1, 0.8, 1);
    b.rotation.z = s * -0.08;
    return b;
  };
  const browL = brow(1);
  const browR = brow(-1);

  // A small nose and soft pink cheeks.
  mesh(new THREE.SphereGeometry(0.012, 10, 8), skinShade, 0, 0.082, 0.152, head);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.024, 12, 8), blush, s * 0.09, 0.07, 0.13, head).scale.set(1.2, 0.7, 0.3);

  // The mouth: a smile, a small resting smile, and an open, happy mouth (with a tongue) for talking.
  const my = 0.038;
  const mz = 0.146;
  const mouthSmile = mesh(new THREE.TorusGeometry(0.03, 0.0065, 6, 16, Math.PI), lips, 0, my + 0.014, mz, head);
  mouthSmile.rotation.z = Math.PI;
  const mouthFlat = new THREE.Group();
  mouthFlat.position.set(0, my, mz);
  head.add(mouthFlat);
  const rest = mesh(new THREE.TorusGeometry(0.02, 0.0055, 6, 14, Math.PI * 0.8), lips, 0, 0.012, 0, mouthFlat);
  rest.rotation.z = Math.PI + Math.PI * 0.1;
  const mouthOpen = new THREE.Group();
  mouthOpen.position.set(0, my - 0.004, mz - 0.006);
  head.add(mouthOpen);
  mesh(new THREE.SphereGeometry(0.026, 16, 10), lips, 0, 0, 0, mouthOpen).scale.set(1, 1, 0.5);
  mesh(new THREE.SphereGeometry(0.014, 10, 8), tongue, 0, -0.012, 0.006, mouthOpen).scale.set(1.2, 0.6, 0.5);

  // ---------- Hair: a centre part, a small knot on top, two long high pigtails with red ties ----------
  const cap = mesh(new THREE.SphereGeometry(0.172, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.14, -0.008, head);
  cap.scale.set(1.04, 1.04, 1.03);
  cap.rotation.x = -0.62; // Tilted back: the hairline is high, and the forehead shows.
  // The back of the head, under the cap (far enough back that it does not cover the forehead).
  mesh(new THREE.SphereGeometry(0.165, 20, 14), hair, 0, 0.11, -0.065, head).scale.set(1.02, 0.92, 0.92);
  // The centre part: two smooth sweeps from the part down to the temples.
  for (const s of [-1, 1]) {
    const sweep = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.008, 0.302, 0.085),
      new THREE.Vector3(s * 0.07, 0.275, 0.13),
      new THREE.Vector3(s * 0.13, 0.215, 0.11),
      new THREE.Vector3(s * 0.16, 0.15, 0.05),
    ]);
    mesh(taperedTube(sweep, 0.03, 0.02, 24, 10), hair, 0, 0, 0, head);
  }
  mesh(new THREE.SphereGeometry(0.03, 14, 10), hair, 0, 0.318, -0.01, head).scale.set(1, 0.8, 1);
  for (const s of [-1, 1]) {
    const tail = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.12, 0.27, -0.04),
      new THREE.Vector3(s * 0.22, 0.36, -0.05),
      new THREE.Vector3(s * 0.32, 0.3, -0.06),
      new THREE.Vector3(s * 0.36, 0.1, -0.07),
      new THREE.Vector3(s * 0.33, -0.15, -0.07),
      new THREE.Vector3(s * 0.27, -0.4, -0.05),
    ]);
    mesh(taperedTube(tail, 0.05, 0.01), hair, 0, 0, 0, head);
    mesh(new THREE.SphereGeometry(0.028, 14, 10), red, s * 0.125, 0.275, -0.04, head);
  }

  const meshes: THREE.Mesh[] = [];
  // Faces get no shadows on them: at this size, self-shadows show as dark stripes.
  head.traverse((o) => (o.userData.noReceive = true));
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });

  return {
    root,
    body,
    hips,
    chest,
    neck,
    head,
    shoulderL: L.sh,
    shoulderR: R.sh,
    elbowL: L.el,
    elbowR: R.el,
    hipL: LL.hp,
    hipR: RL.hp,
    kneeL: LL.kn,
    kneeR: RL.kn,
    eyes,
    browL,
    browR,
    mouthSmile,
    mouthFlat,
    mouthOpen,
    meshes,
    stride: 1,
    browY,
  };
}
