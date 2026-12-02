/**
 * Bella Venn, built from simple shapes (like the other characters), with her own look:
 * black hair twisted up into a white claw clip, with the ends falling down her back, a side-swept fringe, a soft face with almond eyes,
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
  // A slim but not thin neck, not too long: the head sits a little low on it.
  mesh(new THREE.CylinderGeometry(0.049, 0.056, 0.12, 18), skin, 0, 0.03, -0.006, neck);
  const head = group(neck, 0, 0.066, 0);

  // ---------- The face: one sculpted shape, with the features placed by the classic proportions ----------
  // Guides, measured from the reference chart. With the face length (hairline to chin) as L:
  //  - the face is 0.80 L wide at the eyes; each eye is 0.20 L wide; the gap between the eyes is one eye width,
  //    and from the outer eye corner to the edge of the face is half an eye width;
  //  - above the chin: the eye line at 0.60 L, the brow line at 0.72 L, the nose base at 0.32 L (thirds), and
  //    the mouth line at 0.22 L (a third of the way down from the nose base);
  //  - the nose is as wide as the gap between the eyes; the mouth is about 1.23 eye widths wide;
  //  - the jaw is about 0.66 L wide at the mouth, narrowing to a small chin.
  // Her face is a little shorter than the chart and soft: full cheeks, a soft jaw and a small, round chin.
  // The width and the eyes keep their size; the lower face is shorter.
  const FACE_L = 0.22;
  const FACE_D = 0.84; // depth (front to back)
  const halfWidth = 0.1032; // at the eyes (a little more than 0.40 of the chart: the hair covers the edges)
  const FACE_W = halfWidth / (0.16 * 1.025); // the head's width scale
  const gauss = (d: number, w: number) => Math.exp(-(d * d) / (w * w));

  // Pass 1: the outline. Below the cheekbones, one smooth oval curve, as in the chart. The sides curve in
  // gently (no jaw corner) and round off into a soft, round chin.
  const faceGeo = new THREE.SphereGeometry(0.16, 128, 96);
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
      // Less at the very bottom, so that the chin rounds under softly (no overhang with a dark band below it).
      const facing = THREE.MathUtils.smoothstep(z / nat, -0.1, 0.75) * (1 - 0.7 * THREE.MathUtils.smoothstep(-y, 0.62, 0.95));
      z *= THREE.MathUtils.lerp(1, Math.min(THREE.MathUtils.lerp(1, 1 / nat, 0.5), 1.32), facing);
    }
    if (y < CHEEK) {
      const natural = Math.sqrt(Math.max(1 - y * y, 1e-4));
      const t = THREE.MathUtils.clamp((CHEEK - y) / (CHEEK + 1), 0, 1);
      const w = cheekW * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.2))) * (1 - 0.22 * t);
      const f = Math.min(w / natural, 1.6);
      x *= f;
      z *= THREE.MathUtils.lerp(1, f, 0.12);
    }
    // A shorter lower face.
    if (y < CHEEK) y = CHEEK + (y - CHEEK) * 0.88;
    if (y < -0.5) y = -0.5 + (y + 0.5) * 0.9;
    // The jaw line rises from the chin toward the ears: lift the underside at the back of the jaw.
    if (y < -0.35) {
      const back = THREE.MathUtils.clamp((0.6 - z) / 0.9, 0, 1);
      y = -0.35 + (y + 0.35) * (1 - 0.5 * back * back);
    }
    // Full, soft cheeks: the face is widest a little under the eyes, and stays full down to the jaw.
    x *= 1 + 0.035 * gauss(y + 0.15, 0.22);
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
  const MOUTH_N = toN(mouthY);
  const EYE_W = 0.048;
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
      z -= 0.06 * front * gauss(ax - EYE_XN, 0.17) * gauss(y - EYE_N, 0.1);
      // Deeper at the inner corner of each eye, beside the nose, so the whole eye stands clear of the face.
      z -= 0.11 * front * gauss(ax - EYE_XN * 0.55, 0.12) * gauss(y - EYE_N + 0.01, 0.06);
      // Round, soft cheeks under the eyes (no hollow: a young, full face).
      z += 0.03 * front * gauss(ax - 0.42, 0.2) * gauss(y - (EYE_N - 0.3), 0.17);
      z += 0.012 * front * gauss(ax - 0.5, 0.2) * gauss(y + 0.45, 0.14);
      // (The nose is its own finer shape, made below.)
      // Lips and chin: a little forward.
      z += 0.028 * front * gauss(x, 0.22) * gauss(y - MOUTH_N, 0.07);
      z += 0.026 * front * gauss(x, 0.3) * gauss(y - (chinN + 0.17), 0.13);
    }
    p.setXYZ(i, x * 0.16, y * 0.16, z * 0.16);
  }
  faceGeo.computeVertexNormals();

  // The skin of the face is painted, as on a real face: warm cheeks, a soft warm shadow on the eyelids that
  // goes darker at the outer corner, warmth under the eyes and on the tip of the nose, a soft shadow under
  // the cheekbones and at the corners of the mouth. The texture lies on the face from the front.
  const PX0 = -0.12;
  const PX1 = 0.12;
  const PY0 = CHIN_Y - 0.04;
  const PY1 = CHIN_Y + 0.3;
  const faceUV = (x: number, y: number): [number, number] => [(x - PX0) / (PX1 - PX0), (y - PY0) / (PY1 - PY0)];
  const faceSkin = (() => {
    const N = 1024;
    const [c, g] = canvas(N, N);
    g.fillStyle = '#' + new THREE.Color(style.skin).getHexString();
    g.fillRect(0, 0, N, N);
    const toPx = (x: number, y: number) => {
      const [u, v] = faceUV(x, y);
      return [u * N, (1 - v) * N];
    };
    // A soft round patch of colour, rx and ry in metres.
    const blob = (x: number, y: number, rx: number, ry: number, rgb: string, a: number, angle = 0) => {
      const [px, py] = toPx(x, y);
      const sx = (rx / (PX1 - PX0)) * N;
      const sy = (ry / (PY1 - PY0)) * N;
      g.save();
      g.translate(px, py);
      g.rotate(-angle);
      g.scale(1, sy / sx);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, sx);
      grad.addColorStop(0, `rgba(${rgb},${a})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, sx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    for (const s of [-1, 1]) {
      blob(s * (EYE_X + 0.008), noseY + 0.006, 0.042, 0.028, '228,120,110', 0.17);
      blob(s * 0.07, noseY - 0.004, 0.03, 0.009, '150,92,74', 0.16, s * 0.5);
      blob(s * EYE_X, eyeY + 0.006, EYE_W * 0.78, 0.012, '178,104,92', 0.32);
      blob(s * (EYE_X + EYE_W * 0.42), eyeY + 0.003, 0.01, 0.007, '118,66,56', 0.3);
      blob(s * EYE_X, eyeY - 0.01, EYE_W * 0.62, 0.0055, '204,128,112', 0.2);
      blob(s * EYE_W * 0.6, mouthY, 0.0035, 0.0028, '120,58,52', 0.35);
    }
    blob(0, noseY + 0.007, 0.009, 0.008, '222,128,116', 0.2);
    // The chin catches light, as the cheeks do; the light keeps it from looking dark under the lip.
    blob(0, CHIN_Y + 0.016, 0.024, 0.016, '255,232,214', 0.4);
    blob(0, browY + 0.03, 0.05, 0.03, '255,236,222', 0.18);
    return new THREE.MeshStandardMaterial({ map: texture(c), roughness: 0.55, metalness: 0, emissive: 0x3a1a10, emissiveIntensity: 0.12 });
  })();
  {
    const q = faceGeo.attributes.position as THREE.BufferAttribute;
    const uv = faceGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) {
      const [u, v] = faceUV(q.getX(i) * FACE_W, q.getY(i) + 0.13);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  }
  const face = mesh(faceGeo, faceSkin, 0, 0.13, 0, head);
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

  // The eyes, built like human eyes: a round eyeball with a painted iris, set into the face. Lids of skin
  // cover the eyeball except for an almond opening, about 0.37 as tall as wide, with the outer corner a
  // little higher than the inner corner. The upper lid covers the top of the iris, and the lower lid touches
  // its bottom. A thin lash line on the upper lid, a soft crease above it, and a little pink at the inner
  // corner. The rig scales the eye group for blinks.
  const RE = EYE_W / 2 / Math.sin(0.89); // the eyeball: its front 0.89 rad to each side gives the eye width
  const IRIS = 0.385; // the iris radius, in radians on the eyeball
  const eyeTex = (() => {
    const [c, g] = canvas(1024, 512);
    // The white: a little warmer and darker toward the sides.
    const wg = g.createRadialGradient(256, 256, 40, 256, 256, 300);
    wg.addColorStop(0, '#f4efe9');
    wg.addColorStop(0.6, '#ebe2da');
    wg.addColorStop(1, '#d7bfb6');
    g.fillStyle = wg;
    g.fillRect(0, 0, 1024, 512);
    const cx = 256;
    const cy = 256 + (0.02 / Math.PI) * 512;
    const ir = (IRIS / (2 * Math.PI)) * 1024;
    // The iris: dark brown, with fine lines from the pupil, lighter near the pupil and a dark outer ring.
    const ig = g.createRadialGradient(cx, cy, ir * 0.3, cx, cy, ir);
    ig.addColorStop(0, '#6b4127');
    ig.addColorStop(0.55, '#4a2a17');
    ig.addColorStop(0.85, '#2e1a0f');
    ig.addColorStop(1, '#120a06');
    g.fillStyle = ig;
    g.beginPath();
    g.arc(cx, cy, ir, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.35;
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2 + Math.sin(i * 7.3) * 0.03;
      g.strokeStyle = i % 3 ? '#7a5034' : '#24140b';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * ir * 0.4, cy + Math.sin(a) * ir * 0.4);
      g.lineTo(cx + Math.cos(a) * ir * 0.9, cy + Math.sin(a) * ir * 0.9);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#060404';
    g.beginPath();
    g.arc(cx, cy, ir * 0.36, 0, Math.PI * 2);
    g.fill();
    return texture(c);
  })();
  const eyeball = new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.18, metalness: 0 });
  const lidRim = mat(0xd09a88, { flat: false, roughness: 0.6 });
  // The lids carry a little warm eye shadow.
  const lidSkin = mat(0xe0b29c, { flat: false, roughness: 0.6, emissive: 0x3a1a10, emissiveIntensity: 0.12 });
  const crease = mat(0xc89c86, { flat: false, roughness: 0.8 });
  const caruncle = mat(0xd99c92, { flat: false, roughness: 0.5 });
  const lowLash = mat(0x5a3c32, { flat: false, roughness: 0.8 });
  // The opening, in radians on the eyeball. a: across (negative toward the nose), returns the lid edges.
  const SPAN = 0.89;
  const lidEdges = (a: number) => {
    const t = THREE.MathUtils.clamp(a / SPAN, -1, 1);
    const base = THREE.MathUtils.lerp(-0.02, 0.06, (t + 1) / 2);
    const open = Math.max(0, 1 - t * t);
    return {
      up: base + 0.3 * Math.pow(open, 0.7) * (1 - 0.15 * t),
      low: base - 0.27 * Math.pow(open, 0.8) * (1 + 0.15 * t),
    };
  };
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const ex = s * EYE_X;
    // The eyeball is a little flat front to back, so that the whole opening stands clear of the face.
    const e = group(head, ex, eyeY, zAt(ex, eyeY) + 0.0026 - RE * 0.55);
    e.scale.z = 0.55;
    // Turned a little toward the nose, as the face curves; the eyeball turns back, so the eyes look ahead.
    e.rotation.y = s * 0.3;
    // Points on a sphere around the eyeball centre; a > 0 is toward the outer corner.
    const onBall = (a: number, b: number, r: number) =>
      new THREE.Vector3(s * r * Math.sin(a) * Math.cos(b), r * Math.sin(b), r * Math.cos(a) * Math.cos(b));
    mesh(new THREE.SphereGeometry(RE, 48, 32), eyeball, 0, 0, 0, e).rotation.y = -s * 0.08;
    // The lids: skin shells just outside the eyeball, open in the almond.
    const lid = (upper: boolean) => {
      const NA = 48;
      const NB = 12;
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= NA; i++) {
        const a = -1.08 + (2.16 * i) / NA;
        const edge = upper ? lidEdges(a).up : lidEdges(a).low;
        for (let j = 0; j <= NB; j++) {
          const f = j / NB;
          const b = upper ? THREE.MathUtils.lerp(edge, edge + 0.5, f) : THREE.MathUtils.lerp(edge, edge - 0.26, f);
          // The lid is thickest at its edge, where it lies on the eyeball.
          const r = RE + 0.0006 + 0.0009 * (1 - f) * (1 - f) - 0.008 * f * f;
          const q = onBall(a, b, r);
          pos.push(q.x, q.y, q.z);
        }
      }
      for (let i = 0; i < NA; i++) {
        for (let j = 0; j < NB; j++) {
          const p0 = i * (NB + 1) + j;
          const p1 = p0 + NB + 1;
          if (upper === (s > 0)) idx.push(p0, p1, p0 + 1, p1, p1 + 1, p0 + 1);
          else idx.push(p0, p0 + 1, p1, p1, p0 + 1, p1 + 1);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      mesh(g, lidSkin, 0, 0, 0, e);
    };
    lid(true);
    lid(false);
    // A line along a curve on the eyeball, as a thin tube; w gives the thickness along the curve (0..1).
    const line = (fn: (a: number) => number, r: number, w: (t: number) => number, m: THREE.Material, a0 = -SPAN, a1 = SPAN) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const a = a0 + ((a1 - a0) * i) / 28;
        pts.push(onBall(a, fn(a), r));
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 1, 6, false);
      // Taper the tube: scale each ring around its centre point.
      const q = geo.attributes.position as THREE.BufferAttribute;
      const curve = new THREE.CatmullRomCurve3(pts);
      const ring = 7;
      for (let i = 0; i <= 56; i++) {
        const c = curve.getPointAt(i / 56);
        const k = w(i / 56);
        for (let j = 0; j < ring; j++) {
          const n = i * ring + j;
          q.setXYZ(n, c.x + (q.getX(n) - c.x) * k, c.y + (q.getY(n) - c.y) * k, c.z + (q.getZ(n) - c.z) * k);
        }
      }
      geo.computeVertexNormals();
      return mesh(geo, m, 0, 0, 0, e);
    };
    const edgeUp = (a: number) => lidEdges(a).up;
    const edgeLow = (a: number) => lidEdges(a).low;
    // The rounded edges of the lids.
    line(edgeUp, RE + 0.0011, () => 0.0006, lidRim);
    line(edgeLow, RE + 0.001, () => 0.0005, lidRim);
    // The upper lash line: thin at the inner corner, fuller toward the outer corner, with a short lift.
    line((a) => lidEdges(a).up + 0.006, RE + 0.0016, (t) => 0.0006 + 0.001 * Math.pow(t, 1.1), lash, -SPAN * 0.95, SPAN * 1.02);
    const flick = line((a) => lidEdges(SPAN).up + 0.006 + (a - SPAN) * 0.9, RE + 0.0016, (t) => 0.001 * (1 - t) + 0.0002, lash, SPAN * 0.95, SPAN * 1.14);
    flick.renderOrder = 1;
    // A fine, soft line of lower lashes toward the outer corner.
    line(edgeLow, RE + 0.0016, (t) => 0.00025 * Math.sin(Math.PI * Math.min(1, t * 1.3)), lowLash, -SPAN * 0.2, SPAN * 0.95);
    // The crease of the upper lid.
    line((a) => lidEdges(a).up + 0.17 + 0.03 * (a / SPAN), RE + 0.0009, (t) => 0.0003 * Math.sin(Math.PI * t), crease, -SPAN * 0.75, SPAN * 0.95);
    // The pink at the inner corner.
    const car = onBall(-SPAN * 0.93, 0.0, RE + 0.0002);
    mesh(new THREE.SphereGeometry(0.0015, 10, 8), caruncle, car.x, car.y, car.z, e).scale.set(1, 0.8, 0.7);
    // A small catch light on the iris.
    const cl = onBall(-0.12 * s, 0.13, RE + 0.0003);
    mesh(new THREE.SphereGeometry(0.0011, 8, 6), shine, cl.x, cl.y, cl.z, e);
    eyes.push(e);
  }

  // The brows: soft and painted, like real hair: many fine strokes, thicker and lighter at the inner end,
  // a gentle arch two-thirds along, a thin tail. They lie on the skin, and the rig moves them for moods.
  const BROW_X = EYE_X;
  const browInner = EYE_X - EYE_W / 2;
  const browTail = EYE_X + EYE_W * 0.95;
  const browCenter = (t: number) => {
    const arch = t < 0.65 ? Math.sin((t / 0.65) * Math.PI * 0.5) : Math.cos(((t - 0.65) / 0.35) * Math.PI * 0.5);
    return 0.0062 * arch - 0.003 * Math.max(0, t - 0.65) / 0.35;
  };
  const browThick = (t: number) => (t < 0.6 ? THREE.MathUtils.lerp(0.0046, 0.0036, t / 0.6) : THREE.MathUtils.lerp(0.0036, 0.0011, (t - 0.6) / 0.4));
  const BX0 = browInner - 0.004;
  const BX1 = browTail + 0.004;
  const BY0 = -0.006;
  const BY1 = 0.012;
  const browMap = (() => {
    const W = 512;
    const H = 128;
    const [c, g] = canvas(W, H);
    const px = (x: number) => ((x - BX0) / (BX1 - BX0)) * W;
    const py = (y: number) => (1 - (y - BY0) / (BY1 - BY0)) * H;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      const t = rnd();
      const x = THREE.MathUtils.lerp(browInner, browTail, t);
      const off = (rnd() - 0.5) * browThick(t);
      const y = browCenter(t) + off;
      // Hairs grow up and out at the inner end, then lie along the brow.
      const ang = THREE.MathUtils.lerp(0.95, 0.2, THREE.MathUtils.smoothstep(t, 0, 0.35)) - Math.max(0, t - 0.35) * 0.4 + (rnd() - 0.5) * 0.3;
      const len = 0.0022 + rnd() * 0.0014;
      const fade = THREE.MathUtils.smoothstep(t, 0, 0.16) * (1 - THREE.MathUtils.smoothstep(Math.abs(off) / browThick(t), 0.3, 0.5));
      g.strokeStyle = `rgba(${48 + rnd() * 20},${32 + rnd() * 12},${26 + rnd() * 8},${(0.22 + rnd() * 0.3) * (0.35 + 0.65 * fade)})`;
      g.lineWidth = 1.2 + rnd() * 0.8;
      g.beginPath();
      g.moveTo(px(x), py(y));
      g.lineTo(px(x + Math.cos(ang) * len), py(y + Math.sin(ang) * len));
      g.stroke();
    }
    return texture(c);
  })();
  const browMat = new THREE.MeshStandardMaterial({
    map: browMap,
    transparent: true,
    depthWrite: false,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const brow = (s: number) => {
    const bx = s * BROW_X;
    const b = group(head, bx, browY, zAt(bx, browY) + 0.0006);
    const NX = 32;
    const NY = 8;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= NY; j++) {
      for (let i = 0; i <= NX; i++) {
        const u = i / NX;
        const v = j / NY;
        const ax = THREE.MathUtils.lerp(BX0, BX1, u); // distance from the middle of the face
        const y = THREE.MathUtils.lerp(BY0, BY1, v);
        const x = s * ax - bx;
        pos.push(x, y, zAt(s * ax, browY + y) - b.position.z + 0.0005);
        uv.push(u, v);
      }
    }
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const a = j * (NX + 1) + i;
        if (s > 0) idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
        else idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mesh(geo, browMat, 0, 0, 0, b).renderOrder = 2;
    b.rotation.z = s * -0.08;
    return b;
  };
  const browL = brow(1);
  const browR = brow(-1);

  // The nose: its own fine shape on the face, as wide as the gap between the eyes. A narrow bridge from
  // between the eyes, a rounded tip, a wing on each side of the tip with a soft groove around it, and the
  // nostrils under the tip.
  {
    const noseHalf = EYE_X - EYE_W / 2;
    const topY = eyeY + 0.004;
    const baseY = noseY;
    const len = topY - baseY;
    const x0 = -noseHalf * 1.45;
    const x1 = -x0;
    const y0 = baseY - 0.007;
    const y1 = topY + 0.006;
    // The skin under the nose, from a coarse grid of rays (the face is smooth there).
    const GX = 32;
    const GY = 40;
    const grid: number[] = [];
    for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) grid.push(zAt(x0 + ((x1 - x0) * i) / GX, y0 + ((y1 - y0) * j) / GY));
    const skinZ = (x: number, y: number) => {
      const fx = THREE.MathUtils.clamp(((x - x0) / (x1 - x0)) * GX, 0, GX - 1e-6);
      const fy = THREE.MathUtils.clamp(((y - y0) / (y1 - y0)) * GY, 0, GY - 1e-6);
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const u = fx - i;
      const w = fy - j;
      const at = (a: number, b: number) => grid[b * (GX + 1) + a];
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
    };
    const smax = (a: number, b: number, k: number) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2 - k / 2;
    const alaX = noseHalf * 0.66;
    const alaY = baseY + 0.0042;
    const alaR = 0.0062;
    const height = (x: number, y: number) => {
      const t = (topY - y) / len; // 0 between the eyes, 1 at the nose base
      if (t < 0) return 0;
      // The bridge: rises slowly, narrow, a little wider toward the tip; it ends under the tip.
      const bw = 0.0066 + 0.0018 * Math.min(t, 1);
      const rise = 0.0008 * THREE.MathUtils.smoothstep(t, 0, 0.25) + 0.009 * Math.pow(Math.min(t, 0.9), 1.9);
      const bridge = rise * gauss(x, bw) * (1 - THREE.MathUtils.smoothstep(t, 0.88, 1.03));
      // The tip: a soft ball at the end of the bridge.
      const tip = 0.0124 * gauss(x, 0.0084) * gauss((t - 0.87) * len, 0.0066);
      // The wings: a round lobe on each side of the tip, lower than the tip.
      const da = Math.hypot((Math.abs(x) - alaX) / alaR, (y - alaY) / (alaR * 0.95));
      const wing = 0.0028 * Math.exp(-da * da * 1.1);
      // The groove that goes around the top and the back of each wing.
      const groove = 0.0006 * gauss(da - 1.15, 0.28) * THREE.MathUtils.smoothstep(y - alaY, -0.004, 0.002);
      // Where the nose meets the upper lip, in the middle.
      const columella = 0.0042 * gauss(x, 0.0026) * gauss(y - (baseY + 0.0012), 0.0024);
      return Math.max(0, smax(smax(bridge, tip, 0.0025), smax(wing, columella, 0.002), 0.004) - groove);
    };
    const NX = 64;
    const NY = 72;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= NY; j++) {
      for (let i = 0; i <= NX; i++) {
        const y = y0 + ((y1 - y0) * j) / NY;
        // Narrower toward the top, so that the patch stays clear of the inner corners of the eyes.
        const halfW = THREE.MathUtils.lerp(x1, noseHalf * 0.7, THREE.MathUtils.smoothstep(y, baseY + 0.012, topY - 0.01));
        const x = -halfW + (2 * halfW * i) / NX;
        // Fade to nothing at the edge of the patch, so the nose grows out of the face.
        const ex = 1 - THREE.MathUtils.smoothstep(Math.abs(x) / halfW, 0.75, 1);
        const ey = THREE.MathUtils.smoothstep(y, y0, y0 + 0.003) * (1 - THREE.MathUtils.smoothstep(y, y1 - 0.004, y1));
        pos.push(x, y, skinZ(x, y) + height(x, y) * ex * ey - 0.0004);
      }
    }
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const a = j * (NX + 1) + i;
        idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
      }
    }
    const noseGeo = new THREE.BufferGeometry();
    noseGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const nuv: number[] = [];
    for (let i = 0; i < pos.length; i += 3) nuv.push(...faceUV(pos[i], pos[i + 1]));
    noseGeo.setAttribute('uv', new THREE.Float32BufferAttribute(nuv, 2));
    noseGeo.setIndex(idx);
    noseGeo.computeVertexNormals();
    mesh(noseGeo, faceSkin, 0, 0, 0, head);
    // The nostrils: dark ovals on the under side of the tip, between the tip and each wing.
    const nostril = mat(0x44201b, { flat: false, roughness: 0.9 });
    for (const s of [-1, 1]) {
      const nx = s * noseHalf * 0.36;
      const ny = baseY + 0.0019;
      const nz = skinZ(nx, ny) + height(nx, ny) - 0.0009;
      const n = mesh(new THREE.SphereGeometry(1, 12, 8), nostril, nx, ny, nz, head);
      n.scale.set(0.0021, 0.0008, 0.0016);
      n.rotation.set(-1.2, 0, s * 0.35);
    }
  }

  // The mouth, on the mouth line, about as wide as the pupils are apart. Each lip is one sculpted shape that
  // lies on the skin. The upper lip: a cupid's bow (2 soft peaks with a dip between them), a small bump in the
  // middle, thin at the corners. The lower lip: fuller and rounder. A fine dark line where they meet.
  // Smiling: the corners go up. Talking: open.
  const MOUTH_W = EYE_W * 1.2;
  const mz = zAt(0, mouthY);
  const upperCol = mat(0x8f5056, { flat: false, roughness: 0.38 });
  const lowerCol = mat(0xa8666a, { flat: false, roughness: 0.3 });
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
          ? 0.006 * taper * (1 - 0.24 * gauss1(u, 0.1)) * (1 + 0.2 * gauss1(au - 0.3, 0.16))
          : 0.009 * Math.pow(Math.max(0, 1 - Math.pow(au, 2.2)), 0.65);
        const d = upper ? 0.0032 * Math.pow(taper, 0.8) * (1 + 0.15 * gauss1(u, 0.12)) : 0.006 * Math.pow(Math.max(0, 1 - au * au), 0.6);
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
    const lower = lip(false);
    // The line where the lips meet: deepest in the middle, and a small dimple at each corner.
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = -1.02 + (2.04 * i) / 24;
      const x = u * half;
      const y = lineY(u);
      const d = 0.0032 * Math.pow(Math.max(0, 1 - u * u), 0.6) * Math.pow(Math.sin(Math.PI * 0.22), 0.7);
      pts.push(new THREE.Vector3(x, y, skinAt(x, y) + d - 0.0003));
    }
    const seam = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.00042, 5, false), lineCol, 0, 0, 0, into);
    return { lower, seam, half, lineY };
  };
  const mouthFlat = new THREE.Group();
  mouthFlat.position.set(0, mouthY, mz);
  head.add(mouthFlat);
  lipSet(mouthFlat, 0);
  const mouthSmile = new THREE.Group();
  mouthSmile.position.set(0, mouthY, mz);
  head.add(mouthSmile);
  lipSet(mouthSmile, 1);
  // Talking: the same lips, with the lower lip lower. Between them, the dark inside of the mouth, and the
  // edge of the upper teeth just under the upper lip.
  const mouthOpen = new THREE.Group();
  mouthOpen.position.set(0, mouthY, mz);
  head.add(mouthOpen);
  const talk = lipSet(mouthOpen, 0);
  talk.seam.visible = false;
  const GAP = 0.0062; // the widest opening, in the middle; the corners stay together
  const opening = (u: number) => Math.pow(Math.max(0, 1 - u * u), 0.8);
  const lowPos = talk.lower.geometry.attributes.position as THREE.BufferAttribute;
  const lowRest = Float32Array.from(lowPos.array as Float32Array);
  // The dark inside: a thin shape on the skin that fills the gap between the lips.
  const NI = 28;
  const insideGeo = new THREE.BufferGeometry();
  const insidePos = new Float32Array((NI + 1) * 2 * 3);
  const insideIdx: number[] = [];
  for (let i = 0; i < NI; i++) {
    const a = i * 2;
    insideIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  insideGeo.setAttribute('position', new THREE.BufferAttribute(insidePos, 3));
  insideGeo.setIndex(insideIdx);
  const inside = mesh(insideGeo, mat(0x34101a, { flat: false, roughness: 0.9 }), 0, 0, 0, mouthOpen);
  inside.frustumCulled = false;
  // The upper teeth: a soft strip that follows the curve of the mouth, just under the upper lip.
  const teeth = (() => {
    const pos: number[] = [];
    const idx: number[] = [];
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const u = -0.62 + (1.24 * i) / N;
      const x = u * talk.half;
      const y = talk.lineY(u);
      const h = 0.0019 * Math.pow(Math.max(0, 1 - Math.pow(u / 0.62, 2)), 0.35);
      const z = skinAt(x, y) + 0.0013 * opening(u);
      pos.push(x, y + 0.0003, z - 0.0002, x, y - h, z);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return mesh(g, mat(0xd6cdc2, { flat: false, roughness: 0.5 }), 0, 0, 0, mouthOpen);
  })();
  let lastGap = -1;
  const setMouthOpen = (open: number) => {
    const gap = GAP * THREE.MathUtils.clamp(open, 0, 1);
    if (Math.abs(gap - lastGap) < 0.00005) return;
    lastGap = gap;
    // The lower lip: down most in the middle.
    for (let i = 0; i < lowPos.count; i++) {
      const u = lowRest[i * 3] / talk.half;
      lowPos.setY(i, lowRest[i * 3 + 1] - gap * opening(u));
    }
    lowPos.needsUpdate = true;
    for (let i = 0; i <= NI; i++) {
      const u = -1 + (2 * i) / NI;
      const x = u * talk.half * 0.98;
      const y = talk.lineY(u);
      const z = skinAt(x, y) + 0.0008 * opening(u);
      insidePos.set([x, y + 0.0004, z, x, y - gap * opening(u) - 0.0004, z], i * 6);
    }
    insideGeo.attributes.position.needsUpdate = true;
    insideGeo.computeVertexNormals();
    teeth.visible = gap > 0.0022;
  };
  setMouthOpen(0.5);

  // ---------- Hair: pulled up into a white claw clip at the back, and a side-swept fringe ----------
  // The hair on the head: one sleek shell, close to the head, combed back toward the clip. Its hairline is
  // high at the forehead (the fringe covers it), above the ears at the sides, and low at the nape.
  {
    const SR = 0.172;
    const SY = 1.03; // a little taller than wide
    const CY = 0.14; // the shell's centre height, in head space
    const hairline = (a: number) => {
      const f = (1 - Math.cos(a)) / 2; // 0 at the front, 0.5 at the sides, 1 at the back
      return f < 0.5 ? THREE.MathUtils.lerp(0.205, 0.1, THREE.MathUtils.smoothstep(f, 0.08, 0.5)) : THREE.MathUtils.lerp(0.1, -0.005, THREE.MathUtils.smoothstep(f, 0.55, 0.9));
    };
    const g = new THREE.SphereGeometry(SR, 64, 48);
    const q = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i);
      const z = q.getZ(i);
      const hy = CY + q.getY(i) * SY;
      const hl = hairline(Math.atan2(x, z));
      if (hy >= hl) continue;
      // Below the hairline: move the point up onto the hairline, at the same angle around the head.
      const ny = THREE.MathUtils.clamp((hl - CY) / (SR * SY), -1, 1);
      const rad = Math.sqrt(1 - ny * ny) * SR;
      const k = rad / Math.max(Math.hypot(x, z), 1e-6);
      q.setXYZ(i, q.getX(i) * k, ny * SR, q.getZ(i) * k);
    }
    g.scale(1, SY, 1);
    g.computeVertexNormals();
    mesh(g, hairTop, 0, CY, -0.012, head).scale.set(FACE_W + 0.045, 1, FACE_D + 0.06);
  }
  // The twist: the hair from the back is twisted up into a soft roll at the back of the head.
  const TW = v(0, 0.162, -0.176); // the middle of the twist, in head space
  const twistTex = drawHair(false);
  twistTex.repeat.set(1, 1);
  twistTex.rotation = 0.6; // the strands wind around the roll
  const twist = mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ map: twistTex, roughness: 0.62, metalness: 0 }), TW.x, TW.y, TW.z, head);
  twist.scale.set(0.03, 0.046, 0.026);
  twist.rotation.z = 0.15;
  // The ends: the clip holds the twist, and the rest of the hair falls out of it, long, down the back of the
  // head and the neck to between the shoulders. A few curved layers of strands, a little wider in the middle,
  // with ragged tips at the bottom (the tips are at the bottom of the strand texture).
  {
    // The path of the fall, in head space (y, z): from under the clip, along the back of the head, then
    // down over the collar of the coat.
    const path = [
      [TW.y - 0.01, TW.z - 0.012],
      [0.1, -0.178],
      [0.04, -0.162],
      [-0.02, -0.132],
      [-0.07, -0.108],
      [-0.15, -0.1],
      [-0.25, -0.104],
    ].map(([y, z]) => new THREE.Vector2(z, y));
    const fall = new THREE.SplineCurve(path);
    const layer = (width: number, out: number, len: number, shift: number) => {
      const NU = 24;
      const NS = 8;
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= NU; i++) {
        const u = (i / NU) * len;
        const pt = fall.getPoint(u);
        const w = width * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.2)));
        for (let j = 0; j <= NS; j++) {
          const sx = -1 + (2 * j) / NS;
          const x = shift + (sx * w) / 2;
          // The layer is round across (it bulges away from the body), and a soft wave runs down it.
          const z = pt.x - out - 0.01 * (1 - sx * sx) + 0.003 * Math.sin(u * 14 + sx * 2);
          pos.push(x, pt.y, z);
          uv.push((sx + 1) / 2, 1 - u / len);
        }
      }
      for (let i = 0; i < NU; i++) {
        for (let j = 0; j < NS; j++) {
          const a = i * (NS + 1) + j;
          const b = a + NS + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      mesh(g, hair, 0, 0, 0, head);
    };
    layer(0.1, 0, 1, 0);
    layer(0.07, 0.006, 0.9, -0.018);
    layer(0.07, 0.004, 0.84, 0.02);
  }
  // The claw clip: white, glossy plastic. Two curved jaws around the twist, each with a row of teeth that
  // close between the teeth of the other jaw, and a hinge along the back.
  {
    const plastic = mat(0xebe7df, { flat: false, roughness: 0.42, metalness: 0 });
    const clip = group(head, TW.x, TW.y + 0.004, TW.z);
    clip.rotation.set(0.12, Math.PI, 0); // its +z points away from the head
    const R = 0.031; // the radius of the jaws' curve around the twist
    const A = 1.25; // the half angle of the curve
    const arcPt = (a: number, y: number, r = R) => new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a));
    for (const side of [1, -1]) {
      const y = side * 0.016;
      // The jaw: a flat, curved band.
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(arcPt(-A + (2 * A * i) / 16, 0));
      const band = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0042, 10, false), plastic, 0, y, 0, clip);
      band.scale.y = 1.6;
      // The rounded ends of the jaw.
      for (const e of [-A, A]) {
        const q = arcPt(e, y);
        mesh(new THREE.SphereGeometry(0.0044, 12, 8), plastic, q.x, q.y, q.z, clip).scale.set(1, 1.6, 1);
      }
      // The teeth: from the jaw toward the other jaw, in between the other jaw's teeth.
      const span = A * 0.88;
      const step = (2 * span) / 6;
      const n = side > 0 ? 7 : 6; // the lower jaw's teeth sit half a step along, between the upper teeth
      for (let i = 0; i < n; i++) {
        const a = -span + step * (i + (side > 0 ? 0 : 0.5));
        const q = arcPt(a, y - side * 0.0135, R - 0.001);
        const tooth = mesh(rbox(0.0042, 0.026, 0.0028, 0.0013), plastic, q.x, q.y, q.z, clip);
        tooth.rotation.y = a;
      }
    }
    // The hinge: along the bottom edge, on the side of the head.
    const hq = arcPt(0, -0.02, R - 0.006);
    const hinge = mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.036, 14), plastic, hq.x, hq.y, hq.z, clip);
    hinge.rotation.z = Math.PI / 2;
    for (const e of [-0.018, 0.018]) mesh(new THREE.SphereGeometry(0.0038, 10, 8), plastic, e, hq.y, hq.z, clip);
  }
  // The fringe: a smooth shell over the front of the head, tilted so it sweeps from a part on her left
  // down across the forehead to her right temple.
  // Its lower edge ends in fine, uneven strands (the strand texture runs from the crown down to the edge).
  const fringeGeo = new THREE.SphereGeometry(0.175, 48, 20, 0, Math.PI, 0, Math.PI * 0.4);
  const fringe = mesh(fringeGeo, hair, 0, 0.13, 0.002, head);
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
    setMouthOpen,
    meshes,
    // A long coat: a little shorter steps, so the legs stay inside it.
    stride: 0.7,
    browY,
    lips: true,
  };
}
