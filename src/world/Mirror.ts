/**
 * A dark window that reflects the lit room (a Reflector with a dark tint), like a window at night.
 * The player sees a faint picture of themself in it. It renders only when the player is near,
 * and only while it renders is the player's own body visible.
 */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { PlayerBody } from '../player/PlayerBody';

export class Mirror {
  readonly group = new THREE.Group();
  private glass: Reflector;
  private lamp: THREE.PointLight;
  /** The mirror renders at most once in each frame (the ambient-occlusion pass draws the scene again). */
  private drawn = false;

  constructor(
    scene: THREE.Scene,
    body: PlayerBody,
    readonly center: THREE.Vector3,
    rotY: number,
    w: number,
    h: number,
    frame: THREE.Material,
  ) {
    this.glass = new Reflector(new THREE.PlaneGeometry(w, h), {
      textureWidth: 512,
      textureHeight: Math.round((512 * h) / w),
      color: 0x7c8490,
      clipBias: 0.003,
    });
    const render = this.glass.onBeforeRender.bind(this.glass);
    this.glass.onBeforeRender = (renderer, sc, camera, ...rest) => {
      if (this.drawn) return;
      this.drawn = true;
      body.during(() => render(renderer, sc, camera, ...rest));
    };
    this.group.add(this.glass);
    // A thick window frame in the hull color, with bolts, and a faint glass sheen over the reflection.
    const t = 0.09;
    for (const [x, y, fw, fh] of [
      [0, h / 2 + t / 2, w + 2 * t, t],
      [0, -h / 2 - t / 2, w + 2 * t, t],
      [-w / 2 - t / 2, 0, t, h],
      [w / 2 + t / 2, 0, t, h],
    ] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.08), frame);
      m.position.set(x, y, 0.0);
      this.group.add(m);
    }
    const bolt = new THREE.MeshStandardMaterial({ color: 0x8a8f8f, metalness: 0.5, roughness: 0.4 });
    for (const [bx, by] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8).rotateX(Math.PI / 2), bolt);
      b.position.set(bx * (w / 2 + t / 2), by * (h / 2 + t / 2), 0.05);
      this.group.add(b);
    }
    const sheen = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.3, depthWrite: false }),
    );
    sheen.position.z = 0.005;
    this.group.add(sheen);
    // Seen from outside: dark glass.
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.1, metalness: 0.4 }));
    back.rotation.y = Math.PI;
    back.position.z = -0.01;
    this.group.add(back);
    // A dim amber emergency lamp on the cabin ceiling, near the window, so that the window has a room to reflect.
    const fixture = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffc080, emissive: 0xffa040, emissiveIntensity: 2.2 }));
    fixture.rotation.x = Math.PI;
    fixture.position.set(0, 0.86, 0.55);
    this.group.add(fixture);
    this.lamp = new THREE.PointLight(0xffb070, 1.8, 4, 1.4);
    this.lamp.position.set(0, 0.78, 0.55);
    this.group.add(this.lamp);
    this.group.position.copy(center);
    this.group.rotation.y = rotY;
    scene.add(this.group);
  }

  /** Show it when it exists in this time and the player is near. */
  update(exists: boolean, playerPos: THREE.Vector3): void {
    this.drawn = false;
    const near = playerPos.distanceTo(this.center) < 6;
    this.group.visible = exists;
    this.glass.visible = exists && near;
    this.lamp.visible = exists && near;
  }
}
