/**
 * Bella Venn: a stylized, hand-made character model built from simple shapes.
 * Her silhouette: long, glossy black hair with a straight fringe, thin glasses with clear lenses,
 * winged eyeliner and berry lips, a fitted black dress above the knee, black heeled boots,
 * and a black bag with a gold buckle on her right hip. She always wears black.
 * The same builder makes the other people, with their own style.
 */
import * as THREE from 'three';
import { mat, PALETTE } from '../world/Materials';
import { rbox, wobble, mesh, group } from '../world/Geo';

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
  /** A fitted dress above the knee in the suit color, over tights in the trousers color (Bella). */
  dress?: boolean;
  /** Lip color. Without it, the mouth is a plain dark line. */
  lips?: number;
  /** Winged eyeliner and lashes. */
  liner?: boolean;
  /** Freckles on the cheeks (default: yes). */
  freckles?: boolean;
  /** Heeled ankle boots. */
  heels?: boolean;
  /** Color of the bag on the hip (default: brown leather). */
  bag?: number;
  /** Width of the torso (1 = Bella). */
  build?: number;
  /** Total height scale (1 = Bella). */
  height?: number;
}

/** Bella Venn: always in black. A black dress, black tights, long black hair, thin black glasses. */
export const BELLA_STYLE: CharacterStyle = {
  skin: 0xf0c8a8,
  suit: 0x16161b,
  suitDark: 0x26262e,
  trousers: 0x18171c,
  hairColor: 0x0b0a0e,
  scarf: null,
  hair: 'long',
  glasses: true,
  dress: true,
  lips: 0xa4324a,
  liner: true,
  freckles: false,
  heels: true,
  bag: 0x1a1a1f,
  satchel: true,
  build: 0.9,
  height: 1.03,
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

export function buildBella(style: CharacterStyle = BELLA_STYLE): BellaRig {
  const skin = mat(style.skin, { flat: false, roughness: 0.75 });
  const skinDark = mat(new THREE.Color(style.skin).multiplyScalar(0.85).getHex(), { flat: false });
  const suit = mat(style.suit, { flat: false });
  const suitDark = mat(style.suitDark, { flat: false });
  const trousers = mat(style.trousers, { flat: false });
  const cream = mat(PALETTE.cream, { flat: false });
  const teal = mat(PALETTE.teal, { flat: false });
  const leather = mat(PALETTE.brown, { flat: false });
  const boot = mat(style.heels ? 0x121215 : PALETTE.darkBrown, { flat: false, roughness: style.heels ? 0.35 : 0.85 });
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
  mesh(rbox(0.32, 0.2, 0.22, 0.08), trousers, 0, 0, 0, hips);
  mesh(new THREE.TorusGeometry(0.165, 0.028, 6, 20).rotateX(Math.PI / 2).scale(1.05, 1, 0.8), style.dress ? suitDark : teal, 0, 0.09, 0, hips);
  if (style.dress) {
    // The skirt of the dress: from the waist to just above the knee, a little flared.
    // Fitted: it follows the hips and ends above the knee.
    const skirt = mesh(new THREE.CylinderGeometry(0.165, 0.2, 0.36, 20, 1, true), mat(style.suit, { flat: false, side: THREE.DoubleSide }), 0, -0.1, 0, hips);
    skirt.scale.set(1, 1, 0.8);
  }
  mesh(rbox(0.05, 0.05, 0.02, 0.01), brass, 0, 0.09, 0.135, hips);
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
  const torso = mesh(capsule(0.16, 0.26), suit, 0, 0.24, 0, chest);
  torso.scale.set(1.16 * (style.build ?? 1), 1, 0.8 * (1 + ((style.build ?? 1) - 1) * 0.8));
  if (!style.dress) {
    // A name patch, and a seam down the front of the suit.
    mesh(rbox(0.12, 0.08, 0.02, 0.01), mat(PALETTE.navy), 0.07, 0.34, 0.125, chest);
    mesh(new THREE.CircleGeometry(0.014, 8), mat(PALETTE.mutedYellow), 0.07, 0.34, 0.136, chest);
    mesh(rbox(0.012, 0.34, 0.01, 0.004), suitDark, -0.015, 0.22, 0.127, chest);
  } else {
    // A fitted waist: a narrow band where the dress meets the skirt.
    mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 20), suitDark, 0, 0.02, 0, chest).scale.set(1, 1, 0.78);
  }
  // Strap of the satchel.
  const strap = mesh(new THREE.TorusGeometry(0.21, 0.014, 4, 24, Math.PI * 1.15), bagMat, 0, 0.22, 0, chest);
  strap.rotation.set(0, Math.PI / 2, 0.6);
  strap.scale.set(1, 1.15, 0.75);
  strap.visible = !!style.satchel;
  // Scarf.
  const scarfMat = style.scarf !== null ? mat(style.scarf, { flat: false }) : suit;
  const scarf = mesh(new THREE.TorusGeometry(0.075, 0.035, 8, 16).rotateX(Math.PI / 2), scarfMat, 0, 0.47, 0.0, chest);
  scarf.scale.set(1.1, 1, 1);
  mesh(wobble(rbox(0.06, 0.13, 0.03, 0.015), 0.01, 2), scarfMat, 0.05, 0.4, 0.085, chest).rotation.z = 0.25;

  // Arms.
  const arm = (side: 1 | -1) => {
    const sh = group(chest, side * 0.2, 0.42, 0);
    mesh(new THREE.SphereGeometry(0.065, 10, 8), suit, 0, 0, 0, sh);
    mesh(capsule(0.052, 0.17), suit, 0, -0.12, 0, sh);
    mesh(new THREE.TorusGeometry(0.052, 0.02, 6, 12).rotateX(Math.PI / 2), style.dress ? suitDark : cream, 0, -0.22, 0, sh);
    const el = group(sh, 0, -0.25, 0);
    mesh(capsule(0.043, 0.17), skin, 0, -0.11, 0, el);
    if (!style.dress) mesh(new THREE.TorusGeometry(0.044, 0.012, 6, 12).rotateX(Math.PI / 2), side === 1 ? brass : teal, 0, -0.17, 0, el);
    const hand = mesh(new THREE.SphereGeometry(0.052, 10, 8), skin, 0, -0.25, 0.005, el);
    hand.scale.set(0.85, 1.1, 0.7).multiplyScalar(style.liner ? 0.78 : 1);
    mesh(new THREE.SphereGeometry(0.02, 6, 5), skin, side * -0.04, -0.23, 0.03, el);
    return { sh, el };
  };
  const L = arm(1);
  const R = arm(-1);

  // Legs.
  const leg = (side: 1 | -1) => {
    const hp = group(hips, side * 0.09, -0.05, 0);
    mesh(capsule(0.068, 0.26), trousers, 0, -0.19, 0, hp);
    const kn = group(hp, 0, -0.39, 0);
    mesh(capsule(0.058, 0.26), trousers, 0, -0.17, 0, kn);
    mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12).rotateX(Math.PI / 2), suitDark, 0, -0.27, 0, kn);
    if (style.heels) {
      // A slim ankle boot with a heel.
      mesh(rbox(0.1, 0.14, 0.2, 0.045), boot, 0, -0.34, 0.04, kn);
      mesh(rbox(0.04, 0.06, 0.04, 0.01), boot, 0, -0.41, -0.04, kn);
    } else mesh(wobble(rbox(0.12, 0.12, 0.22, 0.05), 0.01, side + 3), boot, 0, -0.36, 0.035, kn);
    return { hp, kn };
  };
  const LL = leg(1);
  const RL = leg(-1);

  // Neck and head.
  const neck = group(chest, 0, 0.5, 0);
  mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 10), skin, 0, 0.02, 0, neck);
  const head = group(neck, 0, 0.06, 0);
  const skull = mesh(new THREE.SphereGeometry(0.16, 20, 16), skin, 0, 0.13, 0, head);
  skull.scale.set(1, 1.04, 0.95);
  if (style.liner) {
    // One smooth oval face, a little narrower at the chin (no separate jaw, so no seam on the face).
    skull.scale.set(0.96, 1.1, 0.95);
  } else {
    // Jaw: a slightly softer chin.
    mesh(new THREE.SphereGeometry(0.11, 14, 10), skin, 0, 0.06, 0.035, head).scale.set(1.05, 0.8, 0.9);
  }
  // Ears.
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 8, 6), skinDark, s * 0.158, 0.12, -0.005, head).scale.set(0.6, 1, 0.8);
  // Eyes.
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const e = group(head, s * 0.058, 0.142, 0.138);
    const ball = mesh(new THREE.SphereGeometry(0.026, 12, 10), eye, 0, 0, 0, e);
    ball.scale.set(0.85, 1.15, 0.55);
    mesh(new THREE.SphereGeometry(0.007, 6, 5), white, 0.008, 0.01, 0.012, e);
    if (style.liner) {
      // Winged eyeliner: a dark line over the eye and a small flick at the outer corner.
      const liner = mat(0x0a0a0c, { flat: false, roughness: 0.5 });
      mesh(rbox(0.05, 0.008, 0.012, 0.003), liner, 0, 0.026, 0.008, e);
      const wing = mesh(rbox(0.022, 0.006, 0.01, 0.002), liner, s * 0.029, 0.031, 0.004, e);
      wing.rotation.z = s * 0.5;
    }
    eyes.push(e);
  }
  // Eyebrows.
  const brow = (s: number) => {
    const b = group(head, s * 0.06, 0.195, 0.143);
    mesh(rbox(0.058, 0.014, 0.012, 0.005), style.hair === 'long' ? hair : mat(0x5a2418), 0, 0, 0, b);
    b.rotation.z = s * -0.08;
    return b;
  };
  const browL = brow(1);
  const browR = brow(-1);
  // Nose.
  const nose = mesh(new THREE.SphereGeometry(style.liner ? 0.014 : 0.02, 8, 6), skinDark, 0, 0.105, 0.158, head);
  nose.scale.set(1, style.liner ? 1.2 : 0.9, 1.1);
  // Cheeks and freckles.
  for (const s of [-1, 1]) {
    // Blush: soft and small with make-up, a round cartoon spot without it.
    if (style.liner) mesh(new THREE.SphereGeometry(0.016, 8, 6), softBlush, s * 0.088, 0.09, 0.128, head).scale.set(1.2, 0.5, 0.3);
    else mesh(new THREE.SphereGeometry(0.022, 8, 6), blush, s * 0.092, 0.085, 0.125, head).scale.set(1, 0.6, 0.3);
    if (style.freckles !== false) for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.004, 4, 3), skinDark, s * (0.07 + i * 0.012), 0.11 - (i % 2) * 0.008, 0.143, head);
  }
  // Mouth: smile, flat and open shapes.
  const lipMat = mat(style.lips ?? 0x7a3a2a, { flat: false, roughness: style.lips ? 0.35 : 0.85 });
  const mouthSmile = mesh(new THREE.TorusGeometry(0.028, style.lips ? 0.008 : 0.006, 5, 12, Math.PI), lipMat, 0, 0.068, 0.148, head);
  mouthSmile.rotation.z = Math.PI;
  const mouthFlat = mesh(rbox(0.05, style.lips ? 0.012 : 0.008, 0.008, 0.004), lipMat, 0, 0.058, 0.152, head);
  const mouthOpen = mesh(new THREE.SphereGeometry(0.02, 10, 8), mat(0x4a1a14), 0, 0.055, 0.145, head);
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
    const cap = mesh(new THREE.SphereGeometry(0.174, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.14, -0.01, head);
    cap.scale.set(1.05, 1.06, 1.04);
    cap.rotation.x = -0.35;
    // Bangs: a straight, blunt fringe across the forehead, cut just above the eyebrows.
    // A shell over the top of the head that ends in a straight line at the eyebrows, all around the front.
    const bangs = mesh(new THREE.SphereGeometry(0.168, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), hair, 0, 0.13, 0.004, head);
    bangs.scale.set(1.05, 1.06, 1.04);
    for (const s of [-1, 1]) {
      const lock = mesh(capsule(0.038, 0.26), hair, s * 0.15, 0.03, 0.03, head);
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
