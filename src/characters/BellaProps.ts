/**
 * Bella's scientist touch, on top of the model from the file: an ID card on a woven lanyard with a badge reel,
 * on her chest. It hangs on a bone, so it moves with her.
 * It is placed in the model's frame (she faces +z, her left is +x), then attached to a bone with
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

/** The woven lanyard: maroon red with "HALDEN RELAY" in white, repeated along it, and thin gold edges. */
function drawStrap(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 32);
  g.fillStyle = '#6e1e2a';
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
export function addScientistProps(root: THREE.Object3D, glow?: THREE.Material): void {
  const m = (x: THREE.Material): THREE.Material => glow ?? x;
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

}
