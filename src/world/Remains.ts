/**
 * The chair at the shield console in the control room.
 * In the present (2914), whoever held the shield on the last night is still in it:
 * Bella in the first history, Dosh when the Wren's cell went into the Keeper,
 * and the player when the Lantern's core went in (they stayed to start it, and gave it the tracker's cell).
 * The look is calm and respectful: a dusty skeleton in faded clothes, not horror.
 */
import * as THREE from 'three';
import type { BuildContext } from './Layout';
import type { WorldContext } from '../state/Causality';
import { mat } from './Materials';
import { rbox, mesh, group, labelPlane } from './Geo';
import { buildTrackerModel } from './TrackerModel';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The chair in front of the console (the operator's side), a little to the left of centre. */
export const CHAIR = { x: 3.2, z: -13.3, yaw: 0.3 };
export const REMAINS_POS = V(CHAIR.x, 1.0, CHAIR.z);

/** Who sits in the chair in this context. */
export function remainsOf(c: WorldContext): 'bella' | 'dosh' | 'you' | 'none' {
  if (c.timeline !== 'present') return 'none';
  if (c.d.doshStayed) return 'dosh';
  if (c.d.youStayed) return 'you';
  if (!c.d.bellaSurvived) return 'bella';
  return 'none';
}

const bone = mat(0xd9ceb6, { roughness: 0.95 });
const dark = mat(0x1a1612, { roughness: 1 });

/** A cylinder from a to b (a bone or a sleeve). */
function limb(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): void {
  const d = b.clone().sub(a);
  const c = mesh(new THREE.CylinderGeometry(r * 0.9, r, d.length(), 8), m, 0, 0, 0, parent);
  c.position.copy(a).add(b).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

interface Outfit {
  coat: number;
  trousers: number;
  scarf: number | null;
  cap: number | null;
  goggles: boolean;
  /** Bella's two red hair ties and pink ball earrings. */
  bellaThings?: boolean;
  build: number;
  /** The player's brown radio cap (with ear cups), and the tan tracker strap across the chest. */
  commCap?: number;
  strap?: boolean;
}

/** A seated, slumped skeleton in faded clothes. It faces -z (the desk). One hand rests on the console. */
function figure(o: Outfit): THREE.Group {
  const g = new THREE.Group();
  const fade = (hex: number) => new THREE.Color(hex).lerp(new THREE.Color(0x8a8478), 0.45).getHex();
  const coat = mat(fade(o.coat), { roughness: 1 });
  const trousers = mat(fade(o.trousers), { roughness: 1 });
  const w = o.build;
  // Legs: thighs on the seat, shins down, old boots.
  for (const s of [-1, 1]) {
    limb(g, V(s * 0.1 * w, 0.58, 0.05), V(s * 0.12 * w, 0.58, -0.36), 0.075 * w, trousers);
    limb(g, V(s * 0.12 * w, 0.58, -0.36), V(s * 0.13 * w, 0.1, -0.42), 0.06 * w, trousers);
    mesh(rbox(0.12 * w, 0.1, 0.24, 0.03), dark, s * 0.13 * w, 0.05, -0.48, g);
  }
  // The torso leans forward over the desk.
  const torso = group(g, 0, 0.62, 0.05);
  torso.rotation.x = -0.72;
  torso.rotation.z = -0.08;
  mesh(rbox(0.34 * w, 0.16, 0.22, 0.06), coat, 0, 0.02, 0, torso);
  mesh(rbox(0.38 * w, 0.42, 0.22, 0.1), coat, 0, 0.28, 0, torso);
  // Shoulders and a collar, so the coat reads as a body.
  mesh(rbox(0.46 * w, 0.12, 0.2, 0.06), coat, 0, 0.47, 0, torso);
  mesh(new THREE.TorusGeometry(0.085, 0.03, 6, 14).rotateX(Math.PI / 2), coat, 0, 0.54, 0, torso);
  mesh(rbox(0.3 * w, 0.06, 0.2, 0.03), coat, 0, 0.53, 0, torso);
  // The neck bones and the skull, which hangs forward.
  limb(torso, V(0, 0.53, 0), V(0, 0.64, -0.04), 0.025, bone);
  const head = group(torso, 0, 0.7, -0.07);
  head.rotation.x = 0.35;
  head.rotation.z = 0.55;
  mesh(new THREE.SphereGeometry(0.11, 16, 12).scale(0.88, 1, 1.05), bone, 0, 0, 0, head);
  mesh(rbox(0.13, 0.05, 0.1, 0.02), bone, 0, -0.09, -0.04, head);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.026, 8, 6), dark, s * 0.038, 0.005, -0.095, head);
  mesh(new THREE.SphereGeometry(0.014, 6, 4), dark, 0, -0.04, -0.105, head);
  if (o.cap !== null) {
    mesh(new THREE.SphereGeometry(0.118, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(fade(o.cap), { roughness: 1 }), 0, 0.02, 0, head);
    mesh(rbox(0.16, 0.015, 0.1, 0.005), mat(fade(o.cap), { roughness: 1 }), 0, 0.03, -0.12, head);
  }
  if (o.commCap !== undefined) {
    // The radio cap is still on the skull: the cloth is faded, the black ear cups are not.
    const cloth = mat(new THREE.Color(o.commCap).lerp(new THREE.Color(0x8a8478), 0.3).getHex(), { roughness: 1 });
    const black = mat(0x26262a, { roughness: 0.7 });
    const dome = mesh(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), cloth, 0, 0.02, 0.005, head);
    dome.rotation.x = -0.2;
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 12).rotateZ(Math.PI / 2), black, s * 0.112, -0.005, 0.0, head);
    const arm = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 4), black, 0.09, -0.03, -0.06, head);
    arm.rotation.set(0, -0.9, Math.PI / 2 - 0.25);
  }
  if (o.strap) {
    const tan = mat(new THREE.Color(0xb08a5a).lerp(new THREE.Color(0x8a8478), 0.35).getHex(), { roughness: 1 });
    const s = mesh(new THREE.TorusGeometry(0.2 * o.build, 0.014, 4, 20, Math.PI * 1.1), tan, 0, 0.28, 0, torso);
    s.rotation.set(0, Math.PI / 2, -0.6);
    s.scale.set(1, 1.1, 0.62);
  }
  if (o.bellaThings) {
    // Her two red hair ties are still on the skull, faded. One pink earring is still there; the other lies in the dust.
    const tie = mat(0xa8503c, { roughness: 0.8 });
    const pink = mat(0xc070a0, { roughness: 0.5 });
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.022, 0.009, 6, 12), tie, s * 0.075, 0.075, 0.02, head).rotation.y = s * 0.6;
    mesh(new THREE.SphereGeometry(0.014, 10, 8), pink, 0.1, -0.04, -0.01, head);
    mesh(new THREE.SphereGeometry(0.014, 10, 8), pink, 0.25, 0.007, -0.45, g);
  }
  if (o.goggles) {
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 14), mat(0x8a6a3a, { metalness: 0.6, roughness: 0.5 }), s * 0.045, 0.075, -0.075, head).rotation.x = -0.9;
    mesh(new THREE.TorusGeometry(0.112, 0.01, 4, 20).rotateX(Math.PI / 2), dark, 0, 0.06, 0, head);
  }
  if (o.scarf !== null) mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 16).rotateX(Math.PI / 2), mat(fade(o.scarf), { roughness: 1 }), 0, 0.55, -0.02, torso);
  // The right arm reaches the console. The left arm hangs down.
  const sR = V(0.22 * w, 0.48, -0.02);
  const eR = V(0.3 * w, 0.62, -0.22);
  limb(torso, sR, eR, 0.06 * w, coat);
  const hand = V(0.05 * w, 0.78, -0.5);
  limb(torso, eR, hand, 0.022, bone);
  limb(torso, eR.clone().add(V(0.03, 0, 0)), hand.clone().add(V(0.03, 0, 0)), 0.018, bone);
  for (let i = 0; i < 4; i++) limb(torso, hand, hand.clone().add(V(-0.03 + i * 0.02, -0.02, -0.08)), 0.008, bone);
  const sL = V(-0.22 * w, 0.48, -0.02);
  const eL = V(-0.26 * w, 0.18, 0.02);
  limb(torso, sL, eL, 0.06 * w, coat);
  limb(torso, eL, V(-0.25 * w, -0.08, 0.0), 0.02, bone);
  return g;
}

export function buildRemains(bc: BuildContext): void {
  const P = bc.props;
  // The chair, in every time (worn in the present).
  const chair = group(bc.scene, CHAIR.x, 0, CHAIR.z);
  chair.rotation.y = CHAIR.yaw;
  const frame = mat(0x2a2f3a, { roughness: 0.6, metalness: 0.5 });
  const pad = mat(0x4a3a40, { roughness: 0.9 });
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8), frame, 0, 0.23, 0, chair);
  mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 5), frame, 0, 0.03, 0, chair);
  mesh(rbox(0.52, 0.08, 0.5, 0.03), pad, 0, 0.5, 0, chair);
  mesh(rbox(0.5, 0.6, 0.07, 0.03), pad, 0, 0.85, 0.24, chair).rotation.x = 0.12;
  bc.col.circle(CHAIR.x, CHAIR.z, 0.42);

  // The figure in the chair (present only).
  const bella = figure({ coat: 0x1c1c22, trousers: 0x141418, scarf: null, cap: null, goggles: false, bellaThings: true, build: 1 });
  const dosh = figure({ coat: 0x4f8a8b, trousers: 0x4a3a2c, scarf: null, cap: 0xc89a3c, goggles: false, build: 1.25 });
  // The player: the same pale flight suit, brown radio cap and tracker strap as in the lander's window.
  const you = figure({ coat: 0xd9d4c6, trousers: 0xcfc9ba, scarf: 0x4a505a, cap: null, goggles: false, build: 1.05, commCap: 0x5a3e2c, strap: true });
  for (const f of [bella, dosh, you]) {
    f.position.set(CHAIR.x, 0, CHAIR.z);
    f.rotation.y = CHAIR.yaw;
  }
  P.prop('remains', { bella, dosh, you }, (c) => (remainsOf(c) === 'none' ? '' : remainsOf(c)), REMAINS_POS.clone());

  // On the desk: her badge and her mug (Bella), or his badge (Dosh).
  const deskY = 1.12;
  const badge = (lines: string[]) => {
    const b = labelPlane(lines, 0.16, 0.1, { bg: '#d8ccb0', color: '#3a2c20', font: 60 });
    b.rotation.x = -Math.PI / 2;
    b.rotation.z = 0.3;
    b.position.set(3.95, deskY, -14.1);
    return b;
  };
  const bellaDesk = new THREE.Group();
  bellaDesk.add(badge(['B. VENN', 'ENGINEER']));
  const mug = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 12), mat(0xc8b090, { roughness: 0.8 }), 2.5, deskY + 0.05, -14.6, bellaDesk);
  mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 10, Math.PI * 1.4), mat(0xc8b090), 2.55, deskY + 0.05, -14.6, bellaDesk).rotation.y = Math.PI / 2;
  void mug;
  const doshDesk = new THREE.Group();
  doshDesk.add(badge(['D. OKAFOR', 'MECHANIC']));
  // Your desk: the dead tracker, its screen black, and the office badge.
  const youDesk = new THREE.Group();
  // The same tracker, lying on its back: the screen is black, the antenna tip is dark.
  const tracker = group(youDesk, 3.65, deskY + 0.02, -14.05);
  tracker.rotation.y = -0.4;
  const dead = buildTrackerModel(mat(0x07080a, { roughness: 0.2 }), mat(0x3a2a24)).group;
  dead.rotation.x = -Math.PI / 2;
  tracker.add(dead);
  // The bubble helmet, set down on the desk: the glass is dusty, the neck ring is dull.
  const helmet = group(youDesk, 2.75, deskY, -14.35);
  mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24).rotateX(Math.PI / 2), mat(0x8a8e94, { metalness: 0.5, roughness: 0.6 }), 0, 0.03, 0, helmet);
  const dusty = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.6, transparent: true, opacity: 0.35, depthWrite: false });
  mesh(new THREE.SphereGeometry(0.25, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), dusty, 0, 0.06, 0, helmet).renderOrder = 2;
  const b = badge(['CONTINUITY OFFICE', 'ASSIGNMENT 7']);
  b.position.x = 4.15;
  youDesk.add(b);
  bc.scene.add(bellaDesk, doshDesk, youDesk);
  P.animators.push((_dt, _t, ctxOf, t) => {
    const c = ctxOf(t);
    const who = remainsOf(c);
    bellaDesk.visible = who === 'bella';
    doshDesk.visible = who === 'dosh';
    youDesk.visible = who === 'you';
  });
}
