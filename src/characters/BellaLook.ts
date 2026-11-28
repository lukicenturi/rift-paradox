/**
 * Bella Venn, built from simple shapes (like the other characters), with her own look:
 * black hair in a soft bob to the jaw with a side-swept fringe, a slim face with small almond eyes,
 * a sleeveless black dress with a round neck and a full skirt to mid-calf, black strappy sandals,
 * and a maroon lanyard with her ID card.
 * It returns the same rig as the other characters, so the same animator moves her (walk, gestures, face).
 */
import * as THREE from 'three';
import { mat } from '../world/Materials';
import { rbox, mesh, group } from '../world/Geo';
import { buildHand, type BellaRig, type CharacterStyle } from './BellaModel';

const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 14);
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Small helpers ----------

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The ID card: a navy header, her photo, her name and role, a teal stripe and a barcode. */
function drawCard(): THREE.CanvasTexture {
  const [c, g] = canvas(240, 340);
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, 240, 340);
  g.fillStyle = '#1d2640';
  g.fillRect(0, 0, 240, 64);
  g.fillStyle = '#e3c565';
  g.font = '700 22px "Chakra Petch", sans-serif';
  g.textAlign = 'center';
  g.fillText('HALDEN RELAY', 120, 30);
  g.font = '600 13px "Chakra Petch", sans-serif';
  g.fillStyle = '#c9c2b0';
  g.fillText('STATION CREW · 2614', 120, 50);
  // The photo: black bob, a light face, a black collar.
  g.fillStyle = '#cfdae4';
  g.fillRect(70, 80, 100, 110);
  g.fillStyle = '#141216';
  g.beginPath();
  g.ellipse(120, 138, 38, 44, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f0cfb4';
  g.beginPath();
  g.ellipse(120, 142, 23, 29, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#141216';
  g.beginPath();
  g.ellipse(112, 118, 30, 12, -0.3, Math.PI, Math.PI * 2);
  g.fill();
  g.fillRect(84, 178, 72, 12);
  g.fillStyle = '#1d2640';
  g.font = '700 24px "Chakra Petch", sans-serif';
  g.fillText('BELLA VENN', 120, 222);
  g.font = '600 15px "Chakra Petch", sans-serif';
  g.fillStyle = '#4a5a6a';
  g.fillText('ENGINEER · SHIELD', 120, 244);
  g.fillStyle = '#2a9a90';
  g.fillRect(0, 258, 240, 10);
  g.fillStyle = '#1a1a1e';
  let x = 40;
  let s = 3;
  while (x < 200) {
    s = (s * 7 + 3) % 11;
    const w = 1 + (s % 3);
    g.fillRect(x, 282, w, 38);
    x += w + 1 + (s % 2) * 2;
  }
  return texture(c);
}

/** The woven lanyard: maroon red with "HALDEN RELAY" in white, repeated along it, and thin gold edges. */
function drawStrap(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 32);
  g.fillStyle = '#6e1e2a';
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#e3c565';
  g.fillRect(0, 0, 256, 3);
  g.fillRect(0, 29, 256, 3);
  g.fillStyle = '#f4f1ea';
  g.font = '700 16px "Chakra Petch", sans-serif';
  g.fillText('HALDEN RELAY  ◆', 10, 22);
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A flat ribbon along a curve (for the lanyard). `out` is the side it faces. */
function ribbon(curve: THREE.Curve<THREE.Vector3>, width: number, out: THREE.Vector3, segs = 24): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const len = curve.getLength();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const side = curve.getTangentAt(t).cross(out).normalize().multiplyScalar(width / 2);
    pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
    const u = (t * len) / 0.11;
    uv.push(u, 0, u, 1);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildBellaLook(style: CharacterStyle): BellaRig {
  const skin = mat(style.skin, { flat: false, roughness: 0.7 });
  const skinShade = mat(new THREE.Color(style.skin).multiplyScalar(0.9).getHex(), { flat: false, roughness: 0.7 });
  const dress = mat(style.suit, { flat: false, roughness: 0.85 });
  const dressSoft = mat(style.suit, { flat: false, roughness: 0.85, side: THREE.DoubleSide });
  const hair = mat(style.hairColor, { flat: false, roughness: 0.4, metalness: 0.08, side: THREE.DoubleSide });
  const sandal = mat(0x141416, { flat: false, roughness: 0.5 });
  const eyeMat = mat(0x2a1a12, { flat: false, roughness: 0.3 });
  const shine = mat(0xffffff, { flat: false, emissive: 0xffffff, emissiveIntensity: 0.6 });
  const lash = mat(0x0c0a0e, { flat: false, roughness: 0.6 });
  const lips = mat(0xc46a72, { flat: false, roughness: 0.45 });
  const blush = new THREE.MeshStandardMaterial({ color: 0xeea092, roughness: 0.9, transparent: true, opacity: 0.35 });

  const root = new THREE.Group();
  root.scale.setScalar(style.height ?? 1);
  const body = group(root);
  const hips = group(body, 0, 0.84, 0);

  // ---------- The skirt: full, from the waist to the middle of the calf (her steps show), with soft folds ----------
  mesh(rbox(0.26, 0.16, 0.18, 0.06), dress, 0, 0, 0, hips);
  const skirtGeo = new THREE.LatheGeometry(
    [
      [0.28, -0.56],
      [0.27, -0.48],
      [0.24, -0.32],
      [0.19, -0.1],
      [0.16, 0.02],
      [0.142, 0.1],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  );
  {
    const p = skirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const depth = THREE.MathUtils.clamp(-y / 0.56, 0, 1);
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.045 * depth * Math.sin(a * 11);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    skirtGeo.computeVertexNormals();
  }
  mesh(skirtGeo, dressSoft, 0, 0, 0, hips).scale.set(1, 1, 0.86);

  // ---------- The bodice: fitted, sleeveless, a round neck ----------
  const chest = group(hips, 0, 0.1, 0);
  mesh(capsule(0.135, 0.24), dress, 0, 0.24, 0, chest).scale.set(1.08, 1, 0.76);
  // A thin seam at the waist.
  mesh(new THREE.CylinderGeometry(0.142, 0.144, 0.02, 28), mat(0x202024, { flat: false }), 0, 0.03, 0, chest).scale.set(1.05, 1, 0.78);
  // The round neckline: a little skin above the dress, at the base of the neck.
  mesh(new THREE.SphereGeometry(0.07, 16, 10), skin, 0, 0.47, 0.03, chest).scale.set(1.15, 0.55, 0.7);

  // ---------- The lanyard and the ID card ----------
  {
    const cardY = 0.25;
    const front = 0.112;
    const card = mesh(new THREE.PlaneGeometry(0.054, 0.076), new THREE.MeshStandardMaterial({ map: drawCard(), roughness: 0.55, color: 0xdedad2 }), 0, cardY, front + 0.012, chest);
    card.rotation.x = -0.1;
    const sleeve = mesh(
      rbox(0.06, 0.084, 0.004, 0.003),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }),
      0,
      cardY,
      front + 0.0105,
      chest,
    );
    sleeve.rotation.x = -0.1;
    mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 20).rotateX(Math.PI / 2), mat(0xc8402c, { flat: false, roughness: 0.5 }), 0, cardY + 0.062, front + 0.014, chest);
    mesh(new THREE.CylinderGeometry(0.0008, 0.0008, 0.02, 4), mat(0x2a2a2e, { flat: false }), 0, cardY + 0.045, front + 0.013, chest);
    const strapMat = new THREE.MeshStandardMaterial({ map: drawStrap(), roughness: 0.9, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        v(s * 0.055, 0.5, -0.03),
        v(s * 0.07, 0.45, 0.06),
        v(s * 0.045, cardY + 0.13, front + 0.008),
        v(s * 0.008, cardY + 0.07, front + 0.014),
      ]);
      mesh(ribbon(curve, 0.014, v(0, 0, 1)), strapMat, 0, 0, 0, chest);
    }
  }

  // ---------- Arms: bare, slim, with hands ----------
  const arm = (side: 1 | -1) => {
    const sh = group(chest, side * 0.17, 0.41, 0);
    // A sleeveless dress: a slim, bare shoulder, then the arm.
    mesh(new THREE.SphereGeometry(0.042, 14, 10), skin, 0, -0.005, 0, sh);
    mesh(capsule(0.037, 0.18), skin, 0, -0.12, 0, sh);
    const el = group(sh, 0, -0.25, 0);
    mesh(capsule(0.033, 0.17), skin, 0, -0.1, 0, el);
    buildHand(el, side, skin, 0.82);
    return { sh, el };
  };
  const L = arm(1);
  const R = arm(-1);

  // ---------- Legs: slim, bare, black strappy sandals ----------
  const leg = (side: 1 | -1) => {
    const hp = group(hips, side * 0.07, -0.05, 0);
    mesh(capsule(0.052, 0.26), skin, 0, -0.19, 0, hp);
    const kn = group(hp, 0, -0.39, 0);
    mesh(capsule(0.042, 0.26), skin, 0, -0.17, 0, kn);
    const foot = group(kn, 0, -0.37, 0.03);
    mesh(rbox(0.06, 0.035, 0.16, 0.014), skin, 0, 0.012, 0.01, foot);
    mesh(rbox(0.066, 0.012, 0.17, 0.005), sandal, 0, -0.01, 0.01, foot);
    for (const z of [0.05, -0.01]) mesh(rbox(0.068, 0.008, 0.016, 0.003), sandal, 0, 0.03, z, foot);
    mesh(new THREE.TorusGeometry(0.03, 0.004, 4, 16).rotateX(Math.PI / 2), sandal, 0, 0.055, -0.04, foot);
    return { hp, kn };
  };
  const LL = leg(1);
  const RL = leg(-1);

  // ---------- Neck and head ----------
  const neck = group(chest, 0, 0.5, 0);
  mesh(new THREE.CylinderGeometry(0.037, 0.045, 0.12, 12), skin, 0, 0.03, 0, neck);
  const head = group(neck, 0, 0.08, 0);

  // A slim oval face, one smooth shape: soft cheeks, a gentle jaw, a small chin.
  const faceGeo = new THREE.SphereGeometry(0.16, 36, 28);
  {
    const p = faceGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.16;
      const below = Math.max(0, -y);
      const taper = THREE.MathUtils.smoothstep(below, 0.25, 1.0);
      const cheeks = 0.04 * Math.exp(-(((y + 0.12) / 0.25) ** 2));
      p.setX(i, p.getX(i) * (1 + cheeks - 0.28 * taper));
      p.setZ(i, p.getZ(i) * (1 + cheeks * 0.5 - 0.12 * taper));
      if (y > 0) p.setY(i, p.getY(i) * (1 - 0.08 * y));
    }
    faceGeo.computeVertexNormals();
  }
  mesh(faceGeo, skin, 0, 0.13, 0, head).scale.set(0.9, 1.05, 0.94);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 10, 8), skinShade, s * 0.143, 0.115, -0.005, head).scale.set(0.55, 1, 0.8);

  // Small almond eyes, level, with a soft upper lid line and a catch light.
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const e = group(head, s * 0.052, 0.142, 0.14);
    mesh(new THREE.SphereGeometry(0.019, 16, 10), eyeMat, 0, 0, 0, e).scale.set(1.35, 0.62, 0.5);
    mesh(new THREE.SphereGeometry(0.0042, 6, 5), shine, 0.006, 0.003, 0.01, e);
    mesh(new THREE.TorusGeometry(0.026, 0.0028, 4, 18, Math.PI), lash, 0, -0.001, 0.006, e).scale.set(1, 0.48, 1);
    eyes.push(e);
  }
  // Soft, nearly straight brows.
  const browY = 0.19;
  const brow = (s: number) => {
    const b = group(head, s * 0.055, browY, 0.143);
    const arc = mesh(new THREE.TorusGeometry(0.075, 0.0042, 4, 14, Math.PI * 0.2), lash, 0, -0.075, 0, b);
    arc.rotation.z = Math.PI / 2 - Math.PI * 0.1;
    b.rotation.z = s * -0.08;
    return b;
  };
  const browL = brow(1);
  const browR = brow(-1);
  // A small nose and a little colour on the cheeks.
  mesh(new THREE.SphereGeometry(0.011, 10, 8), skinShade, 0, 0.1, 0.151, head).scale.set(1.1, 1.1, 1);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.016, 10, 8), blush, s * 0.075, 0.098, 0.128, head).scale.set(1.2, 0.5, 0.3);
  // The mouth: a soft smile, a resting mouth (two lips), and an open mouth for talking.
  const my = 0.052;
  const mz = 0.147;
  const mouthSmile = mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14, Math.PI), lips, 0, my + 0.01, mz - 0.003, head);
  mouthSmile.rotation.z = Math.PI;
  const mouthFlat = new THREE.Group();
  mouthFlat.position.set(0, my, mz);
  head.add(mouthFlat);
  const upper = mesh(new THREE.TorusGeometry(0.028, 0.0058, 6, 16, Math.PI * 0.55), lips, 0, 0.024, -0.004, mouthFlat);
  upper.rotation.z = Math.PI + Math.PI * 0.225;
  mesh(new THREE.SphereGeometry(0.012, 12, 8), lips, 0, -0.006, -0.004, mouthFlat).scale.set(1.25, 0.5, 0.5);
  const mouthOpen = mesh(new THREE.SphereGeometry(0.018, 12, 8), mat(0x5a1e24, { flat: false }), 0, my - 0.003, mz - 0.006, head);

  // ---------- Hair: a black bob to the jaw, and a side-swept fringe ----------
  const cap = mesh(new THREE.SphereGeometry(0.172, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 0.14, -0.012, head);
  cap.scale.set(0.98, 1.06, 1.02);
  cap.rotation.x = -0.4;
  // The bob: around the back and the sides, open at the face, a little fuller at the ends.
  const bobGeo = new THREE.LatheGeometry(
    [
      [0.166, -0.07],
      [0.17, -0.04],
      [0.162, 0.02],
      [0.168, 0.1],
      [0.172, 0.18],
      [0.15, 0.27],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
    Math.PI / 2 - 0.42,
    Math.PI + 0.84,
  );
  {
    // Soft waves at the ends.
    const p = bobGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0.03) continue;
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const k = 1 + 0.05 * Math.sin(a * 7);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
      p.setY(i, y + 0.012 * Math.cos(a * 7));
    }
    bobGeo.computeVertexNormals();
  }
  mesh(bobGeo, hair, 0, 0.02, -0.012, head).scale.set(0.92, 1, 0.98);
  // The fringe: a smooth shell over the front of the head, tilted so it sweeps from a part on her left
  // down across the forehead to her right temple.
  const fringe = mesh(new THREE.SphereGeometry(0.175, 32, 14, 0, Math.PI, 0, Math.PI * 0.4), hair, 0, 0.13, 0.002, head);
  fringe.scale.set(0.95, 1.06, 1.0);
  fringe.rotation.z = 0.38;

  const meshes: THREE.Mesh[] = [];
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
    // A full skirt to mid-calf: nearly normal steps.
    stride: 0.85,
    browY,
  };
}
