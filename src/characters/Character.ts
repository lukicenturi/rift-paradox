/**
 * Shared character animation, and a simple crew member (Dosh, Rourke).
 * The animator moves one rig: breath, walk, arm poses, head look, blinks and the face.
 */
import * as THREE from 'three';
import { buildBella, type CharacterStyle, type BellaRig } from './BellaModel';
import type { CircleCollider } from '../world/Colliders';
import type { WorldContext } from '../state/Causality';

export type Emotion = 'neutral' | 'smile' | 'raise' | 'frown' | 'sad' | 'surprise' | 'smirk';
export type Pose = 'idle' | 'work' | 'gesture' | 'hips' | 'arms' | 'wave' | 'hug' | 'point';

interface ArmTarget {
  sx: number; // shoulder rotation x (forward)
  sz: number; // shoulder rotation z (out)
  ex: number; // elbow rotation x
}

const POSES: Record<Pose, { l: ArmTarget; r: ArmTarget }> = {
  idle: { l: { sx: 0.05, sz: 0.12, ex: -0.2 }, r: { sx: 0.05, sz: -0.12, ex: -0.2 } },
  work: { l: { sx: -1.1, sz: 0.2, ex: -0.8 }, r: { sx: -1.2, sz: -0.15, ex: -0.6 } },
  gesture: { l: { sx: 0.05, sz: 0.15, ex: -0.25 }, r: { sx: -0.7, sz: -0.3, ex: -1.3 } },
  hips: { l: { sx: 0.2, sz: 0.7, ex: -1.6 }, r: { sx: 0.2, sz: -0.7, ex: -1.6 } },
  arms: { l: { sx: -0.5, sz: 0.25, ex: -2.0 }, r: { sx: -0.6, sz: -0.25, ex: -1.9 } },
  wave: { l: { sx: 0.05, sz: 0.12, ex: -0.2 }, r: { sx: -0.3, sz: -2.4, ex: -0.6 } },
  hug: { l: { sx: -0.9, sz: 0.5, ex: -1.9 }, r: { sx: -0.9, sz: -0.5, ex: -1.9 } },
  point: { l: { sx: 0.05, sz: 0.12, ex: -0.2 }, r: { sx: -1.4, sz: -0.1, ex: -0.1 } },
};

export function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + wrap(b - a) * t;
}

/** Animation state for one rig. */
export class RigAnimator {
  emotion: Emotion = 'neutral';
  talking = 0;
  engaged = false;
  private walkPhase = 0;
  private blinkT = 2;
  private blink = 0;
  private headYaw = 0;
  private headPitch = 0;
  private bodyTurn = 0;
  private gestureT = 0;

  constructor(readonly rig: BellaRig) {}

  update(dt: number, time: number, pose: Pose, look: boolean, camera: THREE.Camera, walking: boolean, facing: number): void {
    const r = this.rig;
    const k = Math.min(1, dt * 6);
    // Body yaw: turn to face the player while engaged.
    const toCam = Math.atan2(camera.position.x - r.root.position.x, camera.position.z - r.root.position.z);
    const targetTurn = this.engaged ? wrap(toCam - facing) : 0;
    this.bodyTurn += (targetTurn - this.bodyTurn) * Math.min(1, dt * 3);
    const yaw = facing + this.bodyTurn;
    r.body.rotation.y = yaw;

    // Breath and idle sway.
    const breath = Math.sin(time * 1.6);
    r.chest.scale.set(1 + breath * 0.012, 1 + breath * 0.018, 1 + breath * 0.012);
    r.hips.position.y = 0.84 + (walking ? Math.abs(Math.sin(this.walkPhase)) * 0.035 : 0);
    r.chest.rotation.z = Math.sin(time * 0.7) * 0.02;

    // Legs.
    if (walking) this.walkPhase += dt * 7.5;
    // Short steps in a tight long dress (stride < 1).
    const sw = walking ? Math.sin(this.walkPhase) * 0.55 * r.stride : 0;
    r.hipL.rotation.x = sw;
    r.hipR.rotation.x = -sw;
    r.kneeL.rotation.x = walking ? Math.max(0, -Math.sin(this.walkPhase + 0.6)) * 0.9 * r.stride : 0;
    r.kneeR.rotation.x = walking ? Math.max(0, Math.sin(this.walkPhase + 0.6)) * 0.9 * r.stride : 0;

    // Arms.
    const p = POSES[pose];
    const workWiggle = pose === 'work' ? Math.sin(time * 3.1) * 0.15 : 0;
    this.gestureT += dt;
    const gest = pose === 'gesture' ? Math.sin(this.gestureT * 2.2) * 0.25 * (0.4 + this.talking) : 0;
    const wave = pose === 'wave' ? Math.sin(time * 9) * 0.35 : 0;
    const swing = walking ? Math.sin(this.walkPhase) * 0.45 : 0;
    r.shoulderL.rotation.x += (p.l.sx - swing + workWiggle - r.shoulderL.rotation.x) * k;
    r.shoulderL.rotation.z += (p.l.sz - r.shoulderL.rotation.z) * k;
    r.elbowL.rotation.x += (p.l.ex - r.elbowL.rotation.x) * k;
    r.shoulderR.rotation.x += (p.r.sx + swing - workWiggle * 0.7 + gest - r.shoulderR.rotation.x) * k;
    r.shoulderR.rotation.z += (p.r.sz + wave - r.shoulderR.rotation.z) * k;
    r.elbowR.rotation.x += (p.r.ex + gest * 0.5 - r.elbowR.rotation.x) * k;

    // Head: look at the player if near, else look at the work.
    let hy = 0;
    let hp = pose === 'work' ? 0.35 : 0.0;
    if (look) {
      const head = r.head.getWorldPosition(new THREE.Vector3());
      const dx = camera.position.x - head.x;
      const dz = camera.position.z - head.z;
      const rel = wrap(Math.atan2(dx, dz) - yaw);
      if (Math.abs(rel) < 1.9) {
        hy = THREE.MathUtils.clamp(rel, -1.1, 1.1);
        hp = THREE.MathUtils.clamp(-Math.atan2(camera.position.y - head.y - 0.1, Math.hypot(dx, dz)), -0.5, 0.5);
      }
    }
    this.headYaw += (hy - this.headYaw) * Math.min(1, dt * 4);
    this.headPitch += (hp - this.headPitch) * Math.min(1, dt * 4);
    r.neck.rotation.y = this.headYaw * 0.4;
    r.head.rotation.y = this.headYaw * 0.6;
    r.head.rotation.x = this.headPitch;
    r.head.rotation.z = Math.sin(time * 0.9) * 0.03 + (this.emotion === 'raise' ? 0.08 : 0);

    // Blink.
    this.blinkT -= dt;
    if (this.blinkT < 0) {
      this.blink = 1;
      this.blinkT = 2 + Math.random() * 3.5;
    }
    this.blink = Math.max(0, this.blink - dt * 8);
    const em = this.emotion;
    const eyeY = this.blink > 0.5 ? 0.12 : em === 'smile' ? 0.75 : em === 'surprise' ? 1.25 : 1;
    for (const e of r.eyes) e.scale.y += (eyeY - e.scale.y) * Math.min(1, dt * 20);

    // Brows and mouth by emotion.
    const browUp = { neutral: 0, smile: 0.004, raise: 0.012, frown: -0.008, sad: 0.006, surprise: 0.016, smirk: 0.004 }[em];
    const browTilt = { neutral: 0, smile: 0, raise: 0, frown: -0.3, sad: 0.35, surprise: 0, smirk: 0 }[em];
    r.browL.position.y += (r.browY + browUp + (em === 'raise' || em === 'smirk' ? 0.008 : 0) - r.browL.position.y) * k;
    r.browR.position.y += (r.browY + browUp - r.browR.position.y) * k;
    r.browL.rotation.z += (-0.08 - browTilt - r.browL.rotation.z) * k;
    r.browR.rotation.z += (0.08 + browTilt - r.browR.rotation.z) * k;
    const smiling = em === 'smile' || em === 'smirk';
    // Sculpted lips: one mouth at a time, so that two sets of lips never show together.
    const still = r.lips ? 0.05 : 0.2;
    r.mouthSmile.visible = smiling && this.talking < still;
    r.mouthFlat.visible = !smiling && this.talking < still;
    if (r.lips) {
      r.mouthSmile.rotation.z = em === 'smirk' ? -0.06 : 0;
    } else {
      r.mouthSmile.rotation.z = em === 'smirk' ? Math.PI - 0.25 : Math.PI;
      r.mouthFlat.rotation.z = em === 'sad' || em === 'frown' ? 0.12 : 0;
    }
    const open = this.talking > 0.05 ? (0.3 + 0.7 * Math.abs(Math.sin(time * 15) * Math.sin(time * 6.3))) * this.talking : 0;
    r.mouthOpen.visible = r.lips ? this.talking >= still : open > 0.05;
    if (r.setMouthOpen) r.setMouthOpen(open);
    else r.mouthOpen.scale.set(1.2, 0.2 + open * 1.0, 0.4);
  }
}

/** Something the dialogue system can talk to: it has a head, a face and a pose. */
export interface Speaker {
  anim: RigAnimator;
  pose: Pose;
  headPosition(out?: THREE.Vector3): THREE.Vector3;
}

/** A crew member who stays at one spot in the past (Dosh, Rourke). */
export class CrewMember implements Speaker {
  readonly rig: BellaRig;
  readonly anim: RigAnimator;
  readonly collider: CircleCollider;
  pose: Pose;
  visible = false;

  constructor(
    scene: THREE.Scene,
    style: CharacterStyle,
    readonly x: number,
    readonly z: number,
    readonly facing: number,
    readonly idlePose: Pose,
    /** The crew member is in the scene in this context (for example only in the past). */
    readonly present: (c: WorldContext) => boolean,
  ) {
    this.rig = buildBella(style);
    this.anim = new RigAnimator(this.rig);
    this.rig.root.position.set(x, 0, z);
    scene.add(this.rig.root);
    this.pose = idlePose;
    this.collider = { kind: 'circle', x, z, r: 0.4, active: (c) => present(c) };
  }

  headPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.x, 1.62 * (this.rig.root.scale.y || 1), this.z);
  }

  update(dt: number, time: number, ctx: WorldContext, camera: THREE.Camera): void {
    this.visible = this.present(ctx);
    this.rig.root.visible = this.visible;
    if (!this.visible) return;
    const near = camera.position.distanceTo(this.headPosition()) < 5;
    this.anim.update(dt, time, this.anim.engaged ? this.pose : this.idlePose, this.anim.engaged || near, camera, false, this.facing);
  }
}
