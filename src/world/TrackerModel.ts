/**
 * The signal tracker: one model for every place it appears (in the hand, on the ground, in the reflection,
 * on the desk in 2914). A dark body, a brass frame round the screen, three buttons, a short antenna, rubber grips.
 * It stands upright with the screen facing +z. Size: 0.15 × 0.2 m.
 */
import * as THREE from 'three';
import { rbox } from './Geo';

export interface TrackerParts {
  group: THREE.Group;
  screen: THREE.Mesh;
  tip: THREE.Mesh;
}

export function buildTrackerModel(screenMat: THREE.Material, tipMat?: THREE.Material): TrackerParts {
  const group = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x2c313c, roughness: 0.45, metalness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc49a52, roughness: 0.35, metalness: 0.85 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.9 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  add(rbox(0.15, 0.2, 0.034, 0.014), body, 0, 0, 0);
  add(rbox(0.128, 0.128, 0.008, 0.006), brass, 0, 0.022, 0.017);
  const screen = add(new THREE.PlaneGeometry(0.112, 0.112), screenMat, 0, 0.022, 0.0215);
  for (const [x, c] of [
    [-0.035, 0xd84a30],
    [0, 0xc49a52],
    [0.035, 0x6fb0a0],
  ] as const)
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }), x, -0.068, 0.018);
  add(new THREE.CylinderGeometry(0.005, 0.007, 0.07, 8), brass, 0.058, 0.13, 0);
  const tip = add(new THREE.SphereGeometry(0.009, 10, 8), tipMat ?? new THREE.MeshBasicMaterial({ color: 0xff8040 }), 0.058, 0.167, 0);
  add(rbox(0.02, 0.16, 0.04, 0.008), rubber, -0.083, -0.005, 0);
  add(rbox(0.02, 0.16, 0.04, 0.008), rubber, 0.083, -0.005, 0);
  return { group, screen, tip };
}
