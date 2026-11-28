/**
 * Bella's scientist things, on top of the model from the file: thin glasses, an ID badge on a lanyard, and a
 * tablet in her right hand. Each one hangs on a bone, so it moves with her animation.
 * They are placed in the model's own frame (she faces +z), from the positions of her bones, and then attached
 * to the bone with Object3D.attach(), which keeps the world transform (and undoes the bone's odd scale).
 */
import * as THREE from 'three';
import { mat } from '../world/Materials';
import { rbox, labelPlane } from '../world/Geo';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function bone(root: THREE.Object3D, re: RegExp): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  root.traverse((o) => {
    if (!found && (o as THREE.Bone).isBone && re.test(o.name)) found = o;
  });
  return found;
}

const worldPos = (o: THREE.Object3D) => o.getWorldPosition(v());

/**
 * Add the props. `root` is the group that holds the model, still at the origin (so its frame is the model's
 * frame). `glow` replaces their materials (for the hologram).
 */
export function addScientistProps(root: THREE.Object3D, glow?: THREE.Material): void {
  root.updateMatrixWorld(true);
  const m = <T extends THREE.Material>(x: T): THREE.Material => glow ?? x;
  const frameMat = m(mat(0x141216, { flat: false, roughness: 0.3, metalness: 0.4 }));
  const lensMat = glow ?? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: 0.08, depthWrite: false });

  // ---------- Thin glasses, in front of her eyes ----------
  const head = bone(root, /Head_0/);
  const eyeL = bone(root, /L_Eye_/);
  const eyeR = bone(root, /R_Eye_/);
  if (head && eyeL && eyeR) {
    const a = worldPos(eyeL);
    const b = worldPos(eyeR);
    const span = a.distanceTo(b);
    const g = new THREE.Group();
    g.position.copy(a.clone().add(b).multiplyScalar(0.5)).add(v(0, 0.002, 0.024));
    const r = span * 0.46;
    for (const x of [-span / 2, span / 2]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0018, 6, 28), frameMat);
      ring.position.x = x;
      g.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(r, 24), lensMat);
      lens.position.set(x, 0, -0.0005);
      lens.renderOrder = 2;
      g.add(lens);
      // The arm, from the outer edge of the frame back to the ear.
      const side = Math.sign(x);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.1, 4).rotateX(Math.PI / 2), frameMat);
      arm.position.set(x + side * r, 0.004, -0.05);
      arm.rotation.y = side * 0.1;
      g.add(arm);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, span - 2 * r, 4).rotateZ(Math.PI / 2), frameMat);
    bridge.position.y = r * 0.25;
    g.add(bridge);
    root.add(g);
    head.attach(g);
  }

  // ---------- An ID badge on a lanyard, on her chest ----------
  const chest = bone(root, /Spine02_/);
  const neck = bone(root, /NeckTwist01_/);
  if (chest && neck) {
    const n = worldPos(neck);
    const badgeY = n.y - 0.2;
    // Find the front of her chest at that height: a ray from in front of her, straight back.
    const meshes: THREE.Object3D[] = [];
    root.traverse((o) => (o as THREE.Mesh).isMesh && o.parent && meshes.push(o));
    const ray = new THREE.Raycaster(v(n.x, badgeY, n.z + 1), v(0, 0, -1));
    const hit = ray.intersectObjects(meshes, false)[0];
    const front = hit ? hit.point.z : n.z + 0.1;
    const g = new THREE.Group();
    // The card: white, with her name.
    const card = labelPlane(['B. VENN', 'ENGINEER', 'HALDEN'], 0.05, 0.07, { bg: '#f2efe6', color: '#1d2640', font: 34 });
    // A lit material (the label's own one ignores light and glows in the dark room).
    const lit = new THREE.MeshStandardMaterial({ map: (card.material as THREE.MeshBasicMaterial).map, roughness: 0.6 });
    card.material = glow ?? lit;
    card.position.set(n.x, badgeY, front + 0.012);
    card.rotation.x = -0.12; // It lies a little on the slope of her chest.
    g.add(card);
    const clip = new THREE.Mesh(rbox(0.014, 0.01, 0.006, 0.002), m(mat(0x8a8f98, { flat: false, metalness: 0.6, roughness: 0.4 })));
    clip.position.set(n.x, badgeY + 0.04, front + 0.012);
    g.add(clip);
    // The lanyard: from each side of her neck, down over the collarbones to the clip.
    const strap = m(mat(0x2a4a7a, { flat: false, roughness: 0.8 }));
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        v(n.x + s * 0.05, n.y + 0.01, n.z - 0.005),
        v(n.x + s * 0.06, n.y - 0.04, n.z + 0.05),
        v(n.x + s * 0.035, badgeY + 0.08, front + 0.01),
        v(n.x + s * 0.004, badgeY + 0.045, front + 0.012),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0025, 5, false), strap));
    }
    root.add(g);
    chest.attach(g);
  }

  // ---------- A tablet in her right hand (her right is -x when she faces +z) ----------
  const hand = bone(root, /R_Hand_/);
  if (hand) {
    const h = worldPos(hand);
    const g = new THREE.Group();
    const body = new THREE.Mesh(rbox(0.012, 0.26, 0.19, 0.008), m(mat(0x22252c, { flat: false, roughness: 0.4, metalness: 0.3 })));
    g.add(body);
    // The screen on the outer side, softly lit.
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.235), glow ?? mat(0x1a3a4a, { flat: false, emissive: 0x2a8aa8, emissiveIntensity: 0.6, roughness: 0.2 }));
    screen.rotation.y = -Math.PI / 2;
    screen.position.x = -0.0065;
    g.add(screen);
    // Held by its top edge, on the outside of her thigh, a little forward.
    g.position.set(h.x - 0.03, h.y - 0.1, h.z + 0.03);
    root.add(g);
    hand.attach(g);
  }
}
