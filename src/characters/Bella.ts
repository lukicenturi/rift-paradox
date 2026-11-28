/**
 * Bella's behaviour: where she is, how she moves and how her face reacts.
 * Her state comes from CharacterState (which reads the causal model).
 * A second rig plays her hologram recording in the future.
 */
import * as THREE from 'three';
import { buildBella, makeHologram, type BellaRig } from './BellaModel';
import { GlbBody, loadBellaGlb } from './BellaGlb';
import { RigAnimator, lerpAngle, type Emotion, type Pose, type Speaker } from './Character';
import { BELLA_SPOTS, bellaState, type BellaSpot } from '../state/CharacterState';
import type { WorldContext } from '../state/Causality';
import type { CircleCollider } from '../world/Colliders';

export type { Emotion, Pose };

const WORKSHOP_DOOR: [number, number][] = [
  [-5.1, 0.8],
  [-5.1, -3.6],
];

/** The hologram stands on the projector near the Lantern. */
export const HOLO_POS = new THREE.Vector3(-4.8, 0.52, -8.0);

/** Hide every mesh of a shape-built rig for good (its own materials become invisible). */
function hideRig(rig: BellaRig): void {
  for (const m of rig.meshes) {
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    m.material = hidden;
    m.castShadow = false;
  }
}

function inWorkshop(x: number, z: number): boolean {
  return x < -3 && z < -2;
}

export class Bella implements Speaker {
  readonly rig: BellaRig;
  readonly holo: BellaRig;
  readonly anim: RigAnimator;
  readonly holoAnim: RigAnimator;
  private holoMat: THREE.ShaderMaterial;
  readonly collider: CircleCollider;
  readonly position = new THREE.Vector3();
  private facing = 0;
  private spot: BellaSpot | null = null;
  private path: [number, number][] = [];
  private walking = false;
  pose: Pose = 'work';
  visibleLive = false;
  /** The hologram as a speaker (for the recording). */
  readonly holoSpeaker: Speaker;
  /** Her body from the model file, once it has loaded (the shape-built body hides then). */
  private glb: GlbBody | null = null;
  private holoGlb: GlbBody | null = null;

  constructor(scene: THREE.Scene) {
    this.rig = buildBella();
    this.anim = new RigAnimator(this.rig);
    scene.add(this.rig.root);
    this.holo = buildBella();
    this.holoAnim = new RigAnimator(this.holo);
    this.holoMat = makeHologram(this.holo);
    scene.add(this.holo.root);
    this.collider = { kind: 'circle', x: 0, z: 0, r: 0.35, active: (c) => c.timeline === 'past' };
    const self = this;
    this.holoSpeaker = {
      anim: this.holoAnim,
      get pose() {
        return 'gesture' as Pose;
      },
      set pose(_p: Pose) {},
      headPosition: (out = new THREE.Vector3()) => self.holoPosition(out),
    };
    loadBellaGlb()
      .then((gltf) => {
        this.glb = new GlbBody(gltf, this.rig);
        this.rig.body.add(this.glb.root);
        // Hide the shape-built body by its materials: the animator turns the mouth shapes on and off every
        // frame (mesh.visible), so hiding the meshes is not enough.
        hideRig(this.rig);
        // The hologram: the same body in one glowing color (a plain material works with the skeleton).
        const glow = new THREE.MeshBasicMaterial({ color: 0x7ff6e6, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
        this.holoGlb = new GlbBody(gltf, this.holo, glow);
        this.holo.body.add(this.holoGlb.root);
        hideRig(this.holo);
      })
      .catch((e) => console.warn('Bella model did not load; the shape-built body stays.', e));
  }

  // Short forms used by the game.
  get engaged(): boolean {
    return this.anim.engaged;
  }
  set engaged(v: boolean) {
    this.anim.engaged = v;
  }
  get talking(): number {
    return this.anim.talking;
  }
  set talking(v: number) {
    this.anim.talking = v;
  }
  get emotion(): Emotion {
    return this.anim.emotion;
  }
  set emotion(v: Emotion) {
    this.anim.emotion = v;
  }
  get holoEngaged(): boolean {
    return this.holoAnim.engaged;
  }
  set holoEngaged(v: boolean) {
    this.holoAnim.engaged = v;
  }
  get holoTalking(): number {
    return this.holoAnim.talking;
  }
  set holoTalking(v: number) {
    this.holoAnim.talking = v;
  }

  /** The point of her head (for the camera and the interaction system). */
  headPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.position.x, 1.62, this.position.z);
  }

  holoPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(HOLO_POS.x, HOLO_POS.y + 1.62, HOLO_POS.z);
  }

  /** Place her at once (for restart and load). */
  reset(ctx: WorldContext): void {
    const s = bellaState(ctx);
    const p = BELLA_SPOTS[s.spot];
    this.spot = s.spot;
    this.path = [];
    this.position.set(p.x, 0, p.z);
    this.facing = p.face;
    this.walking = false;
  }

  get isWalking(): boolean {
    return this.walking;
  }

  update(dt: number, time: number, pastCtx: WorldContext, futureCtx: WorldContext, shown: 'past' | 'present' | 'future', camera: THREE.Camera): void {
    const st = bellaState(pastCtx);
    // A new spot: walk there.
    if (st.spot !== this.spot) {
      const p = BELLA_SPOTS[st.spot];
      if (this.spot === null) {
        this.position.set(p.x, 0, p.z);
        this.facing = p.face;
      } else {
        this.path = [];
        const fromW = inWorkshop(this.position.x, this.position.z);
        const toW = inWorkshop(p.x, p.z);
        if (fromW !== toW) this.path.push(...(fromW ? [...WORKSHOP_DOOR].reverse() : WORKSHOP_DOOR));
        this.path.push([p.x, p.z]);
      }
      this.spot = st.spot;
    }
    this.walking = false;
    if (this.path.length && !this.engaged) {
      const [tx, tz] = this.path[0];
      const dx = tx - this.position.x;
      const dz = tz - this.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.05) {
        this.path.shift();
      } else {
        const step = Math.min(d, 1.25 * dt);
        this.position.x += (dx / d) * step;
        this.position.z += (dz / d) * step;
        this.facing = lerpAngle(this.facing, Math.atan2(dx, dz), Math.min(1, dt * 8));
        this.walking = true;
      }
      if (!this.path.length && this.spot) this.facing = lerpAngle(this.facing, BELLA_SPOTS[this.spot].face, 1);
    } else if (!this.engaged && this.spot) {
      this.facing = lerpAngle(this.facing, BELLA_SPOTS[this.spot].face, Math.min(1, dt * 2));
    }
    this.collider.x = this.position.x;
    this.collider.z = this.position.z;

    this.visibleLive = shown === 'past';
    this.rig.root.visible = this.visibleLive;
    this.rig.root.position.copy(this.position);

    // The default pose depends on where she is and what she does.
    let pose: Pose = this.pose;
    if (!this.engaged) {
      if (this.walking) pose = 'idle';
      else if (st.spot === 'tree' || st.spot === 'recycler' || st.spot === 'bench') pose = 'work';
      else pose = st.mood === 'anxious' ? 'arms' : 'idle';
    }
    const near = camera.position.distanceTo(this.headPosition()) < 5;
    this.anim.update(dt, time, pose, this.engaged || near, camera, this.walking, this.facing);
    if (this.visibleLive) this.glb?.update(dt, this.facing);

    // The hologram in the future.
    const fs = bellaState(futureCtx);
    const holoOn = shown === 'future' && fs.form === 'hologram';
    this.holo.root.visible = holoOn;
    if (holoOn) {
      this.holo.root.position.copy(HOLO_POS);
      this.holoMat.uniforms.time.value = time;
      this.holoMat.uniforms.strength.value = this.holoEngaged ? 1.3 : 0.85 + 0.12 * Math.sin(time * 2);
      this.holoAnim.emotion = 'smile';
      this.holoAnim.update(dt, time, this.holoEngaged ? 'gesture' : 'idle', true, camera, false, Math.PI * 0.85);
      this.holoGlb?.update(dt, Math.PI * 0.85);
    }
  }
}
