/**
 * Bella Venn, built from simple shapes (like the other characters), with her own look:
 * black hair in a soft bob to the jaw with a side-swept fringe, a slim face with small almond eyes,
 * a white shirt with a pointed collar under a long, open black coat, light grey trousers, black shoes,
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

/**
 * Black hair: many fine strands in near-black shades, a soft lighter band where the light catches it, and
 * (with `tips`) ragged ends at the bottom of the texture, cut by the material's alpha test.
 */
function drawHair(tips = true): THREE.CanvasTexture {
  const [c, g] = canvas(512, 256);
  g.fillStyle = '#121014';
  g.fillRect(0, 0, 512, 256);
  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 512;
    const shade = 14 + Math.floor(rnd() * 26);
    g.strokeStyle = `rgb(${shade}, ${shade - 3}, ${shade + 3})`;
    g.lineWidth = 0.8 + rnd() * 1.4;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (rnd() - 0.5) * 8, 90, x + (rnd() - 0.5) * 8, 170, x + (rnd() - 0.5) * 10, 256);
    g.stroke();
  }
  // The shine band: a soft, lighter stripe across the strands.
  const band = g.createLinearGradient(0, 40, 0, 120);
  band.addColorStop(0, 'rgba(120, 110, 120, 0)');
  band.addColorStop(0.5, 'rgba(120, 110, 120, 0.22)');
  band.addColorStop(1, 'rgba(120, 110, 120, 0)');
  g.fillStyle = band;
  g.fillRect(0, 40, 512, 80);
  if (tips) {
    // Ragged ends: clear the bottom of the texture in thin, uneven strands.
    g.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < 512; x += 2) {
      const len = 6 + rnd() * 22;
      g.fillRect(x, 256 - len, 2, len);
    }
    g.globalCompositeOperation = 'source-over';
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 2;
  return t;
}

export function buildBellaLook(style: CharacterStyle): BellaRig {
  // A little warm light from inside the skin, so it does not shade to grey.
  const skin = mat(style.skin, { flat: false, roughness: 0.6, emissive: 0x3a1a10, emissiveIntensity: 0.12 });
  // Her clothes: a white shirt, a long black coat, light grey trousers, black shoes.
  const shirt = mat(0xf1efea, { flat: false, roughness: 0.75 });
  const coat = mat(style.suit, { flat: false, roughness: 0.8, side: THREE.DoubleSide });
  const coatEdge = mat(0x24242a, { flat: false, roughness: 0.75 });
  const button = mat(0xc9ccd2, { flat: false, roughness: 0.35, metalness: 0.5 });
  const trousers = mat(0xb6b9bf, { flat: false, roughness: 0.85 });
  const shoe = mat(0x141416, { flat: false, roughness: 0.45 });
  // Hair: a strand texture (fine lines, a soft shine band, ragged tips), matte like real hair.
  const hairTex = drawHair();
  const hair = new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.62, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide });
  // The cap and fringe: the same strands, without the ragged tips (they would leave holes on top).
  const hairTop = new THREE.MeshStandardMaterial({ map: drawHair(false), roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  const eyeMat = mat(0x2a1a12, { flat: false, roughness: 0.3 });
  const shine = mat(0xffffff, { flat: false, emissive: 0xffffff, emissiveIntensity: 0.6 });
  const lash = mat(0x0c0a0e, { flat: false, roughness: 0.6 });

  const root = new THREE.Group();
  root.scale.setScalar(style.height ?? 1);
  const body = group(root);
  const hips = group(body, 0, 0.84, 0);

  // ---------- Trousers at the hips, and the lower coat: open in front, to mid-thigh ----------
  mesh(rbox(0.26, 0.16, 0.18, 0.06), trousers, 0, 0, 0, hips);
  /** A coat panel around the body: a lathe that leaves an opening at the front (+z), `gap` radians each side. */
  const coatPanel = (pts: number[][], gap: number) =>
    new THREE.LatheGeometry(
      pts.map(([r, y]) => new THREE.Vector2(r, y)),
      44,
      gap,
      Math.PI * 2 - 2 * gap,
    );
  mesh(coatPanel([[0.21, -0.37], [0.207, -0.26], [0.196, -0.12], [0.178, 0.0], [0.158, 0.1]], 0.2), coat, 0, 0, 0, hips).scale.set(1.02, 1, 0.96);
  // Two big pockets on the lower front, and buttons down her right edge.
  for (const s of [-1, 1]) {
    const a = s * 0.78;
    const r = 0.205;
    const pk = mesh(rbox(0.078, 0.085, 0.004, 0.006), coatEdge, Math.sin(a) * r * 1.02, -0.22, Math.cos(a) * r * 0.96 + 0.004, hips);
    pk.rotation.y = a * 0.75;
    const lip = mesh(rbox(0.08, 0.006, 0.006, 0.002), coat, Math.sin(a) * r * 1.02, -0.178, Math.cos(a) * r * 0.96 + 0.006, hips);
    lip.rotation.y = a * 0.75;
  }
  for (const y of [-0.06, -0.18, -0.3]) {
    const a = -0.22;
    const r = 0.2;
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 12).rotateX(Math.PI / 2), button, Math.sin(a) * r, y, Math.cos(a) * r * 0.96 + 0.004, hips);
  }

  // ---------- The chest: a white shirt with a pointed collar, under the open black coat ----------
  const chest = group(hips, 0, 0.1, 0);
  mesh(capsule(0.13, 0.24), shirt, 0, 0.24, 0, chest).scale.set(1.05, 1, 0.74);
  for (const s of [-1, 1]) {
    // The collar points, folded down at the base of the neck.
    const c = mesh(rbox(0.042, 0.03, 0.004, 0.002), shirt, s * 0.026, 0.468, 0.072, chest);
    c.rotation.set(-0.5, s * 0.3, s * 0.65);
  }
  // A few small shirt buttons down the middle.
  for (const y of [0.4, 0.32, 0.24, 0.16]) mesh(new THREE.SphereGeometry(0.003, 8, 6), mat(0xe2ded6, { flat: false }), 0, y, 0.098, chest);
  // The upper coat: around the back and the sides, open at the front; a collar at the back of the neck.
  mesh(
    coatPanel([[0.15, -0.03], [0.152, 0.12], [0.157, 0.28], [0.15, 0.38], [0.12, 0.45], [0.07, 0.49]], 0.3),
    coat,
    0,
    0,
    0,
    chest,
  ).scale.set(1.1, 1, 0.8);
  const collar = mesh(new THREE.TorusGeometry(0.066, 0.016, 8, 24, Math.PI * 1.3), coat, 0, 0.478, -0.004, chest);
  collar.rotation.set(Math.PI / 2, 0, Math.PI * 0.85);
  collar.scale.set(1.1, 0.85, 1);
  // The lapels: two flat panels folded open over the chest.
  for (const s of [-1, 1]) {
    const lap = mesh(rbox(0.05, 0.17, 0.006, 0.008), coat, s * 0.06, 0.37, 0.105, chest);
    lap.rotation.set(-0.12, s * 0.35, s * -0.3);
    const edge = mesh(rbox(0.004, 0.17, 0.007, 0.002), coatEdge, s * 0.081, 0.37, 0.104, chest);
    edge.rotation.copy(lap.rotation);
  }
  // A breast pocket on her left, and buttons down her right edge.
  const bp = mesh(rbox(0.05, 0.05, 0.004, 0.004), coatEdge, 0.1, 0.27, 0.112, chest);
  bp.rotation.y = 0.5;
  for (const y of [0.3, 0.18, 0.06]) mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 12).rotateX(Math.PI / 2), button, -0.05, y, 0.118, chest);

  // ---------- The lanyard and the ID card ----------
  {
    const cardY = 0.25;
    const front = 0.1;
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

  // ---------- Arms: in the coat's long sleeves, with a cuff; hands ----------
  const arm = (side: 1 | -1) => {
    const sh = group(chest, side * 0.175, 0.41, 0);
    mesh(new THREE.SphereGeometry(0.056, 14, 10), coat, 0, 0, 0, sh);
    mesh(capsule(0.046, 0.18), coat, 0, -0.12, 0, sh);
    const el = group(sh, 0, -0.25, 0);
    mesh(capsule(0.042, 0.15), coat, 0, -0.09, 0, el);
    mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.025, 16), coatEdge, 0, -0.18, 0, el);
    mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.02, 12), skin, 0, -0.2, 0, el);
    buildHand(el, side, skin, 0.82);
    return { sh, el };
  };
  const L = arm(1);
  const R = arm(-1);

  // ---------- Legs: light grey trousers, black shoes ----------
  const leg = (side: 1 | -1) => {
    const hp = group(hips, side * 0.075, -0.05, 0);
    mesh(capsule(0.058, 0.26), trousers, 0, -0.19, 0, hp);
    const kn = group(hp, 0, -0.39, 0);
    mesh(capsule(0.05, 0.27), trousers, 0, -0.17, 0, kn);
    const foot = group(kn, 0, -0.37, 0.03);
    mesh(rbox(0.07, 0.05, 0.18, 0.02), shoe, 0, 0.01, 0.012, foot);
    return { hp, kn };
  };
  const LL = leg(1);
  const RL = leg(-1);

  // ---------- Neck and head ----------
  const neck = group(chest, 0, 0.5, 0);
  mesh(new THREE.CylinderGeometry(0.043, 0.05, 0.12, 14), skin, 0, 0.03, -0.005, neck);
  const head = group(neck, 0, 0.08, 0);

  // ---------- The face: one sculpted shape, with the features placed by the classic proportions ----------
  // Guides, measured from the reference chart. With the face length (hairline to chin) as L:
  //  - the face is 0.80 L wide at the eyes; each eye is 0.20 L wide; the gap between the eyes is one eye width,
  //    and from the outer eye corner to the edge of the face is half an eye width;
  //  - above the chin: the eye line at 0.60 L, the brow line at 0.72 L, the nose base at 0.32 L (thirds), and
  //    the mouth line at 0.22 L (a third of the way down from the nose base);
  //  - the nose is as wide as the gap between the eyes; the mouth is about 1.23 eye widths wide;
  //  - the jaw is about 0.66 L wide at the mouth, narrowing to a small chin.
  const FACE_L = 0.24;
  const FACE_D = 0.84; // depth (front to back)
  const halfWidth = 0.43 * FACE_L; // at the eyes (a little more than 0.40: the hair covers the edges)
  const FACE_W = halfWidth / (0.16 * 1.025); // the head's width scale
  const gauss = (d: number, w: number) => Math.exp(-(d * d) / (w * w));

  // Pass 1: the outline. Below the cheekbones, one smooth oval curve, as in the chart. The sides curve in
  // gently (no jaw corner) and round off into a soft, round chin.
  const faceGeo = new THREE.SphereGeometry(0.16, 80, 64);
  const p = faceGeo.attributes.position as THREE.BufferAttribute;
  const CHEEK = -0.15;
  const cheekW = Math.sqrt(1 - CHEEK * CHEEK);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / 0.16;
    let y = p.getY(i) / 0.16;
    let z = p.getZ(i) / 0.16;
    // A face is flat in front, not round like a ball: bring the front of the lower face forward, so that the
    // mouth and the chin stand only a little behind the forehead in profile.
    if (z > 0 && y < 0) {
      const nat = Math.sqrt(Math.max(1 - y * y, 1e-4));
      const facing = THREE.MathUtils.smoothstep(z / nat, -0.1, 0.75);
      z *= THREE.MathUtils.lerp(1, Math.min(THREE.MathUtils.lerp(1, 1 / nat, 0.5), 1.45), facing);
    }
    if (y < CHEEK) {
      const natural = Math.sqrt(Math.max(1 - y * y, 1e-4));
      const t = THREE.MathUtils.clamp((CHEEK - y) / (CHEEK + 1), 0, 1);
      const w = cheekW * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.5))) * (1 - 0.15 * t);
      const f = Math.min(w / natural, 1.6);
      x *= f;
      z *= THREE.MathUtils.lerp(1, f, 0.12);
    }
    if (y < -0.5) y = -0.5 + (y + 0.5) * 0.9;
    // The jaw line rises from the chin toward the ears: lift the underside at the back of the jaw.
    if (y < -0.35) {
      const back = THREE.MathUtils.clamp((0.6 - z) / 0.9, 0, 1);
      y = -0.35 + (y + 0.35) * (1 - 0.5 * back * back);
    }
    x *= 1 + 0.025 * gauss(y + 0.1, 0.18);
    if (y > 0) y *= 1 - 0.08 * y;
    p.setXYZ(i, x, y, z);
  }

  // The visible chin: the lowest point of the outline in the middle of the face that is in front of the neck.
  const NECK_FRONT = 0.045 / (0.16 * FACE_D);
  let chinN = 0;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i)) < 0.06 && p.getZ(i) > NECK_FRONT) chinN = Math.min(chinN, p.getY(i));
  }
  const CHIN_Y = 0.13 + 0.16 * chinN;

  // The guides from that chin.
  const eyeY = CHIN_Y + 0.6 * FACE_L;
  const browY = CHIN_Y + 0.72 * FACE_L;
  const noseY = CHIN_Y + 0.32 * FACE_L;
  const mouthY = CHIN_Y + 0.22 * FACE_L;
  const toN = (y: number) => (y - 0.13) / 0.16; // head space to the unit sphere's height
  const EYE_N = toN(eyeY);
  const NOSE_N = toN(noseY);
  const MOUTH_N = toN(mouthY);
  const EYE_W = 0.2 * FACE_L;
  // Eye centres. One eye width from the middle on a flat chart; on the curved face they must sit a little
  // closer, so that the gap between the eyes looks one eye width wide.
  const EYE_X = EYE_W * 0.84;
  const EYE_XN = EYE_X / (0.16 * FACE_W);

  // Pass 2: the features on the front of the face.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    let z = p.getZ(i);
    if (z > 0.2) {
      const front = THREE.MathUtils.smoothstep(z, 0.2, 0.7);
      const ax = Math.abs(x);
      // Soft eye sockets; light cheekbones; a slight hollow toward the jaw.
      z -= 0.035 * front * gauss(ax - EYE_XN, 0.12) * gauss(y - EYE_N, 0.09);
      z += 0.012 * front * gauss(ax - 0.5, 0.15) * gauss(y + 0.2, 0.13);
      z -= 0.012 * front * gauss(ax - 0.52, 0.15) * gauss(y + 0.5, 0.12);
      // The nose: a low, narrow bridge from between the eyes to a small tip just above the nose base.
      const top = EYE_N + 0.06;
      const tip = NOSE_N + 0.045;
      const t = THREE.MathUtils.clamp((top - y) / (top - tip), 0, 1);
      const rise = y > tip ? 0.006 + 0.15 * Math.pow(t, 2.1) : 0.156 * Math.max(0, 1 - (tip - y) / 0.07);
      z += front * rise * gauss(x, 0.045 + 0.07 * t);
      // Lips and chin: a little forward.
      z += 0.028 * front * gauss(x, 0.22) * gauss(y - MOUTH_N, 0.07);
      z += 0.015 * front * gauss(x, 0.3) * gauss(y - (chinN + 0.15), 0.12);
    }
    p.setXYZ(i, x * 0.16, y * 0.16, z * 0.16);
  }
  faceGeo.computeVertexNormals();
  const face = mesh(faceGeo, skin, 0, 0.13, 0, head);
  face.scale.set(FACE_W, 1.0, FACE_D);
  // No ears: her hair covers them (an ear would poke through the hair).
  // The front of the face at (x, y) in head space: a ray from in front, against the face alone.
  const probe = new THREE.Mesh(faceGeo);
  probe.position.copy(face.position);
  probe.scale.copy(face.scale);
  probe.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const zAt = (x: number, y: number) => {
    ray.set(v(x, y, 1), v(0, 0, -1));
    return ray.intersectObject(probe, false)[0]?.point.z ?? 0.14;
  };

  // The eyes: almond shaped (about 0.43 as tall as wide), level. A brown iris with a dark rim, a pupil, a catch
  // light; an upper lid over the top of the iris, a lash line that thickens to a small lift at the outer
  // corner, a soft crease, a light lower lid, and a little pink at the inner corner. The rig scales the eye
  // group for blinks.
  const sclera = mat(0xf2ece4, { flat: false, roughness: 0.35 });
  const iris = mat(0x3d2416, { flat: false, roughness: 0.3 });
  const rim = mat(0x160c08, { flat: false, roughness: 0.4 });
  const crease = mat(0xc49a84, { flat: false, roughness: 0.8 });
  const lowerLid = mat(0xd9b19c, { flat: false, roughness: 0.8 });
  const caruncle = mat(0xd8908a, { flat: false, roughness: 0.6 });
  // The white's radius, before its almond stretch. Bigger than the plain eye width: the edges of the eye sink
  // into the curve of the face, so the visible eye is smaller than the shape.
  const ER = (EYE_W / 2 / 1.3) * 1.32;
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const ex = s * EYE_X;
    const e = group(head, ex, eyeY, zAt(ex, eyeY) - 0.003);
    mesh(new THREE.SphereGeometry(ER, 24, 14), sclera, 0, 0, 0, e).scale.set(1.3, 0.5, 0.45);
    const ir = ER * 1.3 * 0.44; // the iris: about 44% of the eye's width, as in the chart
    mesh(new THREE.SphereGeometry(ir, 20, 14), iris, 0, 0.0008, ER * 0.32, e).scale.set(1, 1, 0.35);
    mesh(new THREE.TorusGeometry(ir * 0.98, 0.0011, 6, 28), rim, 0, 0.0008, ER * 0.32 + ir * 0.33, e);
    mesh(new THREE.SphereGeometry(ir * 0.42, 14, 10), eyeMat, 0, 0.0008, ER * 0.32 + ir * 0.3, e).scale.set(1, 1, 0.3);
    mesh(new THREE.SphereGeometry(0.0021, 6, 5), shine, s * 0.0036, 0.0036, ER * 0.32 + ir * 0.38, e);
    const lid = mesh(new THREE.SphereGeometry(ER * 1.05, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.34), skin, 0, 0.0018, 0.0004, e);
    lid.scale.set(1.3, 0.54, 0.48);
    mesh(new THREE.TorusGeometry(ER * 1.32, 0.0019, 5, 24, Math.PI), lash, 0, 0.0016, ER * 0.2, e).scale.set(1, 0.39, 1);
    const lift = mesh(rbox(0.008, 0.0021, 0.004, 0.001), lash, s * (EYE_W / 2 + 0.0015), 0.0028, ER * 0.18, e);
    lift.rotation.z = s * 0.32;
    const fold = mesh(new THREE.TorusGeometry(ER * 1.42, 0.0007, 4, 24, Math.PI * 0.8), crease, 0, 0.0062, ER * 0.1, e);
    fold.rotation.z = Math.PI * 0.1;
    fold.scale.set(1, 0.42, 1);
    const low = mesh(new THREE.TorusGeometry(ER * 1.28, 0.0007, 4, 22, Math.PI * 0.8), lowerLid, 0, -0.0004, ER * 0.2, e);
    low.rotation.z = Math.PI + Math.PI * 0.1;
    low.scale.set(1, 0.4, 1);
    mesh(new THREE.SphereGeometry(0.0021, 8, 6), caruncle, -s * (EYE_W / 2 - 0.002), -0.0006, ER * 0.25, e);
    eyes.push(e);
  }

  // The brows: from above the inner eye corner, peaking above the outer iris (two-thirds along), ending on
  // the line from the nose wing past the outer eye corner. Thicker inside, thin at the tail.
  const browMat = mat(0x1d1514, { flat: false, roughness: 0.8 });
  const BROW_X = EYE_X;
  const brow = (s: number) => {
    const bx = s * BROW_X;
    const b = group(head, bx, browY, zAt(bx, browY) + 0.0006);
    const inner = EYE_X - EYE_W / 2; // above the inner eye corner
    const tail = EYE_X + EYE_W * 0.95;
    // Many small, close pieces that follow the skin: one smooth stroke, not a row of dots.
    for (let i = 0; i < 40; i++) {
      const t = i / 39;
      const x = s * (THREE.MathUtils.lerp(inner, tail, t) - BROW_X);
      const arch = t < 0.65 ? Math.sin((t / 0.65) * Math.PI * 0.5) : Math.cos(((t - 0.65) / 0.35) * Math.PI * 0.5);
      const y = 0.0075 * arch - 0.003 * Math.max(0, t - 0.65) / 0.35;
      const r = t < 0.65 ? THREE.MathUtils.lerp(0.0031, 0.0026, t / 0.65) : THREE.MathUtils.lerp(0.0026, 0.0011, (t - 0.65) / 0.35);
      mesh(new THREE.SphereGeometry(r, 8, 6), browMat, x, y, zAt(bx + x, browY + y) - b.position.z + 0.0008, b).scale.set(1.7, 1, 0.55);
    }
    b.rotation.z = s * -0.08;
    return b;
  };
  const browL = brow(1);
  const browR = brow(-1);

  // The nose base: soft wings (as wide as the gap between the eyes) and small nostrils.
  const noseHalf = EYE_X - EYE_W / 2;
  for (const s of [-1, 1]) {
    const nx = s * noseHalf * 0.38;
    mesh(new THREE.SphereGeometry(0.0028, 8, 6), mat(0x7a4436, { flat: false }), nx, noseY + 0.0015, zAt(nx, noseY + 0.0015) - 0.0012, head).scale.set(1.4, 0.6, 1);
  }

  // The mouth, on the mouth line, about as wide as the pupils are apart. Each lip is one sculpted shape that
  // lies on the skin. The upper lip: a cupid's bow (2 soft peaks with a dip between them), a small bump in the
  // middle, thin at the corners. The lower lip: fuller and rounder. A fine dark line where they meet.
  // Smiling: the corners go up. Talking: open.
  const MOUTH_W = EYE_W * 1.32;
  const mz = zAt(0, mouthY);
  const upperCol = mat(0xa95c62, { flat: false, roughness: 0.4 });
  const lowerCol = mat(0xbe7076, { flat: false, roughness: 0.35 });
  const lineCol = mat(0x5e2a2e, { flat: false });
  // The skin under the mouth (relative to the middle of the mouth line), so that the lips lie on the face.
  const skinCache = new Map<string, number>();
  const skinAt = (x: number, y: number) => {
    const key = `${Math.round(x * 2000)},${Math.round(y * 2000)}`;
    if (!skinCache.has(key)) skinCache.set(key, zAt(Math.round(x * 2000) / 2000, mouthY + Math.round(y * 2000) / 2000) - mz);
    return skinCache.get(key)!;
  };
  const gauss1 = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
  const lipSet = (into: THREE.Group, smile: number) => {
    const half = (MOUTH_W / 2) * (1 + 0.06 * smile);
    // The line between the lips: corners up for a smile; the middle a little down, under the bump.
    const lineY = (u: number) => smile * 0.0035 * u * u - 0.0006 * gauss1(u, 0.25);
    const NU = 48;
    const NV = 10;
    const lip = (upper: boolean) => {
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= NU; i++) {
        const u = -1 + (2 * i) / NU;
        const au = Math.abs(u);
        const taper = Math.pow(Math.max(0, 1 - au * au), 0.75);
        // Height from the line to the lip's edge, and how far the lip stands out from the skin.
        const h = upper
          ? 0.0056 * taper * (1 - 0.24 * gauss1(u, 0.1)) * (1 + 0.2 * gauss1(au - 0.3, 0.16))
          : 0.0076 * Math.pow(Math.max(0, 1 - Math.pow(au, 2.2)), 0.65);
        const d = upper ? 0.0032 * Math.pow(taper, 0.8) * (1 + 0.15 * gauss1(u, 0.12)) : 0.005 * Math.pow(Math.max(0, 1 - au * au), 0.6);
        for (let j = 0; j <= NV; j++) {
          const v = j / NV; // 0 at the line, 1 at the edge
          const x = u * half;
          const y = lineY(u) + (upper ? 1 : -1) * h * v;
          // Fullest a little away from the line; meets the skin at the edge.
          const z = d * Math.pow(Math.sin(Math.PI * (0.22 + 0.78 * v)), 0.7) - 0.0005;
          pos.push(x, y, skinAt(x, y) + z);
        }
      }
      for (let i = 0; i < NU; i++) {
        for (let j = 0; j < NV; j++) {
          const a = i * (NV + 1) + j;
          const b = a + NV + 1;
          if (upper) idx.push(a, b, a + 1, b, b + 1, a + 1);
          else idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return mesh(g, upper ? upperCol : lowerCol, 0, 0, 0, into);
    };
    lip(true);
    lip(false);
    // The line where the lips meet: deepest in the middle, and a small dimple at each corner.
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = -1.02 + (2.04 * i) / 24;
      const x = u * half;
      const y = lineY(u);
      const d = 0.0032 * Math.pow(Math.max(0, 1 - u * u), 0.6) * Math.pow(Math.sin(Math.PI * 0.22), 0.7);
      pts.push(new THREE.Vector3(x, y, skinAt(x, y) + d - 0.0003));
    }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.00042, 5, false), lineCol, 0, 0, 0, into);
  };
  const mouthFlat = new THREE.Group();
  mouthFlat.position.set(0, mouthY, mz);
  head.add(mouthFlat);
  lipSet(mouthFlat, 0);
  const mouthSmile = new THREE.Group();
  mouthSmile.position.set(0, mouthY, mz);
  head.add(mouthSmile);
  lipSet(mouthSmile, 1);
  const mouthOpen = new THREE.Group();
  mouthOpen.position.set(0, mouthY - 0.002, mz - 0.0035);
  head.add(mouthOpen);
  mesh(new THREE.SphereGeometry(0.012, 14, 10), mat(0x4a1a1e, { flat: false }), 0, 0, 0, mouthOpen).scale.set(1.6, 0.9, 0.5);
  mesh(rbox(0.02, 0.003, 0.003, 0.001), mat(0xf2ece4, { flat: false }), 0, 0.008, 0.003, mouthOpen);

  // ---------- Hair: a black bob past the jaw, and a side-swept fringe ----------
  const cap = mesh(new THREE.SphereGeometry(0.172, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), hairTop, 0, 0.14, -0.012, head);
  cap.scale.set(FACE_W + 0.07, 1.06, FACE_D + 0.09);
  cap.rotation.x = -0.4;
  // The bob: around the back and the sides, open at the face; it falls past the jaw toward the shoulders,
  // fuller at the ends, where it falls on the shoulders.
  const bobGeo = new THREE.LatheGeometry(
    [
      [0.212, -0.15],
      [0.206, -0.11],
      [0.18, -0.04],
      [0.162, 0.02],
      [0.168, 0.1],
      [0.168, 0.16],
      [0.152, 0.21],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    56,
    Math.PI / 2 - 0.2,
    Math.PI + 0.4,
  );
  {
    // Soft waves at the ends.
    const p = bobGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > -0.05) continue;
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const k = 1 + 0.04 * Math.sin(a * 9);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    bobGeo.computeVertexNormals();
  }
  mesh(bobGeo, hair, 0, 0.02, -0.012, head).scale.set(FACE_W + 0.04, 1, FACE_D + 0.05);
  // The fringe: a smooth shell over the front of the head, tilted so it sweeps from a part on her left
  // down across the forehead to her right temple.
  const fringe = mesh(new THREE.SphereGeometry(0.175, 40, 16, 0, Math.PI, 0, Math.PI * 0.4), hairTop, 0, 0.13, 0.002, head);
  fringe.scale.set(FACE_W + 0.06, 1.06, FACE_D + 0.07);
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
    // A long coat: a little shorter steps, so the legs stay inside it.
    stride: 0.7,
    browY,
    lips: true,
  };
}
