/**
 * Bella's body from a 3D model file (public/models/bella.glb, shrunk by scripts/shrink-bella.mjs).
 * The model has its own skeleton and an idle animation. It hangs under the shape-built rig's body, so it
 * follows her position and the way she faces. The rig's animator still runs: its head turn and mouth
 * are copied onto the model's head and jaw bones, so she looks at you and moves her jaw when she talks.
 * If the file does not load, the shape-built body stays.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BellaRig } from './BellaModel';
import { addScientistProps } from './BellaProps';

/** Her height in the game (m). */
const HEIGHT = 1.66;
const URL = `${import.meta.env.BASE_URL}models/bella.glb`;

export interface BellaGltf {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

let loading: Promise<BellaGltf> | null = null;

/** Load the model once (both the live Bella and the hologram use it). */
export function loadBellaGlb(): Promise<BellaGltf> {
  if (!loading) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loading = loader.loadAsync(URL).then((g) => ({ scene: g.scene, clips: g.animations }));
  }
  return loading;
}

const tmpQ = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const axis = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class GlbBody {
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly head: THREE.Object3D | undefined;
  private readonly jaw: THREE.Object3D | undefined;

  /**
   * `source` is the loaded scene (it is cloned, with its skeleton). `material` replaces every material
   * (for the hologram); without it, the model keeps its own materials.
   */
  constructor(
    gltf: BellaGltf,
    private readonly rig: BellaRig,
    material?: THREE.Material,
  ) {
    const model = cloneSkinned(gltf.scene);
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      // The bind-pose box is not where the animated body is: do not cull, or she can blink out.
      m.frustumCulled = false;
      m.castShadow = !material;
      m.receiveShadow = false;
      if (material) m.material = material;
    });
    // Fit: her feet on the floor, her height HEIGHT, centred on the rig. Measure the posed skin (precise),
    // after the bones have their world matrices: the bind-pose boxes of a skinned mesh are far too small.
    // The model faces -z; the rig faces +z.
    model.rotation.y = Math.PI;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model, true);
    const size = box.getSize(new THREE.Vector3());
    const s = HEIGHT / size.y;
    model.scale.setScalar(s);
    const c = box.getCenter(new THREE.Vector3());
    model.position.set(-c.x * s, -box.min.y * s, -c.z * s);
    this.root.add(model);
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      const name = m.isSkinnedMesh ? (Array.isArray(m.material) ? m.material[0] : m.material).name : '';
      if (/Hair/i.test(name)) lengthenHair(m, 1.35);
    });
    this.head = model.getObjectByName('CC_Base_Head_038') ?? findBone(model, /Head/);
    this.jaw = model.getObjectByName('CC_Base_JawRoot_040') ?? findBone(model, /JawRoot/);
    this.mixer = new THREE.AnimationMixer(model);
    const clip = gltf.clips[0];
    if (clip) this.mixer.clipAction(clip).play();
    // Her ID card on a lanyard, placed on the first frame of her pose.
    this.mixer.update(0);
    addScientistProps(this.root, material);
  }

  /** After the rig's animator: play the model's animation, then turn the head and open the jaw like the rig. */
  update(dt: number, facing: number): void {
    this.mixer.update(dt);
    const right = axis.set(Math.cos(facing), 0, -Math.sin(facing));
    if (this.head?.parent) {
      // The rig's head yaw (around the world up axis) and pitch (around her right axis), in the parent's frame.
      this.head.parent.getWorldQuaternion(tmpQ).invert();
      this.head.quaternion.premultiply(turn.setFromAxisAngle(UP.clone().applyQuaternion(tmpQ), this.rig.head.rotation.y));
      this.head.quaternion.premultiply(turn.setFromAxisAngle(right.clone().applyQuaternion(tmpQ), this.rig.head.rotation.x));
    }
    if (this.jaw?.parent) {
      const open = Math.max(0, this.rig.mouthOpen.scale.y - 0.2);
      this.jaw.parent.getWorldQuaternion(tmpQ).invert();
      this.jaw.quaternion.premultiply(turn.setFromAxisAngle(right.clone().applyQuaternion(tmpQ), open * 0.18));
    }
  }
}

/**
 * Make the hair longer: the part below the ears is stretched downward by `k` (1.35 = 35% longer there).
 * The geometry is in the file's own axes and units (and it is skinned), so first find, from the posed
 * positions in the world, which geometry axis points up and how many file units make one metre.
 * The geometry is shared by clones: it is changed only once.
 */
function lengthenHair(mesh: THREE.SkinnedMesh, k: number): void {
  const geo = mesh.geometry;
  if (geo.userData.lengthened) return;
  geo.userData.lengthened = true;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  const wy = new Float32Array(n);
  const w = new THREE.Vector3();
  let top = -Infinity;
  for (let i = 0; i < n; i++) {
    mesh.getVertexPosition(i, w);
    mesh.localToWorld(w);
    wy[i] = w.y;
    top = Math.max(top, w.y);
  }
  // Which geometry axis follows the world height, with which sign and scale (a straight-line fit).
  let best = 0;
  let slope = 0;
  let bestR = 0;
  for (let a = 0; a < 3; a++) {
    let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) {
      const g = pos.getComponent(i, a);
      sx += g; sy += wy[i]; sxx += g * g; sxy += g * wy[i]; syy += wy[i] * wy[i];
    }
    const cov = sxy / n - (sx / n) * (sy / n);
    const vg = sxx / n - (sx / n) ** 2;
    const vy = syy / n - (sy / n) ** 2;
    const r = cov / Math.sqrt(vg * vy || 1);
    if (Math.abs(r) > Math.abs(bestR)) {
      bestR = r;
      best = a;
      slope = cov / (vg || 1); // world metres per file unit along this axis
    }
  }
  if (Math.abs(bestR) < 0.8 || !slope) return; // No clear up axis: leave the hair as it is.
  // Below the ears (about 13 cm under the top of the hair), stretch down.
  const from = top - 0.13;
  for (let i = 0; i < n; i++) {
    if (wy[i] >= from) continue;
    const down = (from - wy[i]) * (k - 1); // metres
    pos.setComponent(i, best, pos.getComponent(i, best) - down / slope);
  }
  pos.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

function findBone(root: THREE.Object3D, re: RegExp): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  root.traverse((o) => {
    if (!found && (o as THREE.Bone).isBone && re.test(o.name)) found = o;
  });
  return found;
}
