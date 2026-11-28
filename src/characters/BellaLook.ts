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
  const dress = mat(style.suit, { flat: false, roughness: 0.85 });
  const dressSoft = mat(style.suit, { flat: false, roughness: 0.85, side: THREE.DoubleSide });
  // Hair: a strand texture (fine lines, a soft shine band, ragged tips), matte like real hair.
  const hairTex = drawHair();
  const hair = new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.62, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide });
  // The cap and fringe: the same strands, without the ragged tips (they would leave holes on top).
  const hairTop = new THREE.MeshStandardMaterial({ map: drawHair(false), roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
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

  // ---------- The face: one sculpted shape, with the features placed on its surface ----------
  // A unit sphere is shaped by smooth bumps: a soft jaw and small chin, eye sockets, a nose bridge that rises
  // to a small tip, cheekbones, a little fullness at the lips. Then it is scaled to her head.
  const faceGeo = new THREE.SphereGeometry(0.16, 72, 56);
  {
    const gauss = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
    const p = faceGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) / 0.16;
      let y = p.getY(i) / 0.16;
      let z = p.getZ(i) / 0.16;
      // The face outline (half-width) from the cheekbones down: the sides fall fairly straight to a soft jaw
      // corner near mouth level, then the jaw runs in a gentle V to a small, defined chin. Not a round egg.
      if (y < -0.2) {
        const natural = Math.sqrt(Math.max(1 - y * y, 1e-4));
        let w: number;
        if (y > -0.6) w = THREE.MathUtils.lerp(0.975, 0.83, (-0.2 - y) / 0.4);
        else {
          const u = THREE.MathUtils.clamp((-0.6 - y) / 0.38, 0, 1);
          w = THREE.MathUtils.lerp(0.83, 0.24, Math.pow(u, 1.15));
        }
        const f = Math.min(w / natural, 1.6);
        x *= f;
        z *= THREE.MathUtils.lerp(1, f, 0.45);
      }
      // A slightly shorter lower face (mouth to chin).
      if (y < -0.5) y = -0.5 + (y + 0.5) * 0.88;
      // A little fullness on the cheekbones, and a lower crown.
      x *= 1 + 0.025 * gauss(y + 0.1, 0.18);
      if (y > 0) y *= 1 - 0.08 * y;
      if (z > 0.2) {
        const front = THREE.MathUtils.smoothstep(z, 0.2, 0.7);
        const ax = Math.abs(x);
        // Soft eye sockets, and a little fullness on the cheekbones below them.
        z -= 0.04 * front * gauss(ax - 0.33, 0.13) * gauss(y - 0.07, 0.1);
        z += 0.012 * front * gauss(ax - 0.42, 0.16) * gauss(y + 0.16, 0.14);
        // A slight hollow under the cheekbones, toward the jaw.
        z -= 0.014 * front * gauss(ax - 0.5, 0.16) * gauss(y + 0.45, 0.13);
        // The nose: a low bridge between the eyes that rises to a small, soft tip, then tucks in.
        const t = THREE.MathUtils.clamp((0.1 - y) / 0.32, 0, 1);
        const rise = y > -0.22 ? 0.018 + 0.085 * Math.pow(t, 1.6) : 0.103 * Math.max(0, 1 - (-0.22 - y) / 0.07);
        z += front * rise * gauss(x, 0.05 + 0.05 * t);
        // Lips and chin: a little forward.
        z += 0.03 * front * gauss(x, 0.2) * gauss(y + 0.47, 0.08);
        z += 0.026 * front * gauss(x, 0.16) * gauss(y + 0.74, 0.1);
      }
      p.setXYZ(i, x * 0.16, y * 0.16, z * 0.16);
    }
    faceGeo.computeVertexNormals();
  }
  const face = mesh(faceGeo, skin, 0, 0.13, 0, head);
  face.scale.set(0.84, 1.0, 0.93);
  // No ears: her bob covers them (an ear would poke through the hair).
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

  // The eyes: almond shaped, level, with a brown iris, an upper lid with a lash line and a soft crease,
  // and a light lower lid. The rig scales each eye group for blinks.
  const sclera = mat(0xf2ece4, { flat: false, roughness: 0.35 });
  const iris = mat(0x3a2418, { flat: false, roughness: 0.3 });
  const crease = mat(0xc49a84, { flat: false, roughness: 0.8 });
  const lowerLid = mat(0xd9b19c, { flat: false, roughness: 0.8 });
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const ex = s * 0.051;
    const ey = 0.142;
    const e = group(head, ex, ey, zAt(ex, ey) - 0.006);
    const k = 1.32; // eye size
    mesh(new THREE.SphereGeometry(0.018 * k, 20, 12), sclera, 0, 0, 0, e).scale.set(1.3, 0.62, 0.45);
    mesh(new THREE.SphereGeometry(0.0088 * k, 16, 12), iris, 0, 0.0006, 0.0068 * k, e).scale.set(1, 1, 0.35);
    mesh(new THREE.SphereGeometry(0.0045 * k, 12, 8), eyeMat, 0, 0.0006, 0.0085 * k, e).scale.set(1, 1, 0.3);
    mesh(new THREE.SphereGeometry(0.0024, 6, 5), shine, s * 0.0035, 0.0036, 0.0098 * k, e);
    // The upper lid: skin over the top of the eye, then the lash line along its edge.
    const lid = mesh(new THREE.SphereGeometry(0.0192 * k, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.27), skin, 0, 0.0024, 0.0006, e);
    lid.scale.set(1.32, 0.66, 0.5);
    mesh(new THREE.TorusGeometry(0.0236 * k, 0.0022, 5, 22, Math.PI), lash, 0, 0.0026, 0.0035 * k, e).scale.set(1, 0.55, 1);
    const outer = mesh(rbox(0.009, 0.0025, 0.004, 0.001), lash, s * 0.025, 0.0036, 0.003 * k, e);
    outer.rotation.z = s * 0.28;
    // A soft double-eyelid crease above, and the light lower lid below.
    const fold = mesh(new THREE.TorusGeometry(0.026 * k, 0.0008, 4, 22, Math.PI * 0.8), crease, 0, 0.0065, 0.002, e);
    fold.rotation.z = Math.PI * 0.1;
    fold.scale.set(1, 0.55, 1);
    const low = mesh(new THREE.TorusGeometry(0.0225 * k, 0.0008, 4, 20, Math.PI * 0.8), lowerLid, 0, -0.0007, 0.0035 * k, e);
    low.rotation.z = Math.PI + Math.PI * 0.1;
    low.scale.set(1, 0.42, 1);
    eyes.push(e);
  }
  // The brows: thicker at the inner end, thinning to a slightly lower tail, with a gentle arch.
  const browY = 0.172;
  const browMat = mat(0x1d1514, { flat: false, roughness: 0.8 });
  const brow = (s: number) => {
    const bx = s * 0.054;
    const b = group(head, bx, browY, zAt(bx, browY) + 0.0005);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = s * (-0.021 + 0.047 * t);
      const y = 0.004 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 0.0012 * t;
      const r = 0.0044 * (1 - 0.6 * t);
      mesh(new THREE.SphereGeometry(r, 8, 6), browMat, x, y, -0.002 * t, b).scale.set(1.8, 1, 0.6);
    }
    b.rotation.z = s * -0.08;
    return b;
  };
  const browL = brow(1);
  const browR = brow(-1);
  // Nostrils under the small nose tip, and a little colour on the cheeks.
  for (const s of [-1, 1]) {
    const nx = s * 0.0085;
    mesh(new THREE.SphereGeometry(0.003, 8, 6), mat(0x7a4436, { flat: false }), nx, 0.0925, zAt(nx, 0.0925) - 0.0015, head).scale.set(1.4, 0.6, 1);
    mesh(new THREE.SphereGeometry(0.016, 10, 8), blush, s * 0.064, 0.098, zAt(s * 0.064, 0.098) - 0.004, head).scale.set(1.3, 0.55, 0.3);
  }
  // The mouth. Resting: a cupid's bow upper lip, a fuller lower lip and a fine line between them.
  // Smiling: the same lips curving up. Talking: an open mouth with a glimpse of teeth.
  const my = 0.048;
  const mz = zAt(0, my) - 0.003;
  const mouthLine = mat(0x7a3438, { flat: false });
  const lipSet = (into: THREE.Group, smile: number) => {
    into.scale.setScalar(1.15);
    for (const s of [-1, 1]) {
      const up = mesh(new THREE.SphereGeometry(0.0068, 14, 10), lips, s * 0.0085, 0.0045 + smile * 0.002, 0, into);
      up.scale.set(2.2, 0.75, 0.8);
      up.rotation.z = s * (-0.18 + smile * 0.25);
    }
    mesh(new THREE.SphereGeometry(0.0085, 14, 10), lips, 0, -0.0055, -0.001, into).scale.set(2.3, 0.85, 0.85);
    const line = mesh(new THREE.TorusGeometry(0.03, 0.0011, 4, 18, Math.PI * 0.36), mouthLine, 0, 0.03 - smile * 0.004, 0.004, into);
    line.rotation.z = Math.PI * 1.5 - Math.PI * 0.18;
    line.scale.set(1, 1 - smile * 0.5, 1);
  };
  const mouthFlat = new THREE.Group();
  mouthFlat.position.set(0, my, mz);
  head.add(mouthFlat);
  lipSet(mouthFlat, 0);
  const mouthSmile = new THREE.Group();
  mouthSmile.position.set(0, my, mz);
  head.add(mouthSmile);
  lipSet(mouthSmile, 1);
  const mouthOpen = new THREE.Group();
  mouthOpen.position.set(0, my - 0.002, mz - 0.002);
  head.add(mouthOpen);
  mesh(new THREE.SphereGeometry(0.012, 14, 10), mat(0x4a1a1e, { flat: false }), 0, 0, 0, mouthOpen).scale.set(1.5, 0.9, 0.5);
  mesh(rbox(0.016, 0.003, 0.003, 0.001), mat(0xf2ece4, { flat: false }), 0, 0.008, 0.003, mouthOpen);

  // ---------- Hair: a black bob past the jaw, and a side-swept fringe ----------
  const cap = mesh(new THREE.SphereGeometry(0.172, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), hairTop, 0, 0.14, -0.012, head);
  cap.scale.set(0.92, 1.06, 1.02);
  cap.rotation.x = -0.4;
  // The bob: around the back and the sides, open at the face; it falls past the jaw toward the shoulders,
  // a little fuller at the ends.
  const bobGeo = new THREE.LatheGeometry(
    [
      [0.176, -0.15],
      [0.178, -0.11],
      [0.168, -0.04],
      [0.162, 0.02],
      [0.168, 0.1],
      [0.168, 0.16],
      [0.152, 0.21],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    56,
    Math.PI / 2 - 0.42,
    Math.PI + 0.84,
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
  mesh(bobGeo, hair, 0, 0.02, -0.012, head).scale.set(0.87, 1, 0.98);
  // The fringe: a smooth shell over the front of the head, tilted so it sweeps from a part on her left
  // down across the forehead to her right temple.
  const fringe = mesh(new THREE.SphereGeometry(0.175, 40, 16, 0, Math.PI, 0, Math.PI * 0.4), hairTop, 0, 0.13, 0.002, head);
  fringe.scale.set(0.89, 1.06, 1.0);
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
