/**
 * Bella Venn: a stylized, hand-made character model built from simple shapes.
 * Her look: a slim oval face with almond eyes, long glossy black hair with curtain bangs, thin glasses
 * with clear lenses, a soft lash line and rosy lips. She wears a fitted black midi dress with one bare
 * shoulder and a short cap sleeve on the other, a thin gold necklace, and nude strappy heels. Always black.
 * The same builder makes the other people, with their own style.
 */
import * as THREE from 'three';
import { mat, PALETTE } from '../world/Materials';
import { rbox, wobble, mesh, group } from '../world/Geo';
import { buildBellaLook } from './BellaLook';

export interface BellaRig {
  root: THREE.Group;
  body: THREE.Group; // rotates to face
  hips: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  eyes: THREE.Object3D[];
  browL: THREE.Object3D;
  browR: THREE.Object3D;
  mouthSmile: THREE.Object3D;
  mouthFlat: THREE.Object3D;
  mouthOpen: THREE.Object3D;
  meshes: THREE.Mesh[];
  /** How long the steps are when walking (1 = normal). A tight long dress takes short steps. */
  stride: number;
  /** The rest height of the eyebrows on the head. */
  browY: number;
  /**
   * True when the mouth is sculpted lips, built upright for each mood. Then the animator does not turn the
   * mouth upside down for a smile, and tilts it only a little for a smirk.
   */
  lips?: boolean;
  /** Opens a sculpted mouth for talking (0 closed, 1 widest). Without it, the animator scales the mouth. */
  setMouthOpen?: (open: number) => void;
}

const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 10);

export interface CharacterStyle {
  skin: number;
  suit: number;
  suitDark: number;
  trousers: number;
  hairColor: number;
  scarf: number | null;
  hair: 'bun' | 'short' | 'bald' | 'long';
  beard?: boolean;
  goggles?: boolean;
  satchel?: boolean;
  cap?: number;
  /** A pilot's radio cap with ear cups and a small microphone (the protagonist). */
  commCap?: number;
  /** A leather strap across the chest, for the tracker (the protagonist). */
  trackerStrap?: boolean;
  /** A round glass helmet with a metal neck ring (the protagonist). */
  helmet?: boolean;
  /** Thin glasses with clear lenses (Bella). */
  glasses?: boolean;
  /** Bella's dress: a fitted midi dress, one bare shoulder, a cap sleeve on the left; bare arms and legs. */
  dress?: 'midi';
  /** Lip color. Without it, the mouth is a plain dark line. */
  lips?: number;
  /** Winged eyeliner and lashes. */
  liner?: boolean;
  /** Freckles on the cheeks (default: yes). */
  freckles?: boolean;
  /** Shoes (default: work boots). */
  shoes?: 'boots' | 'strappy';
  /** A slim oval face with a narrow chin and almond eyes (default: round). */
  face?: 'round' | 'slim';
  /** Long hair only: curtain bangs, parted in the middle (default: none). */
  bangs?: 'curtain';
  /** A thin necklace in this color. */
  necklace?: number;
  /** Bella's own look (see BellaLook.ts): it replaces the whole build below. */
  bella?: boolean;
  /** Color of the bag on the hip (default: brown leather). */
  bag?: number;
  /** Width of the torso (1 = Bella). */
  build?: number;
  /** Total height scale (1 = Bella). */
  height?: number;
}

/** Bella Venn: black hair in a white claw clip, a white shirt under a long black coat, grey trousers (see BellaLook.ts). */
export const BELLA_STYLE: CharacterStyle = {
  skin: 0xf0cfb4,
  suit: 0x131316,
  suitDark: 0x202024,
  trousers: 0xf0cfb4,
  hairColor: 0x121014,
  scarf: null,
  hair: 'long',
  bella: true,
  height: 1.0,
};

/** Dosh Okafor: the old mechanic. Grey beard, a cap, a big build, a teal coverall. */
export const DOSH_STYLE: CharacterStyle = {
  skin: 0x8a5a3c,
  suit: 0x4f8a8b,
  suitDark: 0x3a6a6a,
  trousers: 0x4a3a2c,
  hairColor: 0xd8d2c8,
  scarf: null,
  hair: 'bald',
  beard: true,
  cap: 0xc89a3c,
  build: 1.35,
  height: 0.96,
};

/**
 * The protagonist: a pilot of the Continuity Office. A pale flight suit with a dark suit-seal ring at the neck,
 * a brown radio cap with ear cups and a small microphone, and a tan strap across the chest for the tracker.
 * The same suit, cap and strap are on the remains in the chair (in the history where you stay).
 */
export const PLAYER_STYLE: CharacterStyle = {
  skin: 0xb98463,
  suit: 0xd9d4c6,
  suitDark: 0xa9a396,
  trousers: 0xcfc9ba,
  hairColor: 0x221c18,
  scarf: 0x4a505a,
  hair: 'short',
  commCap: 0x5a3e2c,
  trackerStrap: true,
  helmet: true,
  build: 1.05,
  height: 1.03,
};

/** Commander Ilse Rourke: tall, navy uniform, short silver hair. */
export const ROURKE_STYLE: CharacterStyle = {
  skin: 0xe2b896,
  suit: 0x26324f,
  suitDark: 0x1a2238,
  trousers: 0x1d2640,
  hairColor: 0xbfc4c8,
  scarf: 0xc89a3c,
  hair: 'short',
  height: 1.07,
};

/**
 * A hand with fingers, hanging from the elbow group: a palm, 4 fingers that curl a little toward the body,
 * and a thumb at the front. `size` scales it (slim hands, big hands).
 */
export function buildHand(el: THREE.Group, side: 1 | -1, skin: THREE.Material, size: number): void {
  const hand = group(el, 0, -0.235, 0.005);
  hand.scale.setScalar(size);
  // The palm: thin across (x), wide front to back (z).
  mesh(rbox(0.026, 0.06, 0.056, 0.012), skin, 0, -0.02, 0, hand);
  // The fingers: each from a knuckle, in two joints, curled a little toward the body (-side on x).
  const lengths = [0.044, 0.05, 0.048, 0.038];
  lengths.forEach((len, i) => {
    const z = 0.021 - i * 0.014;
    const knuckle = group(hand, 0, -0.05, z);
    knuckle.rotation.z = -side * (0.18 + i * 0.04);
    mesh(capsule(0.0068, len * 0.5), skin, 0, -len * 0.3, 0, knuckle);
    const tip = group(knuckle, 0, -len * 0.58, 0);
    tip.rotation.z = -side * 0.35;
    mesh(capsule(0.0062, len * 0.36), skin, 0, -len * 0.22, 0, tip);
  });
  // The thumb: at the front of the palm, forward and down, turned in toward the fingers.
  const thumb = group(hand, -side * 0.004, -0.01, 0.026);
  thumb.rotation.set(-0.55, 0, -side * 0.35);
  mesh(capsule(0.0078, 0.026), skin, 0, -0.02, 0, thumb);
  const thumbTip = group(thumb, 0, -0.038, 0);
  thumbTip.rotation.x = -0.3;
  mesh(capsule(0.007, 0.016), skin, 0, -0.012, 0, thumbTip);
}

export function buildBella(style: CharacterStyle = BELLA_STYLE): BellaRig {
  if (style.bella) return buildBellaLook(style);
  const skin = mat(style.skin, { flat: false, roughness: 0.75 });
  const skinDark = mat(new THREE.Color(style.skin).multiplyScalar(0.85).getHex(), { flat: false });
  const suit = mat(style.suit, { flat: false });
  const suitDark = mat(style.suitDark, { flat: false });
  const trousers = mat(style.trousers, { flat: false });
  const cream = mat(PALETTE.cream, { flat: false });
  const teal = mat(PALETTE.teal, { flat: false });
  const leather = mat(PALETTE.brown, { flat: false });
  const boot = mat(style.shoes === 'strappy' ? 0xd9b48f : PALETTE.darkBrown, { flat: false, roughness: style.shoes === 'strappy' ? 0.45 : 0.85 });
  // Long hair is glossy and smooth; the other styles are matte.
  const hair = style.hair === 'long' ? mat(style.hairColor, { flat: false, roughness: 0.3, metalness: 0.15 }) : mat(style.hairColor, { flat: true, roughness: 0.9 });
  const eye = mat(0x2a1a14, { flat: false, roughness: 0.3 });
  const white = mat(0xffffff, { flat: false, emissive: 0xffffff, emissiveIntensity: 0.5 });
  const brass = mat(0xc89a3c, { metalness: 0.5, roughness: 0.4, flat: false });
  const lens = mat(0x6fc0c0, { roughness: 0.1, emissive: 0x204848, emissiveIntensity: 0.5, flat: false });
  const blush = mat(0xe08a7a, { flat: false });
  const softBlush = new THREE.MeshStandardMaterial({ color: 0xe89a8a, roughness: 0.9, transparent: true, opacity: 0.45 });

  const root = new THREE.Group();
  root.scale.setScalar(style.height ?? 1);
  const body = group(root);
  const hips = group(body, 0, 0.84, 0);

  // Pelvis and belt.
  const dressMat = mat(style.suit, { flat: false, roughness: 0.55, side: THREE.DoubleSide });
  if (style.dress) {
    // The skirt of the midi dress: close over the hips, then straight down to the middle of the calf.
    const pts = [
      [0.118, -0.62],
      [0.128, -0.5],
      [0.142, -0.3],
      [0.158, -0.12],
      [0.162, -0.02],
      [0.15, 0.08],
      [0.136, 0.14],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const skirt = mesh(new THREE.LatheGeometry(pts, 24), dressMat, 0, 0, 0, hips);
    skirt.scale.set(1.12, 1, 0.82);
  } else {
    mesh(rbox(0.32, 0.2, 0.22, 0.08), trousers, 0, 0, 0, hips);
    mesh(new THREE.TorusGeometry(0.165, 0.028, 6, 20).rotateX(Math.PI / 2).scale(1.05, 1, 0.8), teal, 0, 0.09, 0, hips);
    mesh(rbox(0.05, 0.05, 0.02, 0.01), brass, 0, 0.09, 0.135, hips);
  }
  // The satchel on the right hip, with a strap over the left shoulder.
  const satchel = group(hips, -0.21, -0.02, 0.02);
  satchel.visible = !!style.satchel;
  const bagMat = style.bag !== undefined ? mat(style.bag, { flat: false, roughness: 0.45 }) : leather;
  mesh(wobble(rbox(0.12, 0.2, 0.26, 0.04), 0.015, 3), bagMat, 0, 0, 0, satchel);
  mesh(rbox(0.13, 0.08, 0.27, 0.03), style.bag !== undefined ? bagMat : mat(0x5e3e28), 0, 0.08, 0, satchel);
  if (style.bag !== undefined) mesh(rbox(0.02, 0.035, 0.05, 0.008), brass, -0.066, 0.06, 0, satchel);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), mat(PALETTE.mutedYellow), 0.02, 0.15, -0.06, satchel).rotation.z = 0.3;

  // Chest.
  const chest = group(hips, 0, 0.1, 0);
  if (style.dress) {
    // Bare shoulders and upper chest, then the bodice of the dress over them. Its neckline runs on a slant:
    // low across the right shoulder (bare), up to a short cap sleeve on the left shoulder.
    // The bare skin: one smooth shape from the chest up over the shoulders to the neck (no edges, no disc).
    const skinProf = [
      [0.1, 0.2],
      [0.12, 0.32],
      [0.138, 0.38],
      [0.143, 0.41],
      [0.125, 0.448],
      [0.085, 0.482],
      [0.05, 0.51],
      [0.04, 0.54],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const shoulders = mesh(new THREE.LatheGeometry(skinProf, 28), skin, 0, 0, 0, chest);
    shoulders.scale.set(1.2, 1, 0.78);
    const prof = [
      [0.13, -0.08],
      [0.122, 0.04],
      [0.138, 0.16],
      [0.155, 0.27],
      [0.152, 0.35],
      [0.148, 0.4],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const bodiceGeo = new THREE.LatheGeometry(prof, 28);
    // The slanted neckline: lift the top edge on the left side (+x), lower it on the right.
    const pos = bodiceGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, (y - 0.2) / 0.2);
      pos.setY(i, y + t * t * pos.getX(i) * 0.55);
    }
    bodiceGeo.computeVertexNormals();
    const bodice = mesh(bodiceGeo, dressMat, 0, 0, 0, chest);
    bodice.scale.set(1.12 * (style.build ?? 1) * 1.1, 1, 0.8);
  } else {
    const torso = mesh(capsule(0.16, 0.26), suit, 0, 0.24, 0, chest);
    torso.scale.set(1.16 * (style.build ?? 1), 1, 0.8 * (1 + ((style.build ?? 1) - 1) * 0.8));
    // A name patch, and a seam down the front of the suit.
    mesh(rbox(0.12, 0.08, 0.02, 0.01), mat(PALETTE.navy), 0.07, 0.34, 0.125, chest);
    mesh(new THREE.CircleGeometry(0.014, 8), mat(PALETTE.mutedYellow), 0.07, 0.34, 0.136, chest);
    mesh(rbox(0.012, 0.34, 0.01, 0.004), suitDark, -0.015, 0.22, 0.127, chest);
  }
  if (style.necklace !== undefined) {
    // A thin gold chain at the base of the neck, with a small drop at the front.
    // Not too metallic: a full metal reflects the dark room and looks black, not gold.
    const gold = mat(style.necklace, { flat: false, metalness: 0.3, roughness: 0.3, emissive: style.necklace, emissiveIntensity: 0.25 });
    const chain = mesh(new THREE.TorusGeometry(0.07, 0.0035, 5, 32).rotateX(Math.PI / 2 - 0.35), gold, 0, 0.47, 0.015, chest);
    chain.scale.set(1.15, 1, 1);
    mesh(new THREE.SphereGeometry(0.008, 8, 6), gold, 0, 0.445, 0.088, chest);
  }
  // Strap of the satchel.
  const strap = mesh(new THREE.TorusGeometry(0.21, 0.014, 4, 24, Math.PI * 1.15), bagMat, 0, 0.22, 0, chest);
  strap.rotation.set(0, Math.PI / 2, 0.6);
  strap.scale.set(1, 1.15, 0.75);
  strap.visible = !!style.satchel;
  // Scarf.
  if (!style.dress) {
    const scarfMat = style.scarf !== null ? mat(style.scarf, { flat: false }) : suit;
    const scarf = mesh(new THREE.TorusGeometry(0.075, 0.035, 8, 16).rotateX(Math.PI / 2), scarfMat, 0, 0.47, 0.0, chest);
    scarf.scale.set(1.1, 1, 1);
    mesh(wobble(rbox(0.06, 0.13, 0.03, 0.015), 0.01, 2), scarfMat, 0.05, 0.4, 0.085, chest).rotation.z = 0.25;
  }

  // Arms.
  const arm = (side: 1 | -1) => {
    const slim = style.dress ? 0.78 : 1;
    const sh = group(chest, side * (style.dress ? 0.165 : 0.2), style.dress ? 0.41 : 0.42, 0);
    if (style.dress) {
      // Bare arms. On the left shoulder (+x), the short cap sleeve of the dress.
      mesh(new THREE.SphereGeometry(0.046, 14, 10), skin, 0, -0.01, 0, sh);
      mesh(capsule(0.04, 0.18), skin, 0, -0.12, 0, sh);
      if (side === 1) {
        const sleeve = mesh(new THREE.SphereGeometry(0.062, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), dressMat, 0, -0.01, 0, sh);
        sleeve.rotation.z = -0.25;
      }
    } else {
      mesh(new THREE.SphereGeometry(0.065, 10, 8), suit, 0, 0, 0, sh);
      mesh(capsule(0.052, 0.17), suit, 0, -0.12, 0, sh);
      mesh(new THREE.TorusGeometry(0.052, 0.02, 6, 12).rotateX(Math.PI / 2), cream, 0, -0.22, 0, sh);
    }
    const el = group(sh, 0, -0.25, 0);
    mesh(capsule(0.043 * slim, 0.17), skin, 0, -0.11, 0, el);
    if (!style.dress) mesh(new THREE.TorusGeometry(0.044, 0.012, 6, 12).rotateX(Math.PI / 2), side === 1 ? brass : teal, 0, -0.17, 0, el);
    buildHand(el, side, skin, style.dress ? 0.82 : (style.build ?? 1) > 1.2 ? 1.12 : 1);
    return { sh, el };
  };
  const L = arm(1);
  const R = arm(-1);

  // Legs.
  const leg = (side: 1 | -1) => {
    const legW = style.dress ? 0.72 : 1;
    const hp = group(hips, side * (style.dress ? 0.065 : 0.09), -0.05, 0);
    mesh(capsule(0.068 * legW, 0.26), trousers, 0, -0.19, 0, hp);
    const kn = group(hp, 0, -0.39, 0);
    mesh(capsule(0.058 * legW, 0.26), trousers, 0, -0.17, 0, kn);
    if (style.shoes === 'strappy') {
      // Nude strappy heels: a thin sole, a slim heel, and two straps over the foot and the ankle.
      const foot = group(kn, 0, -0.35, 0.03);
      foot.rotation.x = 0.35; // On her toes a little, as in heels.
      mesh(rbox(0.06, 0.035, 0.17, 0.012), skin, 0, 0.01, 0.01, foot);
      mesh(rbox(0.062, 0.01, 0.175, 0.004), boot, 0, -0.012, 0.01, foot);
      mesh(new THREE.CylinderGeometry(0.008, 0.005, 0.09, 6), boot, 0, -0.05, -0.065, foot);
      mesh(new THREE.TorusGeometry(0.034, 0.004, 4, 16).rotateX(Math.PI / 2), boot, 0, 0.03, 0.045, foot);
      mesh(new THREE.TorusGeometry(0.036, 0.004, 4, 16).rotateX(Math.PI / 2), boot, 0, 0.06, -0.045, foot);
    } else {
      mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12).rotateX(Math.PI / 2), suitDark, 0, -0.27, 0, kn);
      mesh(wobble(rbox(0.12, 0.12, 0.22, 0.05), 0.01, side + 3), boot, 0, -0.36, 0.035, kn);
    }
    return { hp, kn };
  };
  const LL = leg(1);
  const RL = leg(-1);

  // Neck and head.
  const neck = group(chest, 0, 0.5, 0);
  const slimFace = style.face === 'slim';
  mesh(new THREE.CylinderGeometry(slimFace ? 0.038 : 0.045, slimFace ? 0.048 : 0.055, slimFace ? 0.13 : 0.1, 12), skin, 0, slimFace ? 0.035 : 0.02, 0, neck);
  const head = group(neck, 0, slimFace ? 0.085 : 0.06, 0);
  const skull = mesh(new THREE.SphereGeometry(0.16, 20, 16), skin, 0, 0.13, 0, head);
  skull.scale.set(1, 1.04, 0.95);
  if (slimFace) {
    // A soft, heart-shaped face: one smooth shape (no seam). A lower crown (not a tall egg), soft full cheeks
    // just under the eyes, and a jaw that narrows gently to a small, rounded chin.
    const g = new THREE.SphereGeometry(0.16, 36, 28);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.16; // -1 (chin) .. 1 (top)
      const below = Math.max(0, -y);
      const taper = THREE.MathUtils.smoothstep(below, 0.25, 1.0);
      const cheeks = 0.045 * Math.exp(-(((y + 0.12) / 0.25) ** 2));
      p.setX(i, p.getX(i) * (1 + cheeks - 0.3 * taper));
      p.setZ(i, p.getZ(i) * (1 + cheeks * 0.5 - 0.12 * taper));
      if (y > 0) p.setY(i, p.getY(i) * (1 - 0.1 * y));
    }
    g.computeVertexNormals();
    skull.geometry.dispose();
    skull.geometry = g;
    skull.scale.set(0.93, 1.02, 0.95);
  } else {
    // Jaw: a slightly softer chin.
    mesh(new THREE.SphereGeometry(0.11, 14, 10), skin, 0, 0.06, 0.035, head).scale.set(1.05, 0.8, 0.9);
  }
  // Ears.
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 8, 6), skinDark, s * 0.158, 0.12, -0.005, head).scale.set(0.6, 1, 0.8);
  // Eyes.
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const e = group(head, s * (slimFace ? 0.054 : 0.058), 0.142, slimFace ? 0.142 : 0.138);
    const ball = mesh(new THREE.SphereGeometry(slimFace ? 0.019 : 0.026, 16, 10), eye, 0, 0, 0, e);
    // Slim face: small, narrow almond eyes, level (East Asian). The others: round cartoon eyes.
    if (slimFace) ball.scale.set(1.35, 0.6, 0.5);
    else ball.scale.set(0.85, 1.15, 0.55);
    mesh(new THREE.SphereGeometry(slimFace ? 0.0042 : 0.007, 6, 5), white, slimFace ? 0.007 : 0.008, slimFace ? 0.003 : 0.008, 0.01, e);
    if (style.liner) {
      // Winged eyeliner: a dark line over the eye and a small flick at the outer corner.
      const liner = mat(0x0a0a0c, { flat: false, roughness: 0.5 });
      // A soft lash line that follows the top of the eye, with only a tiny lift at the outer corner.
      // The upper lid line: it follows the top of the almond eye, with a tiny soft lift at the outer corner.
      const lash = mesh(new THREE.TorusGeometry(0.026, 0.003, 4, 18, Math.PI), liner, 0, -0.001, 0.007, e);
      lash.scale.set(1.0, 0.48, 1);
      const lift = mesh(rbox(0.008, 0.003, 0.006, 0.0015), liner, s * 0.027, 0.002, 0.004, e);
      lift.rotation.z = s * 0.25;
    }
    eyes.push(e);
  }
  // Eyebrows.
  const brow = (s: number) => {
    const b = group(head, s * (slimFace ? 0.056 : 0.058), slimFace ? 0.188 : 0.195, slimFace ? 0.143 : 0.143);
    // Slim face: thin, soft, nearly straight brows with a very gentle curve.
    if (slimFace) {
      const arc = mesh(new THREE.TorusGeometry(0.075, 0.0042, 4, 14, Math.PI * 0.2), hair, 0, -0.075, 0, b);
      arc.rotation.z = Math.PI / 2 - Math.PI * 0.1;
    } else mesh(rbox(0.058, 0.014, 0.012, 0.005), style.hair === 'long' ? hair : mat(0x5a2418), 0, 0, 0, b);
    b.rotation.z = s * -0.08;
    return b;
  };
  const browL = brow(1);
  const browR = brow(-1);
  // Nose.
  const nose = mesh(new THREE.SphereGeometry(slimFace ? 0.011 : 0.02, 8, 6), skinDark, 0, slimFace ? 0.1 : 0.105, slimFace ? 0.151 : 0.158, head);
  nose.scale.set(1.1, slimFace ? 1.1 : 0.9, 1);
  // Cheeks and freckles.
  for (const s of [-1, 1]) {
    // Blush: soft and small with make-up, a round cartoon spot without it.
    if (style.liner) mesh(new THREE.SphereGeometry(0.016, 8, 6), softBlush, s * 0.078, 0.1, 0.124, head).scale.set(1.2, 0.5, 0.3);
    else mesh(new THREE.SphereGeometry(0.022, 8, 6), blush, s * 0.092, 0.085, 0.125, head).scale.set(1, 0.6, 0.3);
    if (style.freckles !== false) for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.004, 4, 3), skinDark, s * (0.07 + i * 0.012), 0.11 - (i % 2) * 0.008, 0.143, head);
  }
  // Mouth: smile, flat and open shapes.
  const lipMat = mat(style.lips ?? 0x7a3a2a, { flat: false, roughness: style.lips ? 0.35 : 0.85 });
  const my = slimFace ? 0.05 : 0.058;
  const mz = slimFace ? 0.148 : 0.152;
  const mouthSmile = mesh(new THREE.TorusGeometry(slimFace ? 0.022 : 0.028, style.lips ? 0.007 : 0.006, 5, 12, Math.PI), lipMat, 0, my + 0.01, mz - 0.004, head);
  mouthSmile.rotation.z = Math.PI;
  // The resting mouth. With lip color it is two soft lips with a gentle upturn, not a hard line.
  const mouthFlat = new THREE.Group();
  mouthFlat.position.set(0, my, mz);
  head.add(mouthFlat);
  if (slimFace && style.lips) {
    const upper = mesh(new THREE.TorusGeometry(0.03, 0.0065, 6, 16, Math.PI * 0.55), lipMat, 0, 0.026, -0.004, mouthFlat);
    upper.rotation.z = Math.PI + Math.PI * 0.225;
    mesh(new THREE.SphereGeometry(0.013, 12, 8), lipMat, 0, -0.006, -0.004, mouthFlat).scale.set(1.25, 0.5, 0.5);
  } else mesh(rbox(slimFace ? 0.038 : 0.05, style.lips ? 0.011 : 0.008, 0.008, 0.004), lipMat, 0, 0, 0, mouthFlat);
  const mouthOpen = mesh(new THREE.SphereGeometry(0.02, 10, 8), mat(0x4a1a14), 0, my - 0.003, mz - 0.007, head);
  mouthOpen.scale.set(1.2, 0.2, 0.4);

  if (style.hair === 'bun') {
    // Hair: cap, framing, side bangs, a messy bun and one loose strand.
    const cap = mesh(new THREE.SphereGeometry(0.172, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.145, -0.012, head);
    cap.scale.set(1.04, 1.05, 1.02);
    cap.rotation.x = -0.6;
    mesh(wobble(new THREE.SphereGeometry(0.16, 10, 8), 0.025, 7), hair, 0, 0.12, -0.06, head).scale.set(1.06, 1.0, 0.82);
    const bangs = mesh(wobble(new THREE.SphereGeometry(0.1, 9, 7), 0.02, 3), hair, 0.045, 0.235, 0.1, head);
    bangs.scale.set(1.3, 0.42, 0.7);
    bangs.rotation.z = -0.35;
    mesh(wobble(new THREE.SphereGeometry(0.05, 8, 6), 0.015, 4), hair, -0.12, 0.2, 0.09, head).scale.set(0.6, 1.4, 0.6);
    const bun = mesh(wobble(new THREE.SphereGeometry(0.075, 10, 8), 0.025, 11), hair, 0.0, 0.3, -0.085, head);
    bun.scale.set(1, 0.9, 1);
    mesh(wobble(new THREE.SphereGeometry(0.035, 6, 5), 0.015, 12), hair, 0.05, 0.34, -0.06, head);
    const strand = mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.16, 4), hair, 0.13, 0.08, 0.1, head);
    strand.rotation.z = 0.15;
    // A pencil stuck in the bun.
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), mat(PALETTE.mutedYellow), 0, 0.31, -0.09, head).rotation.set(0.3, 0, 1.1);
  } else if (style.hair === 'long') {
    // Long, straight black hair: a cap over the skull, a straight fringe, two locks beside the face,
    // and a long fall down the back to the shoulder blades.
    const curtain = style.bangs === 'curtain';
    // With curtain bangs the cap sits further back, so the forehead shows between the two bangs.
    const cap = mesh(new THREE.SphereGeometry(0.174, 20, 14, 0, Math.PI * 2, 0, Math.PI * (curtain ? 0.42 : 0.55)), hair, 0, 0.14, -0.01, head);
    if (slimFace) cap.scale.set(0.9, 1.12, 0.95);
    else cap.scale.set(1.05, 1.06, 1.04);
    cap.rotation.x = curtain ? -0.45 : -0.35;
    if (style.bangs === 'curtain') {
      // Curtain bangs: parted in the middle, they fall to each side of the forehead and frame the face.
      for (const s of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.008, 0.3, 0.12),
          new THREE.Vector3(s * 0.05, 0.27, 0.158),
          new THREE.Vector3(s * 0.1, 0.21, 0.152),
          new THREE.Vector3(s * 0.135, 0.14, 0.12),
          new THREE.Vector3(s * 0.145, 0.07, 0.085),
        ]);
        const lock = mesh(new THREE.TubeGeometry(curve, 24, 0.024, 8, false), hair, 0, 0, 0, head);
        lock.scale.set(1, 1, 1);
        // A second, thinner layer, for some volume.
        const curve2 = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.02, 0.305, 0.1),
          new THREE.Vector3(s * 0.075, 0.27, 0.15),
          new THREE.Vector3(s * 0.12, 0.2, 0.135),
          new THREE.Vector3(s * 0.15, 0.12, 0.09),
        ]);
        mesh(new THREE.TubeGeometry(curve2, 20, 0.02, 8, false), hair, 0, 0, 0, head);
      }
    }
    for (const s of [-1, 1]) {
      const lock = mesh(capsule(0.038, 0.26), hair, s * (slimFace ? 0.14 : 0.15), 0.03, 0.03, head);
      lock.scale.set(0.8, 1, 0.9);
      lock.rotation.z = s * 0.06;
    }
    const back = mesh(capsule(0.15, 0.36), hair, 0, -0.06, -0.09, head);
    back.scale.set(1.05, 1, 0.42);
    back.rotation.x = 0.12;
  } else if (style.hair === 'short') {
    // Short, neat hair (the commander).
    const cap2 = mesh(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 0.15, -0.01, head);
    cap2.scale.set(1.04, 1.02, 1.04);
    cap2.rotation.x = -0.45;
    mesh(wobble(new THREE.SphereGeometry(0.15, 10, 8), 0.015, 9), hair, 0, 0.12, -0.05, head).scale.set(1.05, 0.95, 0.85);
    const side = mesh(wobble(new THREE.SphereGeometry(0.08, 8, 6), 0.012, 5), hair, -0.07, 0.25, 0.1, head);
    side.scale.set(1.5, 0.4, 0.8);
  } else {
    // Bald on top, a grey fringe around the back.
    const fringe = mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 18, Math.PI * 1.2), hair, 0, 0.12, -0.02, head);
    fringe.rotation.set(Math.PI / 2, 0, Math.PI * 0.4 + Math.PI);
  }
  if (style.beard) {
    const beard = mesh(wobble(new THREE.SphereGeometry(0.12, 10, 8), 0.02, 13), hair, 0, 0.03, 0.06, head);
    beard.scale.set(1.05, 0.85, 0.85);
    mesh(rbox(0.07, 0.016, 0.02, 0.008), hair, 0, 0.082, 0.155, head);
  }
  if (style.cap) {
    const c = mesh(new THREE.SphereGeometry(0.175, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(style.cap, { flat: false }), 0, 0.16, 0, head);
    c.rotation.x = -0.15;
    mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 14, 1, false, 0, Math.PI).scale(1.2, 1, 1), mat(style.cap, { flat: false }), 0, 0.2, 0.15, head).rotation.y = -Math.PI / 2;
  }
  if (style.commCap) {
    // The radio cap: a brown dome with a pale stripe over the top, round ear cups, and a thin microphone arm.
    const cloth = mat(style.commCap, { flat: false, roughness: 0.9 });
    const pale = mat(0xe8e2d6, { flat: false, roughness: 0.9 });
    const black = mat(0x1e1e22, { flat: false, roughness: 0.6 });
    const dome = mesh(new THREE.SphereGeometry(0.176, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), cloth, 0, 0.15, -0.01, head);
    dome.rotation.x = -0.12;
    dome.scale.set(1.03, 1.06, 1.04);
    // The stripe runs from the back over the top and stops above the brow.
    const stripe = mesh(new THREE.TorusGeometry(0.178, 0.022, 4, 24, Math.PI * 0.8), pale, 0, 0.15, -0.01, head);
    stripe.rotation.set(0, Math.PI / 2, 0);
    stripe.scale.set(1.03, 1.06, 1.04);
    for (const s of [-1, 1]) {
      const cup = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 14).rotateZ(Math.PI / 2), black, s * 0.17, 0.11, -0.005, head);
      void cup;
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10).rotateZ(Math.PI / 2), cloth, s * 0.18, 0.11, -0.005, head);
    }
    // The microphone arm (from the left ear cup to the mouth).
    const arm = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 5), black, 0.13, 0.07, 0.09, head);
    arm.rotation.set(0, 0.9, Math.PI / 2 - 0.25);
    mesh(new THREE.SphereGeometry(0.016, 8, 6), black, 0.06, 0.06, 0.15, head);
  }
  if (style.trackerStrap) {
    // The tracker strap: from the right shoulder to the left hip, with a small brass buckle.
    const tan = mat(0xb08a5a, { flat: false });
    const s2 = mesh(new THREE.TorusGeometry(0.21, 0.016, 4, 24, Math.PI * 1.15), tan, 0, 0.22, 0, chest);
    s2.rotation.set(0, Math.PI / 2, -0.6);
    s2.scale.set(1, 1.15, 0.78);
    mesh(rbox(0.04, 0.04, 0.015, 0.006), brass, -0.06, 0.3, 0.13, chest);
  }
  if (style.helmet) {
    // The bubble helmet: a clear glass sphere around the head, on a metal ring at the neck.
    const glass = new THREE.MeshStandardMaterial({ color: 0xd8ecff, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false });
    const bubble = mesh(new THREE.SphereGeometry(0.27, 24, 18), glass, 0, 0.14, 0.01, head);
    bubble.renderOrder = 2;
    // A soft highlight on the glass, so it reads as glass in the reflection.
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
    mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1.8, 0.3), shine, 0.12, 0.26, 0.21, head).renderOrder = 3;
    const ringMat = mat(0xb8bcc4, { metalness: 0.6, roughness: 0.35, flat: false });
    mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 28).rotateX(Math.PI / 2), ringMat, 0, -0.08, 0.0, head);
  }
  if (style.glasses) {
    // Thin black glasses: two round frames, a bridge, and arms back to the ears.
    const frame = mat(0x1a1416, { flat: false, roughness: 0.3, metalness: 0.4 });
    // Clear lenses: only a faint shine shows that there is glass.
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: 0.05, depthWrite: false });
    for (const s of [-1, 1]) {
      mesh(new THREE.TorusGeometry(0.038, 0.0035, 6, 24), frame, s * 0.058, 0.142, 0.165, head);
      mesh(new THREE.CircleGeometry(0.037, 20), glassMat, s * 0.058, 0.142, 0.164, head).renderOrder = 2;
      const armG = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.15, 4).rotateX(Math.PI / 2), frame, s * 0.152, 0.148, 0.085, head);
      armG.rotation.y = s * -0.12;
    }
    mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.045, 4).rotateZ(Math.PI / 2), frame, 0, 0.15, 0.17, head);
  }
  if (style.goggles) {
    // Goggles pushed up on the forehead.
    const band = mesh(new THREE.TorusGeometry(0.17, 0.011, 4, 28), mat(0x3a2a20), 0, 0.215, -0.005, head);
    band.rotation.x = Math.PI / 2 - 0.25;
    for (const s of [-1, 1]) {
      const g = group(head, s * 0.056, 0.255, 0.12);
      g.rotation.x = -1.0;
      mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 14), brass, 0, 0, 0, g);
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.032, 14), lens, 0, 0.002, 0, g);
    }
  }

  // Faces get no shadows on them: at this size, self-shadows show as dark stripes on the chin.
  head.traverse((o) => (o.userData.noReceive = true));

  const meshes: THREE.Mesh[] = [];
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
    stride: style.dress ? 0.45 : 1,
    browY: slimFace ? 0.188 : 0.195,
  };
}

/** Replace all materials with a hologram shader (for Bella's recording in the future). */
export function makeHologram(rig: BellaRig): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, strength: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vV;
      void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal);
      vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float time; uniform float strength; varying vec3 vN; varying vec3 vW; varying vec3 vV;
      void main(){ float f = pow(1.0-abs(dot(normalize(vN), vV)), 2.0);
        float scan = 0.6+0.4*sin(vW.y*90.0 - time*6.0);
        float flick = 0.85+0.15*sin(time*37.0)*sin(time*13.0);
        vec3 c = vec3(0.5,1.0,0.95)*(0.55+f*1.2)*scan*flick*strength;
        gl_FragColor = vec4(c, clamp((0.35+f*0.55)*strength, 0.0, 0.95)); }`,
  });
  for (const mm of rig.meshes) mm.material = m;
  return m;
}
