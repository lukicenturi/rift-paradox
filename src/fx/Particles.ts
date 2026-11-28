/** A small CPU particle system for sparks, spray, drips, embers, steam and the time-shift bursts. */
import * as THREE from 'three';
import type { Emitter } from '../world/Station';
import type { WorldContext } from '../state/Causality';

const CAP = 3000;

interface Spec {
  color: THREE.Color;
  speed: number;
  up: number;
  gravity: number;
  life: number;
  size: number;
  spread: number;
}

const SPECS: Record<string, Spec> = {
  sparks: { color: new THREE.Color(0xffc060), speed: 2.5, up: 1.5, gravity: -9, life: 0.6, size: 0.05, spread: 1 },
  spray: { color: new THREE.Color(0x9fd8e0), speed: 3.0, up: 0.5, gravity: -9, life: 0.7, size: 0.06, spread: 0.35 },
  drip: { color: new THREE.Color(0xa8dce8), speed: 0, up: 0, gravity: -9, life: 0.9, size: 0.045, spread: 0 },
  ember: { color: new THREE.Color(0xff6a2a), speed: 0.3, up: 0.6, gravity: 0.2, life: 3, size: 0.05, spread: 1 },
  steam: { color: new THREE.Color(0xe8e8e8), speed: 0.5, up: 1.2, gravity: 0.6, life: 1.6, size: 0.18, spread: 1 },
  mote: { color: new THREE.Color(0xffe0a0), speed: 0.4, up: 0.3, gravity: 0, life: 2, size: 0.05, spread: 1 },
  time: { color: new THREE.Color(0xffd28a), speed: 2.0, up: 0.8, gravity: 0, life: 0.9, size: 0.08, spread: 1 },
};

export class Particles {
  readonly points: THREE.Points;
  private pos = new Float32Array(CAP * 3);
  private col = new Float32Array(CAP * 3);
  private size = new Float32Array(CAP);
  private alpha = new Float32Array(CAP);
  private vel = new Float32Array(CAP * 3);
  private life = new Float32Array(CAP);
  private maxLife = new Float32Array(CAP);
  private grav = new Float32Array(CAP);
  private next = 0;
  private acc = new Map<Emitter, number>();
  private geo: THREE.BufferGeometry;

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying float vA; varying vec3 vC;
        void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0);
        gl_PointSize = size * 600.0 / -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard;
        gl_FragColor = vec4(vC, vA*(1.0-d*2.0)); }`,
    });
    this.points = new THREE.Points(this.geo, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  spawn(kind: keyof typeof SPECS, at: THREE.Vector3, count: number, color?: THREE.Color, dir?: THREE.Vector3): void {
    const s = SPECS[kind];
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % CAP;
      this.pos[i * 3] = at.x + (Math.random() - 0.5) * 0.1;
      this.pos[i * 3 + 1] = at.y + (Math.random() - 0.5) * 0.1;
      this.pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * 0.1;
      let vx = (Math.random() - 0.5) * 2 * s.spread;
      let vy = Math.random() * s.up;
      let vz = (Math.random() - 0.5) * 2 * s.spread;
      if (dir) {
        vx = dir.x + vx * 0.3;
        vy = dir.y + vy * 0.3;
        vz = dir.z + vz * 0.3;
      }
      this.vel[i * 3] = vx * s.speed;
      this.vel[i * 3 + 1] = vy * (s.speed || 1);
      this.vel[i * 3 + 2] = vz * s.speed;
      this.life[i] = this.maxLife[i] = s.life * (0.6 + Math.random() * 0.6);
      this.grav[i] = s.gravity;
      const c = color ?? s.color;
      this.col[i * 3] = c.r;
      this.col[i * 3 + 1] = c.g;
      this.col[i * 3 + 2] = c.b;
      this.size[i] = s.size * (0.7 + Math.random() * 0.6);
    }
  }

  update(dt: number, emitters: Emitter[], ctxAt: (p: THREE.Vector3) => WorldContext): void {
    for (const e of emitters) {
      if (!e.active(ctxAt(e.pos))) continue;
      const a = (this.acc.get(e) ?? 0) + e.rate * dt;
      const n = Math.floor(a);
      this.acc.set(e, a - n);
      for (let k = 0; k < n; k++) {
        let p = e.pos;
        if (e.area) p = new THREE.Vector3(e.area.minX + Math.random() * (e.area.maxX - e.area.minX), e.pos.y, e.area.minZ + Math.random() * (e.area.maxZ - e.area.minZ));
        if (e.kind === 'spray') this.spawn('spray', p, 1, undefined, new THREE.Vector3(-0.8, 0.3, -0.4));
        else this.spawn(e.kind, p, 1);
      }
    }
    for (let i = 0; i < CAP; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.03) {
        this.pos[i * 3 + 1] = 0.03;
        this.vel[i * 3] *= 0.3;
        this.vel[i * 3 + 1] *= -0.2;
        this.vel[i * 3 + 2] *= 0.3;
      }
      this.alpha[i] = Math.max(0, this.life[i] / this.maxLife[i]);
    }
    for (const n of ['position', 'color', 'size', 'alpha']) (this.geo.attributes[n] as THREE.BufferAttribute).needsUpdate = true;
  }

  clear(): void {
    this.life.fill(0);
  }
}
