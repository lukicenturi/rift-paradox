/**
 * The viewing pit in the control room, behind the beacon: a glass floor with a grating over a shaft in the rock.
 * Down in the shaft is the Seam itself: a vertical tear of light.
 *   2614: thin, held by three rings of the shield field (they flicker while the shield is on backup).
 *   2914: dormant, a faint line (or wide and breathing, in the history where it opened).
 *   3207: broken through the floor (where it opened), or under the rubble (where the station fell on it).
 * It flares every time the player jumps through time.
 */
import * as THREE from 'three';
import type { BuildContext } from './Layout';
import { SEAM_PIT } from './Layout';
import type { WorldContext } from '../state/Causality';
import { materials, mat } from './Materials';
import { rbox, mesh, labelPlane } from './Geo';
import { genProc } from '../state/GeneratorProcedure';
import { seamView } from '../state/SeamView';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const CX = (SEAM_PIT.minX + SEAM_PIT.maxX) / 2;
const CZ = (SEAM_PIT.minZ + SEAM_PIT.maxZ) / 2;
const W = SEAM_PIT.maxX - SEAM_PIT.minX;
const D = SEAM_PIT.maxZ - SEAM_PIT.minZ;
const DEPTH = 4;

export const SEAM_PIT_POS = V(CX, 0.4, CZ);

/** How the Seam looks in this context. */
export function seamLook(c: WorldContext): { open: number; rings: number; broken: boolean; show: boolean } {
  if (c.timeline === 'past') {
    let open = 0.2 + (c.d.coolingRerouted ? 0.08 : 0);
    if (c.facts.heardRecording && !c.d.governorActive) open += 0.14; // After Bella's test pulse.
    return { open, rings: 1, broken: false, show: true };
  }
  if (c.timeline === 'present') return c.d.seamOpen ? { open: 0.62, rings: 0, broken: false, show: true } : { open: 0.06, rings: 0, broken: false, show: true };
  return c.d.seamOpen ? { open: 1, rings: 0, broken: true, show: true } : { open: 0, rings: 0, broken: false, show: false };
}

const TEAR_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const TEAR_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float time; uniform float open; uniform float flare;
  float h(float x){ return fract(sin(x*127.1)*43758.5453); }
  float n1(float x){ float i = floor(x); float f = fract(x); f = f*f*(3.0-2.0*f); return mix(h(i), h(i+1.0), f); }
  void main(){
    float y = vUv.y;
    float c = 0.5 + (n1(y*6.0 + time*0.7) - 0.5)*0.2*(0.4 + open) + (n1(y*17.0 - time*1.3) - 0.5)*0.05;
    float d = abs(vUv.x - c);
    float w = 0.012 + 0.16*open + 0.06*flare;
    float ends = pow(sin(3.14159*clamp(y, 0.0, 1.0)), 0.6);
    float core = smoothstep(w, 0.0, d);
    float glow = exp(-d*(18.0 - 10.0*open))*(0.5 + 0.5*open);
    float flick = 0.85 + 0.15*sin(time*13.0 + y*30.0);
    vec3 col = mix(vec3(0.55, 0.35, 1.0), vec3(1.0, 0.95, 1.0), core)*(core*2.2 + glow*0.9)*ends*flick;
    col += vec3(0.3, 0.9, 0.85)*exp(-d*40.0)*0.4*ends*(1.0 - open);
    col *= 0.6 + open*0.8 + flare*1.6;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function buildSeamPit(bc: BuildContext): void {
  const m = materials();
  const g = new THREE.Group();
  bc.scene.add(g);

  // The shaft: dark rock walls and a floor deep down (seen from inside).
  const rock = mat(0x1b1722, { roughness: 1, side: THREE.BackSide });
  mesh(new THREE.BoxGeometry(W, DEPTH, D), rock, CX, -DEPTH / 2, CZ, g);
  // The rim: a metal frame round the hole.
  for (const [x, z, w, d] of [
    [CX, SEAM_PIT.minZ - 0.08, W + 0.32, 0.16],
    [CX, SEAM_PIT.maxZ + 0.08, W + 0.32, 0.16],
    [SEAM_PIT.minX - 0.08, CZ, 0.16, D],
    [SEAM_PIT.maxX + 0.08, CZ, 0.16, D],
  ] as const)
    mesh(rbox(w, 0.08, d, 0.03), m.trim, x, 0.04, z, g);

  // The glass and the grating over it (walkable). They are gone where the Seam broke through.
  const cover = new THREE.Group();
  const glass = mat(0x9fd8e8, { transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.2 });
  glass.depthWrite = false;
  mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), glass, CX, 0.03, CZ, cover);
  for (let x = SEAM_PIT.minX + 0.3; x < SEAM_PIT.maxX; x += 0.45) mesh(rbox(0.05, 0.04, D, 0.01), m.metal, x, 0.05, CZ, cover);
  mesh(rbox(W, 0.04, 0.05, 0.01), m.metal, CX, 0.05, CZ, cover);
  g.add(cover);

  // The tear: two crossed planes, so that it has some depth from every angle.
  const tearMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, open: { value: 0.2 }, flare: { value: 0 } },
    vertexShader: TEAR_VERT,
    fragmentShader: TEAR_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  const tear = new THREE.Group();
  for (const r of [0, Math.PI / 2]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.6), tearMat);
    p.rotation.y = r;
    tear.add(p);
  }
  tear.position.set(CX, -2.1, CZ);
  g.add(tear);

  // The shield rings: three horizontal rings of light around the tear (2614).
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7fe0d0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const rings: THREE.Mesh[] = [];
  for (const [i, y] of [-0.9, -2.0, -3.1].entries()) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.62 + i * 0.05, 0.025, 6, 40).rotateX(Math.PI / 2), ringMat);
    r.position.set(CX, y, CZ);
    g.add(r);
    rings.push(r);
  }

  // Violet light from the pit.
  const light = new THREE.PointLight(0x9a70ff, 0, 9, 1.4);
  light.position.set(CX, 0.4, CZ);
  bc.scene.add(light);

  // A plate on the rim, facing the room.
  const platePast = labelPlane(['RIFT-7', 'SHIELD FIELD · KEEP CLEAR'], 0.9, 0.24, { bg: '#1d2640', color: '#e3c565', font: 44 });
  const plateLater = labelPlane(['RIFT-7', 'DO NOT LOOK FOR LONG'], 0.9, 0.24, { bg: '#2a1a3a', color: '#d8c0ff', font: 44 });
  for (const p of [platePast, plateLater]) {
    p.rotation.x = -Math.PI / 2;
    p.position.set(CX, 0.085, SEAM_PIT.maxZ + 0.08);
    g.add(p);
  }

  let open = 0.2;
  let ringK = 1;
  bc.props.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const look = seamLook(c);
    g.visible = look.show;
    light.intensity = 0;
    seamView.flare = Math.max(0, seamView.flare - dt * 0.7);
    if (!look.show) return;
    open += (look.open - open) * Math.min(1, dt * 2);
    const u = tearMat.uniforms;
    u.time.value = time;
    u.open.value = open;
    u.flare.value = seamView.flare;
    // Broken through: the tear rises out of the floor, three times as tall, and the glass is gone.
    cover.visible = !look.broken;
    tear.scale.set(1 + open * 1.2, look.broken ? 2.4 : 1, 1 + open * 1.2);
    tear.position.y = look.broken ? 0.6 : -2.1;
    // The rings: steady on main power, flickering on backup cells, dark while the generator is stopped.
    const onBackup = c.timeline === 'past' && (genProc.phase === 'backup' || genProc.phase === 'stopped');
    const flicker = onBackup ? (Math.sin(time * 23) > 0.2 ? 0.35 : 1) * (genProc.phase === 'stopped' ? 0.6 : 0.9) : 1;
    ringK += (look.rings * flicker - ringK) * Math.min(1, dt * 10);
    ringMat.opacity = 0.85 * ringK;
    for (const [i, r] of rings.entries()) {
      r.visible = ringK > 0.02;
      r.rotation.y = time * (0.3 + i * 0.15);
      r.scale.setScalar(1 + Math.sin(time * 2 + i) * 0.03);
    }
    light.intensity = 3 + open * 14 + seamView.flare * 25;
    platePast.visible = c.timeline === 'past';
    plateLater.visible = c.timeline !== 'past' && !look.broken;
  });
}
