/**
 * The protagonist's own body. The first-person camera never shows it: it is visible only while a mirror renders,
 * so that the player can see who they are (and know the flight suit and the radio cap again, later, in the chair).
 */
import * as THREE from 'three';
import { buildBella, PLAYER_STYLE, type BellaRig } from '../characters/BellaModel';
import { RigAnimator } from '../characters/Character';
import type { Player } from './Player';
import { mat } from '../world/Materials';
import { buildTrackerModel } from '../world/TrackerModel';

export class PlayerBody {
  readonly rig: BellaRig;
  private anim: RigAnimator;
  private device: THREE.Group;

  constructor(scene: THREE.Scene) {
    this.rig = buildBella(PLAYER_STYLE);
    this.anim = new RigAnimator(this.rig);
    this.rig.root.visible = false;
    for (const m of this.rig.meshes) m.castShadow = false;
    // The tracker in the right hand (shown while it is up).
    this.device = buildTrackerModel(mat(0x2a8a6a, { emissive: 0x2a8a6a, emissiveIntensity: 0.8 })).group;
    this.device.position.set(0, -0.3, 0.06);
    this.device.rotation.x = -1.2;
    this.rig.elbowR.add(this.device);
    scene.add(this.rig.root);
  }

  /** Follow the player. trackerUp: 0..1, how far the tracker is raised. */
  update(dt: number, time: number, p: Player, camera: THREE.Camera, trackerUp: number): void {
    const r = this.rig;
    r.root.position.set(p.position.x, p.position.y, p.position.z);
    const walking = Math.hypot(p.vel.x, p.vel.y) > 0.5 && !p.airborne;
    // The rig faces +z when its yaw is 0; the player looks to -z when theirs is 0.
    this.anim.update(dt, time, 'idle', false, camera, walking, p.yaw + Math.PI);
    // Head: follow the look up and down.
    r.head.rotation.x = -p.pitch * 0.55;
    r.neck.rotation.x = -p.pitch * 0.25;
    // Crouch: hips down, thighs forward, knees bent.
    const c = p.crouch;
    if (c > 0.01) {
      r.hips.position.y -= 0.36 * c;
      r.hipL.rotation.x = r.hipL.rotation.x * (1 - c) - 1.25 * c;
      r.hipR.rotation.x = r.hipR.rotation.x * (1 - c) - 1.25 * c;
      r.kneeL.rotation.x = r.kneeL.rotation.x * (1 - c) + 1.9 * c;
      r.kneeR.rotation.x = r.kneeR.rotation.x * (1 - c) + 1.9 * c;
      r.chest.rotation.x = 0.25 * c;
    } else r.chest.rotation.x = 0;
    // In the air: knees up a little.
    if (p.airborne) {
      r.kneeL.rotation.x = Math.max(r.kneeL.rotation.x, 0.6);
      r.kneeR.rotation.x = Math.max(r.kneeR.rotation.x, 0.4);
    }
    // The tracker: the right forearm comes up in front of the chest.
    const t = trackerUp;
    r.shoulderR.rotation.x = r.shoulderR.rotation.x * (1 - t) - 0.9 * t;
    r.elbowR.rotation.x = r.elbowR.rotation.x * (1 - t) - 0.9 * t;
    this.device.visible = t > 0.2;
  }

  /** Make the body visible only while fn runs (a mirror renders inside it). */
  during(fn: () => void): void {
    this.rig.root.visible = true;
    try {
      fn();
    } finally {
      this.rig.root.visible = false;
    }
  }
}
