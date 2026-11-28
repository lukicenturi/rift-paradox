/**
 * The hangar and the comms tower (act 2 and act 4), north-east of the station.
 * Dosh works here in the past. The comm array's relay is in a cabinet at the foot of the tower.
 */
import * as THREE from 'three';
import type { BuildContext } from './Layout';
import { wall, floorAndCeiling, ROOMS } from './Layout';
import type { WorldContext } from '../state/Causality';
import { materials, mat, glow, PALETTE } from './Materials';
import { rbox, mesh, group, labelPlane } from './Geo';
import { Screen, drawReadout } from './Screen';
import type { Emitter } from './Station';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const HANGAR_HEIGHT = 5.5;

export const HANGAR_ANCHORS = {
  dosh: V(15.2, 1.6, -13.4),
  bench: V(13.1, 1.1, -11.2),
  governor: V(13.1, 1.15, -11.6),
  doshNote: V(13.1, 1.1, -10.2),
  commsDesk: V(27.0, 1.3, -11),
  wrench: V(21.5, 0.1, -18.5),
  wren: V(20.5, 1.4, -15),
  wrenCell: V(22.4, 1.1, -15),
  cabinet: V(30.55, 1.3, -14),
  tower: V(31.5, 6, -14),
};

export function buildHangar(bc: BuildContext, emitters: Emitter[]): void {
  const m = materials();
  const P = bc.props;
  const r = ROOMS.hangar;
  const H = HANGAR_HEIGHT;
  wall(bc, r.minX, r.minZ, r.maxX, r.minZ, { height: H });
  wall(bc, r.minX, r.minZ, r.minX, r.maxZ, { height: H });
  wall(bc, r.maxX, r.minZ, r.maxX, r.maxZ, { height: H });
  wall(bc, r.minX, r.maxZ, r.maxX, r.maxZ, { height: H, gaps: [{ from: 4, to: 12 }] });
  floorAndCeiling(bc, r, H);
  // Floor markings for the shuttle bay.
  const bay = mesh(new THREE.RingGeometry(3.6, 3.9, 40).rotateX(-Math.PI / 2), mat(PALETTE.mutedYellow), 20.5, 0.02, -15, bc.scene);
  bay.renderOrder = 1;

  // ---------- The Wren: Dosh's shuttle (only in the past) ----------
  const wren = group(undefined, 20.5, 0, -15);
  mesh(rbox(3.2, 1.6, 6, 0.6), mat(PALETTE.cream), 0, 1.2, 0, wren);
  mesh(rbox(3.3, 0.3, 6.1, 0.12), mat(PALETTE.orange), 0, 1.3, 0, wren);
  mesh(rbox(2.2, 0.7, 1.2, 0.3), mat(0x9fd8e0, { emissive: 0x4a8a90, emissiveIntensity: 0.5 }), 0, 1.7, -2.6, wren);
  mesh(rbox(5.4, 0.15, 1.4, 0.07), mat(PALETTE.cream), 0, 1.1, 1.8, wren);
  mesh(new THREE.CylinderGeometry(0.4, 0.6, 0.8, 10).rotateX(Math.PI / 2), m.hullDark, 0, 1.2, 3.3, wren);
  const name = labelPlane(['WREN'], 1.0, 0.3, { bg: 'transparent', color: '#1d2640', font: 120 });
  name.position.set(1.62, 1.5, 0.6);
  name.rotation.y = Math.PI / 2;
  wren.add(name);
  // The main cell: a glowing cylinder in a hatch on the side.
  const cellOn = glow(0x9ff0ff, 2.2);
  const cellHatch = mesh(rbox(0.1, 0.6, 0.9, 0.04), m.hullDark, 1.62, 1.0, 0, wren);
  const wrenCell = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 12).rotateX(Math.PI / 2), cellOn, 1.7, 1.0, 0, wren);
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6), m.metal, s * 1.1, 0.5, 1.5, wren).rotation.x = 0.3;
  P.prop('wren', { wren }, (c) => (c.timeline === 'past' ? 'wren' : ''), V(20.5, 1, -15));
  bc.col.box(20.5, -15, 3.4, 6.2, (c) => c.timeline === 'past');
  P.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const out = c.facts.governorCell === 'wren' || c.facts.carriedCell === 'wren';
    wrenCell.visible = !out;
    cellHatch.rotation.y += ((out ? -1.2 : 0) - cellHatch.rotation.y) * Math.min(1, _dt * 5);
    (cellOn as THREE.MeshStandardMaterial).emissiveIntensity = 1.8 + Math.sin(time * 2) * 0.4;
  });

  // ---------- Dosh's bench, the governor prototype, his things ----------
  const bench = group(bc.scene, 13.1, 0, -11.2);
  mesh(rbox(1.3, 0.12, 3.4, 0.04), m.wood, 0, 0.95, 0, bench);
  for (const [x, z] of [
    [-0.5, -1.5],
    [0.5, -1.5],
    [-0.5, 1.5],
    [0.5, 1.5],
  ])
    mesh(rbox(0.1, 0.95, 0.1, 0.02), m.trim, x, 0.47, z, bench);
  mesh(rbox(0.5, 0.3, 0.4, 0.04), mat(PALETTE.rust), 0.1, 1.16, 1.0, bench);
  bc.col.box(13.1, -11.2, 1.4, 3.5);
  // A pin-up board above the bench.
  const board = labelPlane(['WREN · service', 'thrusters  ✓', 'cell  97%', 'wrench  ??'], 1.2, 0.8, { bg: '#e8d8b8', color: '#4a3424', font: 34, align: 'left' });
  board.position.set(12.22, 2.2, -12.65); // Between two wall pillars.
  board.rotation.y = Math.PI / 2;
  bc.scene.add(board);

  // The governor: a brass box with a dial and a slot for a cell.
  // The Keeper: a brass box with a dial, a small window with a coil, a carry handle, a cell slot and a name plate.
  // Its front (+z) faces the player: the dial, the window and the plate are all on the front.
  const gov = (installed: boolean) => {
    const g = new THREE.Group();
    const brass = mat(0xc9a050, { metalness: 0.35, roughness: 0.45 });
    mesh(rbox(0.56, 0.4, 0.42, 0.06), brass, 0, 0.2, 0, g);
    mesh(rbox(0.6, 0.05, 0.46, 0.02), mat(0x6a4a22), 0, 0.02, 0, g);
    // The dial (left) and its needle.
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20).rotateX(Math.PI / 2), mat(0xf0e6cc), -0.13, 0.22, 0.215, g);
    mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 20), mat(0x6a4a22), -0.13, 0.22, 0.225, g);
    mesh(new THREE.BoxGeometry(0.012, 0.08, 0.01), mat(0xb03a2a), -0.13, 0.25, 0.235, g);
    // The window with a coil behind it (it glows when the Keeper runs).
    mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 16), mat(0x6a4a22), 0.13, 0.24, 0.215, g);
    mesh(new THREE.CircleGeometry(0.065, 16), installed ? glow(0x7aff9a, 1.6) : mat(0x2a3a3a, { roughness: 0.2 }), 0.13, 0.24, 0.212, g);
    // The name plate under them.
    const plate = labelPlane(['KEEPER', 'D. OKAFOR · 2611-04'], 0.36, 0.09, { bg: '#2a1e10', color: '#f0d090', font: 46 });
    plate.position.set(0, 0.08, 0.212);
    g.add(plate);
    // A carry handle on top, and the cell slot (it shows the cell's light when installed).
    mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 16, Math.PI), mat(0x3a2a18), 0, 0.4, 0, g);
    mesh(rbox(0.16, 0.04, 0.16, 0.02), installed ? glow(0x9ff0ff, 1.4) : mat(0x1a1612), 0.18, 0.41, -0.08, g);
    return g;
  };
  const govBench = gov(false);
  govBench.position.set(13.1, 1.01, -11.6);
  govBench.rotation.y = Math.PI / 2; // The bench stands against the west wall: the front faces into the hangar.
  P.prop('governor-bench', { gov: govBench }, (c) => (c.timeline === 'past' && !c.facts.hasGovernor ? 'gov' : ''), HANGAR_ANCHORS.governor.clone());
  // The governor at the containment console (past, when installed). It stays there in the present.
  const govConsole = gov(true);
  govConsole.position.set(5.0, 1.11, -14.0);
  P.prop('governor-console', { gov: govConsole }, (c) => (c.d.governorActive && c.timeline !== 'future' ? 'gov' : ''), V(5, 1.2, -14));

  // In the present, when Dosh stayed: his wrench and a note on the bench.
  const left = new THREE.Group();
  left.position.set(13.1, 1.01, -10.2);
  mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.13, 10).translate(0, 0.065, 0), mat(PALETTE.teal), 0.3, 0, 0.3, left);
  const note = labelPlane(['Gone fishing.', 'D.'], 0.34, 0.22, { bg: '#f2e6c8', color: '#5a3a26', font: 46 });
  note.rotation.x = -Math.PI / 2;
  note.position.set(-0.1, 0.01, 0);
  left.add(note);
  const wrenchGeo = () => {
    const g = new THREE.Group();
    const steel = mat(0x8a7a6a, { metalness: 0.4, roughness: 0.7 });
    mesh(rbox(0.05, 0.03, 0.42, 0.01), steel, 0, 0.015, 0, g);
    const head = mesh(new THREE.TorusGeometry(0.05, 0.018, 6, 12, Math.PI * 1.5).rotateX(Math.PI / 2), steel, 0, 0.015, 0.24, g);
    head.rotation.y = Math.PI * 0.25;
    return g;
  };
  const benchWrench = wrenchGeo();
  benchWrench.position.set(0.2, 0, -0.3);
  left.add(benchWrench);
  P.prop('dosh-left', { left }, (c) => (c.timeline === 'present' && c.d.doshStayed ? 'left' : ''), HANGAR_ANCHORS.doshNote.clone());

  // The lost wrench on the hangar floor (present), until you give it back to Dosh.
  const floorWrench = wrenchGeo();
  floorWrench.position.copy(HANGAR_ANCHORS.wrench);
  floorWrench.rotation.y = 0.7;
  const glint = mesh(new THREE.SphereGeometry(0.03, 6, 4), glow(0xffe0a0, 3), 0, 0.05, 0.25, floorWrench);
  P.prop(
    'floor-wrench',
    { wrench: floorWrench },
    (c) => (c.timeline === 'present' && !c.facts.wrenchReturned && !c.facts.hasWrench ? 'wrench' : ''),
    HANGAR_ANCHORS.wrench.clone(),
  );
  P.animators.push((_dt, time) => {
    glint.scale.setScalar(0.6 + Math.max(0, Math.sin(time * 2.5)) * 1.2);
  });

  // ---------- The comms desk ----------
  const desk = group(bc.scene, 27.3, 0, -11);
  desk.rotation.y = -Math.PI / 2;
  mesh(rbox(2.2, 1.0, 0.7, 0.06), m.hullDark, 0, 0.5, 0, desk);
  mesh(rbox(2.3, 0.1, 0.8, 0.04), m.trim, 0, 1.03, 0, desk);
  const commsScreen = new Screen(1.4, 0.75, 512);
  commsScreen.mesh.position.set(0, 1.65, -0.15);
  commsScreen.mesh.rotation.x = -0.2;
  desk.add(commsScreen.mesh);
  bc.col.box(27.3, -11, 0.8, 2.3);
  P.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const blink = Math.sin(time * 4) > 0;
    if (c.timeline === 'past') {
      drawReadout(
        commsScreen,
        c.facts.commsRepaired
          ? { title: 'COMM ARRAY · ONLINE', rows: [{ label: 'SENT', value: '214', unit: 'MSG', tone: 'good' }], foot: blink ? '> READ' : '  READ', footTone: 'good' }
          : { title: 'COMM ARRAY · DOWN', rows: [{ label: 'WAITING', value: '214', unit: 'MSG', tone: 'warn' }], foot: 'RELAY FAULT SINCE 2608', footTone: 'bad' },
      );
    } else if (c.timeline === 'present') {
      drawReadout(
        commsScreen,
        c.d.letterDelivered
          ? { title: 'ARCHIVE', rows: [{ label: 'DELIVERED', value: '214', unit: 'MSG', tone: 'info' }], foot: blink ? 'ALL SENT IN 2614 · READ' : 'ALL SENT IN 2614', footTone: 'info' }
          : { title: 'ARCHIVE', rows: [{ label: 'UNSENT', value: '214', unit: 'MSG', tone: 'warn' }], foot: blink ? '1 PERSONAL · 2608 · READ' : '1 PERSONAL · 2608', footTone: 'warn' },
      );
    } else commsScreen.set({ lines: [], color: '#000', bg: '#080a0c' });
  });

  // ---------- The hangar door (jammed half shut after the station died) ----------
  const leaf = new THREE.Group();
  mesh(rbox(3.6, 4.2, 0.25, 0.06), mat(PALETTE.orange), 17.9, 2.1, -6, leaf).rotation.z = 0.04;
  mesh(new THREE.BoxGeometry(3.4, 0.2, 0.28), mat(PALETTE.navy), 17.9, 0.6, -6, leaf);
  P.prop('hangar-door', { leaf }, (c) => (c.timeline === 'past' ? '' : 'leaf'), V(18, 2, -6));
  bc.col.box(17.9, -6, 3.6, 0.4, (c) => c.timeline !== 'past');

  // ---------- The comms tower and the relay cabinet ----------
  const tower = group(bc.scene, 31.5, 0, -14);
  for (const [x, z] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ]) {
    const leg = mesh(new THREE.CylinderGeometry(0.06, 0.09, 12, 6), m.metal, x * 0.6, 6, z * 0.6, tower);
    leg.rotation.set(-z * 0.06, 0, x * 0.06);
  }
  for (let i = 1; i < 6; i++) mesh(new THREE.BoxGeometry(0.9 - i * 0.05, 0.06, 0.9 - i * 0.05), m.metal, 0, i * 2, 0, tower);
  const dishFor = (kind: 'up' | 'bent') => {
    const g = new THREE.Group();
    g.position.set(31.5, 12, -14);
    const head = group(g);
    const bowl = mesh(new THREE.SphereGeometry(1.4, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), mat(PALETTE.cream, { side: THREE.DoubleSide }), 0, 0, 0, head);
    bowl.rotation.x = Math.PI * 0.6;
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 4), m.metal, 0, 0.3, 0.5, head).rotation.x = 1.0;
    if (kind === 'bent') head.rotation.set(1.1, 0.4, 0.7);
    g.userData.head = head;
    return g;
  };
  const dishUp = dishFor('up');
  P.prop('tower-dish', { up: dishUp, bent: dishFor('bent') }, (c) => (c.timeline === 'past' || c.d.letterDelivered ? 'up' : 'bent'), V(31.5, 12, -14));
  const beaconOn = glow(0xff5040, 3);
  const beaconOff = mat(0x331a18);
  const towerLamp = mesh(new THREE.SphereGeometry(0.12, 8, 6), beaconOff, 31.5, 12.4, -14, bc.scene);
  bc.col.circle(31.5, -14, 0.9);
  P.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const live = c.timeline === 'past' && c.facts.commsRepaired;
    if (live) (dishUp.userData.head as THREE.Object3D).rotation.y += dt * 0.4;
    towerLamp.material = live && Math.sin(time * 3) > 0.3 ? beaconOn : beaconOff;
  });
  // The relay cabinet at the foot of the tower, facing west.
  const cab = group(bc.scene, 30.6, 0, -14);
  mesh(rbox(0.5, 1.6, 1.0, 0.06), m.hullDark, 0, 0.8, 0, cab);
  const cabLamp = mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x333333), -0.27, 1.45, 0.3, cab);
  const cabSign = labelPlane(['RELAY', 'ARRAY 7'], 0.5, 0.26, { bg: '#1d2640', color: '#e3c565', font: 44 });
  cabSign.position.set(-0.26, 1.2, 0);
  cabSign.rotation.y = -Math.PI / 2;
  cab.add(cabSign);
  bc.col.box(30.6, -14, 0.6, 1.1);
  const okLamp = glow(0x7aff9a, 2);
  const badLamp = glow(0xff4030, 2);
  P.animators.push((_dt, _t, ctxOf, t) => {
    const c = ctxOf(t);
    cabLamp.material = c.timeline !== 'past' ? beaconOff : c.facts.commsRepaired ? okLamp : badLamp;
  });
  emitters.push({ pos: V(30.3, 1.3, -13.8), kind: 'sparks', rate: 1.5, active: (c: WorldContext) => c.timeline === 'past' && !c.facts.commsRepaired });

  // A sign post near the landing pad: the hangar is out of sight behind the station.
  const post = group(bc.scene, 9, 0, 27);
  mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6), m.trim, 0, 1.2, 0, post);
  const arrow = labelPlane(['HANGAR · COMMS  →'], 1.8, 0.34, { bg: '#1d2640', color: '#e3c565', font: 70 });
  arrow.position.set(0, 2.1, 0.05);
  post.add(arrow);
  const arrow2 = labelPlane(['↑  STATION'], 1.2, 0.3, { bg: '#1d2640', color: '#e3c565', font: 70 });
  arrow2.position.set(0, 1.7, 0.05);
  post.add(arrow2);
  post.rotation.y = -0.35;
  bc.col.circle(9, 27, 0.25);
}
