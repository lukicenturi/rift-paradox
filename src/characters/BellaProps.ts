/**
 * Bella's scientist things, on top of the model from the file:
 *  - an ID card on a woven lanyard with a badge reel, on her chest;
 *  - a tablet with charts on its screen, carried on her bent left forearm, against her chest.
 * The props hang on bones, so they move with her. Her left arm gets a carrying pose every frame (after her
 * own animation): each arm bone is turned so that it points along a chosen direction. This works without
 * knowing the bones' own axes.
 * Props are placed in the model's frame (she faces +z, her left is +x), then attached to a bone with
 * Object3D.attach(), which keeps the world transform (and undoes the bone's odd scale).
 */
import * as THREE from 'three';
import { mat } from '../world/Materials';
import { rbox } from '../world/Geo';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function bone(root: THREE.Object3D, re: RegExp): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  root.traverse((o) => {
    if (!found && (o as THREE.Bone).isBone && re.test(o.name)) found = o;
  });
  return found;
}

const worldPos = (o: THREE.Object3D) => o.getWorldPosition(v());

// ---------- Turning a bone to point a direction ----------

const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const pa = new THREE.Vector3();
const pb = new THREE.Vector3();

/** Turn `b` (in world space) so that the line from `b` to `child` points along `dir` (a world direction). */
function aim(b: THREE.Object3D, child: THREE.Object3D, dir: THREE.Vector3): void {
  b.updateWorldMatrix(true, true);
  b.getWorldPosition(pa);
  child.getWorldPosition(pb);
  const cur = pb.sub(pa).normalize();
  qa.setFromUnitVectors(cur, dir);
  b.getWorldQuaternion(qb).premultiply(qa);
  b.parent!.getWorldQuaternion(qa).invert();
  b.quaternion.copy(qa.multiply(qb));
  b.updateWorldMatrix(false, true);
}

/** Her left arm when she carries the tablet: the upper arm down at her side, the forearm across her waist. */
const UPPER = v(0.1, -1, 0.22).normalize();
const FORE = v(-0.62, 0.16, 0.77).normalize();
const HAND = v(-0.55, 0.05, 0.83).normalize();

export interface ScientistProps {
  /** Call every frame after her animation: the carrying pose for the left arm. */
  pose(): void;
}

// ---------- Pictures ----------

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The tablet screen: a small dashboard of the Rift (a surge line, bars, a ring gauge, numbers). */
function drawScreen(): THREE.CanvasTexture {
  const [c, g] = canvas(360, 500);
  g.fillStyle = '#0c1620';
  g.fillRect(0, 0, 360, 500);
  g.fillStyle = '#16283a';
  g.fillRect(0, 0, 360, 46);
  g.fillStyle = '#e3c565';
  g.font = '700 20px "Chakra Petch", sans-serif';
  g.fillText('RIFT · SURGE LOG', 16, 30);
  g.fillStyle = '#7fe0d0';
  g.beginPath();
  g.arc(334, 23, 6, 0, Math.PI * 2);
  g.fill();
  // The surge line: noise with sudden jumps, over a grid.
  const lx = 16;
  const ly = 64;
  const lw = 328;
  const lh = 140;
  g.strokeStyle = 'rgba(127, 224, 208, 0.12)';
  g.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    g.moveTo(lx, ly + (lh * i) / 5);
    g.lineTo(lx + lw, ly + (lh * i) / 5);
    g.stroke();
  }
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = '#7fe0d0';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const spike = i === 14 || i === 37 || i === 51 ? 0.75 : 0;
    const y = ly + lh * (0.72 - 0.25 * rnd() - spike * (0.6 + 0.4 * rnd()));
    const x = lx + (lw * i) / 60;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.strokeStyle = '#e8644a';
  g.setLineDash([6, 5]);
  g.beginPath();
  g.moveTo(lx, ly + lh * 0.22);
  g.lineTo(lx + lw, ly + lh * 0.22);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#9fb0c0';
  g.font = '600 13px "Chakra Petch", sans-serif';
  g.fillText('SHIELD LIMIT', lx + lw - 92, ly + lh * 0.22 - 6);
  // Bars: the load per hour.
  const bars = [0.4, 0.55, 0.48, 0.7, 0.62, 0.85, 0.58, 0.66];
  const bx = 16;
  const by = 250;
  const bh = 120;
  bars.forEach((b, i) => {
    g.fillStyle = b > 0.75 ? '#e8644a' : '#e3c565';
    g.fillRect(bx + i * 22, by + bh * (1 - b), 14, bh * b);
  });
  g.fillStyle = '#9fb0c0';
  g.fillText('LOAD / HOUR', bx, by + bh + 20);
  // A ring gauge: the shield.
  const cx = 280;
  const cy = 312;
  g.lineWidth = 14;
  g.strokeStyle = '#1e3346';
  g.beginPath();
  g.arc(cx, cy, 46, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = '#7fe0d0';
  g.beginPath();
  g.arc(cx, cy, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.62);
  g.stroke();
  g.fillStyle = '#f2ead6';
  g.font = '700 24px "Chakra Petch", sans-serif';
  g.textAlign = 'center';
  g.fillText('62%', cx, cy + 8);
  g.font = '600 12px "Chakra Petch", sans-serif';
  g.fillStyle = '#9fb0c0';
  g.fillText('SHIELD', cx, cy + 70);
  g.textAlign = 'left';
  // Numbers at the bottom.
  g.fillStyle = '#16283a';
  g.fillRect(0, 420, 360, 80);
  g.font = '600 14px "Chakra Petch", sans-serif';
  g.fillStyle = '#9fb0c0';
  g.fillText('SURGES TONIGHT', 16, 446);
  g.fillText('NEXT CHECK', 200, 446);
  g.font = '700 26px "Chakra Petch", sans-serif';
  g.fillStyle = '#f2ead6';
  g.fillText('41', 16, 478);
  g.fillText('02:10', 200, 478);
  return texture(c);
}

/** The ID card: a navy header, her photo, her name and role, a teal stripe and a barcode. */
function drawCard(): THREE.CanvasTexture {
  const [c, g] = canvas(240, 340);
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, 240, 340);
  g.fillStyle = '#1d2640';
  g.fillRect(0, 0, 240, 64);
  g.fillStyle = '#e3c565';
  g.font = '700 22px "Chakra Petch", sans-serif';
  g.textAlign = 'center';
  g.fillText('HALDEN RELAY', 120, 30);
  g.font = '600 13px "Chakra Petch", sans-serif';
  g.fillStyle = '#c9c2b0';
  g.fillText('STATION CREW · 2614', 120, 50);
  // The photo: black hair, a light face, a black collar.
  g.fillStyle = '#cfdae4';
  g.fillRect(70, 80, 100, 110);
  g.fillStyle = '#141216';
  g.beginPath();
  g.ellipse(120, 132, 36, 42, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f0c8a8';
  g.beginPath();
  g.ellipse(120, 138, 24, 30, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#141216';
  g.beginPath();
  g.ellipse(120, 112, 26, 12, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.fillRect(84, 178, 72, 12);
  g.fillStyle = '#1d2640';
  g.font = '700 24px "Chakra Petch", sans-serif';
  g.fillText('BELLA VENN', 120, 222);
  g.font = '600 15px "Chakra Petch", sans-serif';
  g.fillStyle = '#4a5a6a';
  g.fillText('ENGINEER · SHIELD', 120, 244);
  g.fillStyle = '#2a9a90';
  g.fillRect(0, 258, 240, 10);
  // A barcode.
  g.fillStyle = '#1a1a1e';
  let x = 40;
  let s = 3;
  while (x < 200) {
    s = (s * 7 + 3) % 11;
    const w = 1 + (s % 3);
    g.fillRect(x, 282, w, 38);
    x += w + 1 + (s % 2) * 2;
  }
  g.textAlign = 'left';
  return texture(c);
}

/** The woven lanyard: station teal with "HALDEN RELAY" in white, repeated along it. */
function drawStrap(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 32);
  g.fillStyle = '#1f7078';
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#e3c565';
  g.fillRect(0, 0, 256, 3);
  g.fillRect(0, 29, 256, 3);
  g.fillStyle = '#f4f1ea';
  g.font = '700 16px "Chakra Petch", sans-serif';
  g.fillText('HALDEN RELAY  ◆', 10, 22);
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A flat ribbon along a curve (for the lanyard). `out` is the side it faces. */
function ribbon(curve: THREE.Curve<THREE.Vector3>, width: number, out: THREE.Vector3, segs = 24): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const len = curve.getLength();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const side = curve.getTangentAt(t).cross(out).normalize().multiplyScalar(width / 2);
    pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
    const u = (t * len) / 0.11;
    uv.push(u, 0, u, 1);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Add the props. `root` is the group that holds the model, still at the origin (so its frame is the model's
 * frame). `glow` replaces their materials (for the hologram).
 */
export function addScientistProps(root: THREE.Object3D, glow?: THREE.Material): ScientistProps {
  const m = (x: THREE.Material): THREE.Material => glow ?? x;
  const upper = bone(root, /L_Upperarm_\d/);
  const fore = bone(root, /L_Forearm_\d/);
  const hand = bone(root, /L_Hand_\d/);
  const finger = bone(root, /L_Mid1_\d/);
  const rq = new THREE.Quaternion();
  const d = new THREE.Vector3();
  const pose = () => {
    if (!upper || !fore || !hand) return;
    root.getWorldQuaternion(rq);
    aim(upper, fore, d.copy(UPPER).applyQuaternion(rq));
    aim(fore, hand, d.copy(FORE).applyQuaternion(rq));
    if (finger) aim(hand, finger, d.copy(HAND).applyQuaternion(rq));
  };
  pose();
  root.updateMatrixWorld(true);

  const chest = bone(root, /Spine02_/);
  const neck = bone(root, /NeckTwist01_/);
  const meshes: THREE.Object3D[] = [];
  root.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o));
  /** The front of her body (z) at a height, found with a ray from in front of her. */
  const frontAt = (x: number, y: number, fallback: number) => {
    const hit = new THREE.Raycaster(v(x, y, 2), v(0, 0, -1)).intersectObjects(meshes, false)[0];
    return hit ? hit.point.z : fallback;
  };

  // ---------- The ID card on a woven lanyard ----------
  if (chest && neck) {
    const n = worldPos(neck);
    const cardY = n.y - 0.23;
    const front = frontAt(n.x, cardY, n.z + 0.1);
    const g = new THREE.Group();
    const cardMat = m(new THREE.MeshStandardMaterial({ map: drawCard(), roughness: 0.55, color: 0xdedad2 }));
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.076), cardMat);
    card.position.set(n.x, cardY, front + 0.014);
    card.rotation.x = -0.14;
    g.add(card);
    // A clear plastic sleeve around the card, a little bigger.
    const sleeve = new THREE.Mesh(
      rbox(0.06, 0.084, 0.004, 0.003),
      glow ?? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }),
    );
    sleeve.position.copy(card.position).add(v(0, 0, -0.0015));
    sleeve.rotation.x = card.rotation.x;
    g.add(sleeve);
    // The badge reel above the card: a small red disc with a white dot, and a short cord.
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 20).rotateX(Math.PI / 2), m(mat(0xc8402c, { flat: false, roughness: 0.5 })));
    reel.position.set(n.x, cardY + 0.062, front + 0.016);
    g.add(reel);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.004, 12), m(mat(0xf4f1ea, { flat: false })));
    dot.position.copy(reel.position).add(v(0, 0, 0.0035));
    g.add(dot);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0008, 0.02, 4), m(mat(0x2a2a2e, { flat: false })));
    cord.position.set(n.x, cardY + 0.045, front + 0.015);
    g.add(cord);
    // The lanyard: a flat woven ribbon from each side of her neck down to the reel.
    const strapMat = m(new THREE.MeshStandardMaterial({ map: drawStrap(), roughness: 0.9, side: THREE.DoubleSide }));
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        v(n.x + s * 0.052, n.y + 0.012, n.z - 0.01),
        v(n.x + s * 0.062, n.y - 0.035, n.z + 0.045),
        v(n.x + s * 0.04, cardY + 0.11, front + 0.012),
        v(n.x + s * 0.008, cardY + 0.07, front + 0.016),
      ]);
      g.add(new THREE.Mesh(ribbon(curve, 0.014, v(0, 0, 1)), strapMat));
    }
    root.add(g);
    chest.attach(g);
  }

  // ---------- The tablet, carried on her left forearm, against her chest ----------
  if (chest && fore && hand) {
    const e = worldPos(fore);
    const w = worldPos(hand);
    const mid = e.clone().lerp(w, 0.55);
    const g = new THREE.Group();
    const W = 0.165;
    const H = 0.225;
    g.add(new THREE.Mesh(rbox(W, H, 0.011, 0.009), m(mat(0x1c1e24, { flat: false, roughness: 0.35, metalness: 0.4 }))));
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.016, H - 0.02),
      m(new THREE.MeshStandardMaterial({ map: drawScreen(), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: 0.25 })),
    );
    // The screen glows a little: its own picture as light.
    const sm = screen.material as THREE.MeshStandardMaterial;
    if (!glow) {
      sm.emissiveMap = sm.map;
      sm.emissiveIntensity = 0.55;
    }
    screen.position.z = 0.0058;
    g.add(screen);
    // It stands on her forearm and leans back against her chest; the screen faces out.
    const bottom = mid.y + 0.005;
    const y = bottom + H / 2;
    const z = Math.max(frontAt(mid.x, y, mid.z), mid.z - 0.03) + 0.022;
    g.position.set(mid.x + 0.01, y, z);
    g.rotation.set(-0.16, 0, 0.05);
    root.add(g);
    chest.attach(g);
  }

  return { pose };
}
