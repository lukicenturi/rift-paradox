/** First-person movement and camera control with floor-plane collision. */
import { BASE_SENSITIVITY } from '../core/Settings';
import * as THREE from 'three';
import type { Input } from '../core/Input';
import type { CollisionWorld } from '../world/Colliders';
import type { WorldContext } from '../state/Causality';

export const EYE_HEIGHT = 1.65;
export const CROUCH_EYE = 1.0;
export const PLAYER_RADIUS = 0.32;
const GRAVITY = 18;
const JUMP_SPEED = 5.4;

export class Player {
  readonly position = new THREE.Vector3(0, 0, 34);
  yaw = 0; // 0 = look to -z (north)
  pitch = 0;
  readonly vel = new THREE.Vector2();
  bob = 0;
  private stepDist = 0;
  /** Height above the floor (a jump) and the vertical speed. */
  vy = 0;
  get airborne(): boolean {
    return this.position.y > 0.001 || this.vy > 0;
  }
  /** 0 = standing, 1 = crouched (eased). */
  crouch = 0;
  /** The eye height now (standing or crouched). */
  get eye(): number {
    return EYE_HEIGHT + (CROUCH_EYE - EYE_HEIGHT) * this.crouch;
  }
  /** Called on each footstep. */
  onStep: (inWater: boolean) => void = () => {};
  /** Called when the player lands after a jump (the fall speed, m/s). */
  onLand: (speed: number) => void = () => {};
  /** The camera is controlled from outside (for example in a conversation). */
  lookTarget: THREE.Vector3 | null = null;
  canMove = true;
  canLook = true;
  /** Radians per pixel of mouse movement (the Settings screen changes it). */
  sensitivity = BASE_SENSITIVITY;

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  reset(x: number, z: number, yaw: number): void {
    this.position.set(x, 0, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.vel.set(0, 0);
    this.vy = 0;
    this.crouch = 0;
  }

  update(dt: number, input: Input, col: CollisionWorld, ctx: WorldContext, inWater: boolean): void {
    if (this.canLook && input.locked && !this.lookTarget) {
      this.yaw -= input.mouseDX * this.sensitivity;
      this.pitch -= input.mouseDY * this.sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.45, 1.45);
    }
    if (this.lookTarget) {
      // Turn the camera softly to the target.
      const eye = new THREE.Vector3(this.position.x, this.position.y + this.eye, this.position.z);
      const d = this.lookTarget.clone().sub(eye);
      const ty = Math.atan2(-d.x, -d.z);
      const tp = Math.atan2(d.y, Math.hypot(d.x, d.z));
      let dy = ty - this.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      const k = Math.min(1, dt * 4);
      this.yaw += dy * k;
      this.pitch += (tp - this.pitch) * k;
    }

    let fx = 0;
    let fz = 0;
    if (this.canMove) {
      if (input.isDown('KeyW') || input.isDown('ArrowUp')) fz -= 1;
      if (input.isDown('KeyS') || input.isDown('ArrowDown')) fz += 1;
      if (input.isDown('KeyA') || input.isDown('ArrowLeft')) fx -= 1;
      if (input.isDown('KeyD') || input.isDown('ArrowRight')) fx += 1;
    }
    const len = Math.hypot(fx, fz) || 1;
    fx /= len;
    fz /= len;
    // Crouch (hold C): lower and slower. Jump (Space): only from the floor, not while crouched.
    // Under a low obstacle there is no room to stand up: the player stays crouched until they are out.
    const noRoom = this.crouch > 0.3 && col.underLow(this.position.x, this.position.z, PLAYER_RADIUS, ctx);
    const wantCrouch = (this.canMove && input.isDown('KeyC')) || noRoom;
    this.crouch += ((wantCrouch ? 1 : 0) - this.crouch) * Math.min(1, dt * 10);
    if (this.canMove && input.wasPressed('Space') && !this.airborne && this.crouch < 0.3) this.vy = JUMP_SPEED * (inWater ? 0.7 : 1);
    if (this.airborne) {
      this.vy -= GRAVITY * dt;
      this.position.y += this.vy * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        const hit = -this.vy;
        this.vy = 0;
        this.onLand(hit);
      }
    }
    const run = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && this.crouch < 0.5;
    const speed = (run ? 5.6 : 3.4) * (inWater ? 0.6 : 1) * (1 - this.crouch * 0.55);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wx = (fx * cos + fz * sin) * speed;
    const wz = (-fx * sin + fz * cos) * speed;
    // In the air you can only steer a little.
    const acc = Math.min(1, dt * (this.airborne ? 2.5 : 10));
    this.vel.x += (wx - this.vel.x) * acc;
    this.vel.y += (wz - this.vel.y) * acc;

    col.crouching = this.crouch > 0.6;
    const nx = this.position.x + this.vel.x * dt;
    const nz = this.position.z + this.vel.y * dt;
    const r = col.resolve(nx, nz, PLAYER_RADIUS, ctx);
    const moved = Math.hypot(r.x - this.position.x, r.z - this.position.z);
    this.position.x = r.x;
    this.position.z = r.z;

    // Head bob and footsteps.
    const sp = Math.hypot(this.vel.x, this.vel.y);
    if (sp > 0.5 && !this.airborne) {
      this.bob += dt * sp * 2.4;
      this.stepDist += moved;
      if (this.stepDist > (run ? 0.95 : this.crouch > 0.5 ? 0.6 : 0.75)) {
        this.stepDist = 0;
        this.onStep(inWater);
      }
    } else {
      this.bob *= 0.9;
    }
    const bobY = Math.sin(this.bob * 2) * 0.035 * Math.min(1, sp / 3);
    this.camera.position.set(this.position.x, this.position.y + this.eye + bobY, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  forward(out = new THREE.Vector3()): THREE.Vector3 {
    return this.camera.getWorldDirection(out);
  }
}
