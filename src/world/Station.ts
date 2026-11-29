/**
 * Halden Station. This file builds the station and registers all timeline props,
 * lights, colliders and particle emitters. Each object reads the causal model,
 * so its look in each timeline comes from the history.
 */
import * as THREE from 'three';
import type { WorldContext } from '../state/Causality';
import type { Timeline } from '../state/types';
import { PropSystem } from './TimelineProps';
import { CollisionWorld } from './Colliders';
import { BuildContext, ROOMS, RoomName, buildHall, buildRooms, domeGeometry, HALL_HEIGHT, ROOM_HEIGHT } from './Layout';
import { buildTerrain, buildExterior, buildRadiator, setRadiator } from './Exterior';
import { materials, mat, glow, tinted, PALETTE } from './Materials';
import { rbox, mesh, group, labelPlane, pipeBetween, rockGeo, wobble } from './Geo';
import { dressRoom, DressingKind, particleField, trackField, fieldMaterials, rng, Rect } from './Dressing';
import { Screen, drawReadout } from './Screen';
import { drawSeg } from '../ui/SevenSeg';
import { makeBellaTree } from './BellaTree';
import { buildRiftPoster } from './RiftPoster';
import { coolingReadings, PRESSURE_LIMIT, TEMP_LIMIT } from '../dialogue/readables';
import { buildSigns, buildMapBoard } from './Signs';
import { buildHangar, HANGAR_HEIGHT } from './Hangar';
import { buildLander, LANDER_ANCHORS } from './Lander';
import { buildRemains } from './Remains';
import { buildSeamPit } from './SeamPit';
import { buildAnchor } from './Anchor';
import { familyPhoto } from '../ui/Illustrations';
import { genProc, couplerUpright } from '../state/GeneratorProcedure';
import { recyclerCall } from '../state/RecyclerCall';
import { GLYPHS, RING1 } from '../state/glyphs';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Positions that the interaction, audio and mission systems use. */
export const ANCHORS = {
  spawn: LANDER_ANCHORS.wake.clone(),
  collapse: V(0, 1.4, 25.2),
  /** On the hall wall, just left of the air machine. */
  breaker: V(-2.5, 1.4, -1.7),
  /** In front of Bella's air machine: against the north wall of the hall, between the two doors, behind her tree. */
  recycler: V(-0.8, 1.2, -0.45),
  /** The tree's planter: in the middle of the hall, in front of the wall between the workshop and control room doors. */
  planter: V(-0.8, 1, 3.4),
  generator: V(-17, 1.4, 8),
  coupler: V(-14.75, 1.5, 8),
  genTerminal: V(-13, 1.3, 2.75),
  valveA: V(14.5, 1.5, 2.55),
  valveB: V(17.5, 1.5, 2.55),
  gauge: V(16, 2.3, 2.3),
  coolingTerminal: V(12.5, 1.3, 13.25),
  reservoir: V(19.5, 1.5, 11),
  shutterLever: V(23.9, 1.6, 11.1),
  radiator: V(23.4, 1.8, 8),
  bench: V(-13, 1.1, -8),
  lantern: V(-6.2, 1.4, -8.6),
  locker: V(-13.6, 1.4, -3.6),
  survey: V(-3.25, 1.6, -8.6),
  controlDoor: V(4, 1.5, -9.75),
  bellaNote: V(5.05, 1.35, -9.62),
  console: V(4, 1.2, -14.2),
  /** The generator's control stand (start/stop lever) and the shield's backup switch. */
  genLever: V(-12.9, 1.25, 10.8),
  backupSwitch: V(2.85, 1.2, -13.98),
  beacon: V(4, 2.4, -18),
  memorial: V(8, 0.9, 30.2),
  doshMemorial: V(11.2, 0.9, 30.6),
  archive: V(8.6, 1.3, -14.3),
  ring2: V(-6.65, 1.75, -8.15),
  ring3: V(-5.75, 1.75, -8.15),
  lanternScreen: V(-7.4, 1.5, -8.0),
  map: V(-5.2, 1.9, 17.7),
};

export interface Emitter {
  pos: THREE.Vector3;
  kind: 'sparks' | 'spray' | 'drip' | 'ember' | 'steam' | 'mote';
  rate: number;
  active: (c: WorldContext) => boolean;
  area?: Rect;
}

export interface StationRefs {
  emitters: Emitter[];
  /** The model rotation of the generator rotor, for audio. */
  generatorRotor: THREE.Object3D;
}

function lookKey(c: WorldContext): string {
  if (c.timeline === 'past') return 'past';
  if (c.timeline === 'present') return 'present-' + c.d.presentLook;
  return 'future-' + c.d.futureLook;
}

function dressingFor(c: WorldContext): string {
  const k = lookKey(c);
  if (k === 'past') return 'tidy';
  if (k === 'present-burned' || k === 'future-ash') return 'burned';
  if (k === 'present-powered') return c.d.seamOpen ? 'debrisSeam' : 'debris';
  if (k.startsWith('present')) return 'debris';
  return { 'future-overgrown': 'moss', 'future-frozen': 'ice', 'future-seam': 'crystal' }[k] ?? 'debris';
}

const GEN_STAND = { x: -12.9, z: 10.8 };

const roomCenter = (r: Rect, y = 1.5) => V((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);

export function buildStation(scene: THREE.Scene, props: PropSystem, col: CollisionWorld): StationRefs {
  const bc: BuildContext = { scene, props, col };
  const m = materials();
  const emitters: Emitter[] = [];

  buildTerrain(bc);
  buildExterior(bc);
  buildHall(bc);
  buildRooms(bc);
  buildHangar(bc, emitters);
  buildLander(bc, emitters);
  buildRemains(bc);
  buildSeamPit(bc);
  buildAnchor(bc);
  buildRiftPoster(bc);

  // ---------- Room dressing for each look ----------
  let seed = 1;
  for (const [name, r] of Object.entries(ROOMS) as [RoomName, Rect][]) {
    const h = name === 'hall' ? HALL_HEIGHT : name === 'tunnel' ? 3.6 : name === 'hangar' ? HANGAR_HEIGHT : ROOM_HEIGHT;
    const inner: Rect = name === 'hall' ? { minX: -8.5, maxX: 8.5, minZ: -0.5, maxZ: 16.5 } : r;
    const kinds: DressingKind[] = ['tidy', 'debris', 'burned', 'moss', 'ice', 'crystal'];
    const variants: Record<string, THREE.Object3D> = {};
    for (const k of kinds) variants[k] = dressRoom(name === 'tunnel' && k === 'tidy' ? 'none' : k, inner, seed++, h);
    const ds = new THREE.Group();
    ds.add(dressRoom('debris', inner, seed++, h));
    const sc = dressRoom('crystal', inner, seed++, h);
    sc.scale.setScalar(0.5);
    sc.position.set(((inner.minX + inner.maxX) / 2) * 0.5, 0, ((inner.minZ + inner.maxZ) / 2) * 0.5);
    ds.add(sc);
    variants.debrisSeam = ds;
    props.prop('dress-' + name, variants, dressingFor, roomCenter(r));
  }

  // ---------- Floating particles (dust in the present, spores in the future, motes in the past) ----------
  const stationRect: Rect = { minX: -22, maxX: 22, minZ: -22, maxZ: 26 };
  const fields = {
    past: trackField(particleField(stationRect, 500, 0xffd08a, { size: 2.2, rise: 0.04, opacity: 0.35 })),
    present: trackField(particleField(stationRect, 700, 0xb8c8d8, { size: 2.0, rise: -0.02, opacity: 0.3 })),
    ember: trackField(particleField(stationRect, 500, 0xff7a3a, { size: 2.6, rise: 0.3, opacity: 0.7 })),
    spore: trackField(particleField(stationRect, 600, 0xc8f08a, { size: 3.0, rise: 0.08, opacity: 0.55 })),
    snow: trackField(particleField({ minX: -60, maxX: 60, minZ: -60, maxZ: 70 }, 1500, 0xeaf6ff, { size: 2.4, rise: -0.6, height: 14, opacity: 0.6 })),
    seam: trackField(particleField(stationRect, 700, 0xc8a0ff, { size: 3.2, rise: 0.15, opacity: 0.6 })),
  };
  for (const f of Object.values(fields)) {
    f.visible = false;
    scene.add(f);
  }
  props.animators.push((_dt, time, ctxOf, t) => {
    for (const fm of fieldMaterials) fm.uniforms.time.value = time;
    const c = ctxOf(t);
    const k = lookKey(c);
    fields.past.visible = k === 'past';
    fields.present.visible = k === 'present-dark' || k === 'present-powered' || k === 'present-flooded';
    fields.ember.visible = k === 'present-burned' || k === 'future-ash';
    fields.spore.visible = k === 'future-overgrown';
    fields.snow.visible = k === 'future-frozen';
    fields.seam.visible = k === 'future-seam';
  });

  // ---------- The dome over the hall ----------
  const domeMat = tinted(0xd8ccb0, { side: THREE.DoubleSide, map: undefined });
  const ribMat = m.trim;
  const glassMat = mat(0x9fd0d8, { transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.3, emissive: 0x10202a, emissiveIntensity: 0.2, side: THREE.DoubleSide });
  glassMat.depthWrite = false;
  const iceGlass = mat(0xdaf2fa, { transparent: true, opacity: 0.8, roughness: 0.1, side: THREE.DoubleSide });
  const rr = rng(5);
  const brokenSet = new Set<string>();
  const ruinSet = new Set<string>();
  for (let ri = 0; ri < 4; ri++)
    for (let s = 0; s < 16; s++) {
      const v = rr();
      if (v < 0.22 || (ri === 0 && s % 3 === 0)) brokenSet.add(ri + ':' + s);
      if (v < 0.5 || ri === 0) ruinSet.add(ri + ':' + s);
    }
  const makeDome = (missing: Set<string>, glass: THREE.Material | null, extra?: THREE.Material) => {
    const d = domeGeometry((ri, s) => missing.has(ri + ':' + s), glass !== null);
    const g = new THREE.Group();
    if (d.panels) g.add(new THREE.Mesh(d.panels, extra ?? domeMat));
    g.add(new THREE.Mesh(d.ribs, ribMat));
    if (d.glass && glass) g.add(new THREE.Mesh(d.glass, glass));
    g.position.set(0, HALL_HEIGHT, 8);
    return g;
  };
  const emptySet = new Set<string>();
  props.prop(
    'dome',
    {
      intact: makeDome(emptySet, glassMat),
      broken: makeDome(brokenSet, null),
      ruin: makeDome(ruinSet, null),
      frozen: makeDome(brokenSet, iceGlass),
    },
    (c) => {
      if (c.timeline === 'past') return 'intact';
      if (c.timeline === 'present') return c.d.burned ? 'ruin' : 'broken';
      return c.d.futureLook === 'frozen' ? 'frozen' : 'ruin';
    },
    V(0, 8, 8),
  );

  // ---------- Hall: the garden planter and its tree ----------
  const planter = group(scene, ANCHORS.planter.x, 0, ANCHORS.planter.z);
  mesh(wobble(new THREE.CylinderGeometry(1.3, 1.4, 0.6, 14), 0.05, 2), m.trim, 0, 0.3, 0, planter);
  mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 14), mat(0x4a3324), 0, 0.58, 0, planter);
  col.circle(ANCHORS.planter.x, ANCHORS.planter.z, 1.45);
  // Bella's tree (from Tessaly): its own model, one look for each time and history. The same seed every time,
  // so the young tree of 2614 and the big tree of 2914 have the same shape of trunk.
  const treeVariants: Record<string, THREE.Object3D> = {
    sapling: makeBellaTree('young', 21),
    dead: makeBellaTree('dead', 21),
    big: makeBellaTree('big', 21),
    giant: makeBellaTree('huge', 21),
    ice: makeBellaTree('ice', 21),
    charred: makeBellaTree('burned', 21),
    crystal: makeBellaTree('crystal', 21),
  };
  for (const t of Object.values(treeVariants)) t.position.y = 0.6;
  props
    .prop(
      'garden-tree',
      treeVariants,
      (c) => {
        if (c.timeline === 'past') return 'sapling';
        if (c.timeline === 'present') return c.d.burned ? 'charred' : c.d.gardenAlive ? 'big' : 'dead';
        const fl = c.d.futureLook;
        if (fl === 'overgrown') return c.d.gardenAlive ? 'giant' : 'dead';
        return { frozen: 'ice', ash: 'charred', seam: 'crystal' }[fl] ?? 'dead';
      },
      ANCHORS.planter.clone(),
    )
    .root.position.set(ANCHORS.planter.x, 0, ANCHORS.planter.z);

  // A small brass plate on the planter (all times).
  const plate = labelPlane(['B. VENN · TREE', 'A seed from Tessaly'], 0.5, 0.2, { bg: '#b08a4a', color: '#2a1e10', font: 40 });
  plate.position.set(0, 0.38, 1.36);
  planter.add(plate);

  // ---------- Hall (present): the fallen dome on the north wall ----------
  // In the present a long piece of the broken dome lies along the north wall of the hall, with a pile of rocks.
  // It blocks the workshop door and the control room door. If the tree lived (Bella's air machine ran in 2614),
  // its roots grew into the rocks and hold them back: a low gap stays open at each door.
  const slabMat = tinted(0xd8ccb0, { side: THREE.DoubleSide });
  const makeSlab = () => {
    // A dome panel: a big plate with a bent rib along its top edge and a broken corner.
    const sl = new THREE.Group();
    mesh(rbox(3.4, 2.6, 0.18, 0.05), slabMat, 0, 0, 0, sl);
    mesh(rbox(3.5, 0.16, 0.26, 0.05), m.trim, 0, 1.3, 0, sl);
    mesh(rbox(0.16, 2.6, 0.24, 0.05), m.trim, -1.7, 0, 0, sl);
    mesh(rbox(0.9, 0.9, 0.2, 0.04), slabMat, 1.4, -1.0, 0.12, sl).rotation.z = 0.5;
    return sl;
  };
  /** The four panels along the wall (x of each center). The doors: workshop x -6.2 to -4, corridor x 2 to 6. */
  const PANELS = [-5.2, -1.8, 1.6, 5.0];
  const WORKSHOP_X = -5.1;
  const CORRIDOR_X = 4;
  const rock = (r: () => number, x: number, y: number, z: number, size: number, seed: number, into: THREE.Object3D) =>
    mesh(rockGeo(size, seed), r() < 0.5 ? m.rubble : m.rockDark, x, y, z, into).rotation.set(r() * 3, r() * 3, 0);

  const fallenDown = new THREE.Group();
  {
    // All four panels lean against the wall, low, on a long pile of rocks.
    PANELS.forEach((x, i) => {
      const sl = makeSlab();
      // The panel between the doors rests on top of the air machine.
      sl.position.set(x, i === 1 ? 2.75 : 1.25 + (i % 2) * 0.1, -1.2);
      sl.rotation.set(-0.32, (i % 2 ? -1 : 1) * 0.04, (i - 1.5) * 0.03);
      fallenDown.add(sl);
    });
    const rr = rng(77);
    for (let i = 0; i < 34; i++) {
      const sz = 0.2 + rr() * 0.55;
      const x = -6.6 + rr() * 13.2;
      // Keep the front of the air machine free: its note must stay readable.
      const z = x > -2.2 && x < 0.6 ? -0.4 + rr() * 1.0 : -1.4 + rr() * 2.0;
      rock(rr, x, sz * 0.3, z, x > -2.2 && x < 0.6 ? Math.min(sz, 0.3) : sz, i + 40, fallenDown);
    }
  }

  const fallenHeld = new THREE.Group();
  {
    // The panels over the doors rest higher, on arches of root. The panel between the doors stays low.
    PANELS.forEach((x, i) => {
      const overDoor = i !== 1;
      const sl = makeSlab();
      sl.position.set(x, overDoor ? 2.3 : 2.75, -1.2);
      sl.rotation.set(-0.32, (i % 2 ? -1 : 1) * 0.04, (i - 1.5) * 0.03);
      fallenHeld.add(sl);
    });
    const rr = rng(78);
    // The rocks: between the doors, at the outer sides, and on top of the root arches. The doorways stay free.
    for (let i = 0; i < 16; i++) {
      const sz = 0.25 + rr() * 0.45;
      // At the two sides of the air machine.
      const x = i % 2 ? -3.5 + rr() * 1.3 : 0.45 + rr() * 1.1;
      rock(rr, x, sz * 0.3, -1.5 + rr() * 1.5, sz, i + 60, fallenHeld);
    }
    for (const x of [-6.75, 6.7]) for (let i = 0; i < 4; i++) rock(rr, x + (rr() - 0.5) * 0.5, 0.2 + i * 0.25, -1.3 + rr() * 0.8, 0.3 + rr() * 0.2, i + 80, fallenHeld);
    for (const [cx, half] of [
      [WORKSHOP_X, 1.1],
      [CORRIDOR_X, 2.05],
    ]) {
      for (let i = 0; i < 5; i++) {
        const sz = 0.18 + rr() * 0.2;
        rock(rr, cx + (rr() - 0.5) * half * 1.6, 1.2 + rr() * 0.15, -0.95 + (rr() - 0.5) * 0.3, sz, i + 90, fallenHeld);
      }
    }
    // The roots: out of the planter, along the floor to the wall, then up and over each door as an arch.
    const T = ANCHORS.planter;
    const bark = mat(0x6b4a2e, { flat: true });
    const root = (pts: THREE.Vector3[], r: number, seed: number) => {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      mesh(wobble(new THREE.TubeGeometry(curve, 64, r, 7, false), 0.035, seed), bark, 0, 0, 0, fallenHeld);
    };
    const arch = (cx: number, half: number, z: number) => [
      V(cx + half + 0.15, 0.08, z + 0.15),
      V(cx + half, 0.75, z),
      V(cx + half * 0.55, 1.08, z - 0.05),
      V(cx, 1.13, z - 0.08),
      V(cx - half * 0.55, 1.08, z - 0.05),
      V(cx - half, 0.75, z),
      V(cx - half - 0.15, 0.08, z + 0.15),
    ];
    // To the workshop door (west).
    root([V(T.x - 0.5, 0.55, T.z - 1.2), V(T.x - 1.4, 0.12, T.z - 2.4), V(-3.1, 0.1, 0.0), ...arch(WORKSHOP_X, 1.25, -0.75), V(-7.0, 0.1, -0.2)], 0.2, 11);
    root([V(T.x - 0.3, 0.5, T.z - 1.3), V(-2.4, 0.1, 0.6), ...arch(WORKSHOP_X, 1.32, -0.55).slice(0, 5)], 0.11, 12);
    // To the control room corridor (east).
    root([V(T.x + 0.4, 0.55, T.z - 1.2), V(0.6, 0.12, 1.0), V(1.4, 0.1, -0.2), ...arch(CORRIDOR_X, 2.2, -0.75), V(6.9, 0.1, -0.1)], 0.22, 13);
    root([V(T.x + 0.2, 0.5, T.z - 1.3), V(1.0, 0.1, 0.4), ...arch(CORRIDOR_X, 2.28, -0.55).slice(0, 5)], 0.12, 14);
    // A root along the front of the air machine, into the pile at its side.
    root([V(T.x - 0.2, 0.5, T.z - 1.35), V(-1.4, 0.12, 0.6), V(-2.4, 0.12, -0.2), V(-2.8, 0.6, -1.2)], 0.14, 15);
  }
  props.prop(
    'fallen-dome',
    { down: fallenDown, held: fallenHeld },
    (c) => (c.timeline !== 'present' ? '' : c.d.treeHoldsDome ? 'held' : 'down'),
    V(-0.1, 0.5, -0.8),
  );
  // Without the roots: the whole wall is blocked.
  col.box(-0.1, -0.7, 13.8, 2.6, (c) => c.timeline === 'present' && !c.d.treeHoldsDome);
  // With the roots: the pile between the doors stays solid, and the gaps at the doors are low. Crouch (C) to go through.
  col.box(-1.0, -1.0, 5.0, 2.0, (c) => c.timeline === 'present' && c.d.treeHoldsDome);
  col.lowBox(WORKSHOP_X, -0.9, 2.6, 2.2, (c) => c.timeline === 'present' && c.d.treeHoldsDome);
  col.lowBox(CORRIDOR_X, -0.9, 4.4, 2.2, (c) => c.timeline === 'present' && c.d.treeHoldsDome);

  // ---------- Hall: the sign and a few fixtures ----------
  buildSigns(bc);
  buildMapBoard(bc);
  for (const [x, z, ry] of [
    [-6, 17.4, Math.PI],
    [6, 17.4, Math.PI],
  ]) {
    const bench = group(scene, x, 0, z);
    bench.rotation.y = ry;
    mesh(rbox(2.2, 0.12, 0.6, 0.05), m.wood, 0, 0.5, 0, bench);
    for (const s of [-0.9, 0.9]) mesh(rbox(0.12, 0.5, 0.5, 0.03), m.trim, s, 0.25, 0, bench);
    col.box(x, z - 0.1, 2.3, 0.7);
  }
  // Hanging lamps in the hall.
  const lampOn = glow(0xffcf8a, 2.2);
  const lampOff = mat(0x4a4a50);
  const lamps: THREE.Mesh[] = [];
  for (const [x, z] of [
    [-5, 4],
    [5, 4],
    [-5, 13],
    [5, 13],
  ]) {
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 4), m.metal, x, HALL_HEIGHT - 0.5, z, scene);
    const shade = mesh(new THREE.ConeGeometry(0.45, 0.35, 12, 1, true), m.pipeOrange, x, HALL_HEIGHT - 1.1, z, scene);
    shade.material = m.pipeOrange;
    lamps.push(mesh(new THREE.SphereGeometry(0.16, 10, 8), lampOn, x, HALL_HEIGHT - 1.22, z, scene));
  }
  props.animators.push((_dt, _t, ctxOf, t) => {
    const c = ctxOf(t);
    const on = (c.timeline === 'past' && genProc.phase !== 'stopped') || (c.timeline === 'present' && c.d.presentPowered);
    for (const l of lamps) l.material = on ? lampOn : lampOff;
  });

  // ---------- Hall: the air recycler (Bella's first machine) and its breaker panel ----------
  // The air machine stands against the north wall, behind the tree. Its fan blows clean air at the tree.
  const rec = group(scene, -0.8, 0, -1.25); // The fan faces the tree (+z).
  mesh(rbox(2.2, 2.3, 1.2, 0.15), mat(PALETTE.dustyTeal), 0, 1.15, 0, rec);
  mesh(rbox(2.3, 0.25, 1.3, 0.08), m.trim, 0, 2.35, 0, rec);
  const fanHousing = mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 20), m.metal, 0, 1.25, 0.62, rec);
  fanHousing.rotation.y = 0;
  const fan = group(rec, 0, 1.25, 0.64);
  for (let i = 0; i < 5; i++) {
    const b = mesh(rbox(0.16, 0.55, 0.03, 0.02), mat(PALETTE.cream), 0, 0.28, 0, fan);
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / 5) * Math.PI * 2;
    pivot.add(b);
    fan.add(pivot);
  }
  const recLamp = mesh(new THREE.SphereGeometry(0.09, 8, 6), glow(0xff4030, 2), 0.85, 2.0, 0.62, rec);
  const recLampOk = glow(0x7aff9a, 2);
  const recLampBad = glow(0xff4030, 2);
  const recLampOff = mat(0x333333);
  col.box(-0.8, -1.25, 2.3, 1.3);
  const breaker = group(scene, -2.5, 0, -1.76); // On the hall wall, just left of the air machine.
  breaker.rotation.y = Math.PI / 2; // It faces into the hall (+z).
  mesh(rbox(0.12, 0.9, 0.7, 0.04), m.hullDark, 0, 1.4, 0, breaker);
  const breakerHandle = group(breaker, -0.1, 1.4, 0);
  mesh(rbox(0.12, 0.35, 0.1, 0.03), mat(0xd0402a), -0.05, 0.12, 0, breakerHandle);
  const bl = labelPlane(['RECYCLER', 'BREAKER'], 0.5, 0.22, { bg: '#1d2640', color: '#e3c565', font: 40 });
  bl.position.set(-0.07, 1.95, 0);
  bl.rotation.y = -Math.PI / 2;
  breaker.add(bl);
  // The breaker handle moves on a spring (fast, a small overshoot, then it settles). The fan spins up slowly.
  let handleAngle = 0.4;
  let handleVel = 0;
  let fanSpeed = 0;
  props.animators.push((dt, _t, ctxOf, t) => {
    const c = ctxOf(t);
    const running = c.timeline === 'past' && c.facts.recyclerFixed;
    const target = c.facts.recyclerFixed ? -0.9 : 0.4;
    const step = Math.min(dt, 1 / 30);
    // Pulled too early: the handle goes down, the breaker trips, and the spring throws it back up.
    if (recyclerCall.kick) {
      handleVel -= 26;
      recyclerCall.kick = 0;
    }
    handleVel += ((target - handleAngle) * 140 - handleVel * 11) * step;
    handleAngle += handleVel * step;
    breakerHandle.rotation.z = handleAngle;
    fanSpeed += ((running ? 9 : 0) - fanSpeed) * Math.min(1, dt * (running ? 0.8 : 2));
    // While Bella holds the rotor free, it turns a little in her hands.
    const held = !running && c.timeline === 'past' && recyclerCall.open ? 1.2 : 0;
    fan.rotation.z += dt * (fanSpeed + held + (!running && c.timeline === 'past' ? Math.sin(_t * 3) * 0.3 : 0));
    recLamp.material = c.timeline !== 'past' ? recLampOff : running && fanSpeed > 4 ? recLampOk : recLampBad;
  });
  emitters.push({ pos: V(-0.8, 1.25, -0.6), kind: 'sparks', rate: 2.5, active: (c) => c.timeline === 'past' && !c.facts.recyclerFixed });

  // ---------- Generator room ----------
  const gen = group(scene, -17, 0, 8);
  mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.4, 20), m.hullDark, 0, 0.2, 0, gen);
  const genBody = mesh(wobble(new THREE.CylinderGeometry(1.6, 1.7, 2.6, 18, 3, true), 0.04, 3), tinted(PALETTE.orange, { side: THREE.DoubleSide }), 0, 1.7, 0, gen);
  genBody.material = tinted(PALETTE.orange, { side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.3, 18), m.trim, 0, 3.1, 0, gen);
  mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.9, 12), m.metal, 0, 3.6, 0, gen);
  const coreOn = glow(0x9ff0ff, 3);
  const coreDim = glow(0xffa040, 1.2);
  const coreOff = mat(0x2a2a2a);
  const core = mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.2, 16), coreOff, 0, 1.7, 0, gen);
  const rotor = group(gen, 0, 1.7, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    mesh(rbox(0.12, 2.0, 0.5, 0.04), m.metal, Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15, rotor).rotation.y = -a;
  }
  // Coils.
  for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(1.72, 0.07, 6, 24).rotateX(Math.PI / 2), m.pipeOrange, 0, 0.8 + i * 0.6, 0, gen);
  // The phase coupler: a big ring with an arrow. It faces the hall (+x).
  const couplerBase = mesh(rbox(0.3, 0.9, 0.9, 0.08), m.hullDark, 1.9, 1.5, 0, gen);
  const coupler = group(gen, 2.1, 1.5, 0);
  mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 20).rotateY(Math.PI / 2), m.metal, 0, 0, 0, coupler);
  const arrow = mesh(new THREE.ConeGeometry(0.12, 0.3, 4).rotateZ(0), mat(PALETTE.mutedYellow), 0.05, 0.16, 0, coupler);
  mesh(rbox(0.06, 0.5, 0.08, 0.02), mat(PALETTE.mutedYellow), 0.05, -0.08, 0, coupler);
  arrow.position.y = 0.2;
  couplerBase.updateMatrix();
  const genLabel = labelPlane(['GEN-1', 'PHASE COUPLER', '▲ UP'], 0.8, 0.45, { bg: '#1d2640', color: '#e3c565', font: 30 });
  genLabel.position.set(2.06, 2.3, 0);
  genLabel.rotation.y = Math.PI / 2;
  gen.add(genLabel);
  col.circle(-17, 8, 2.25);

  // Present and future variants of the generator: scorched, burned husk, mossy, iced, crystals.
  const genOver = (kind: 'scorch' | 'husk' | 'moss' | 'ice' | 'crystal' | 'none') => {
    const g = new THREE.Group();
    g.position.set(-17, 0, 8);
    const rand = rng(kind.length * 17);
    if (kind === 'scorch' || kind === 'husk') {
      const sm = mat(0x1c1814);
      for (let i = 0; i < (kind === 'husk' ? 14 : 6); i++) {
        const a = rand() * Math.PI * 2;
        const p = mesh(wobble(new THREE.SphereGeometry(0.5 + rand() * 0.4, 6, 4), 0.3, i).scale(0.3, 1, 1), sm, Math.cos(a) * 1.68, 0.8 + rand() * 2, Math.sin(a) * 1.68, g);
        p.rotation.y = -a;
      }
      if (kind === 'husk') for (let i = 0; i < 6; i++) mesh(rockGeo(0.4, i), sm, (rand() - 0.5) * 4, 0.15, (rand() - 0.5) * 4, g);
    } else if (kind === 'moss') {
      const mm = mat(0x6f8f4a);
      for (let i = 0; i < 9; i++) {
        const a = rand() * Math.PI * 2;
        mesh(wobble(new THREE.SphereGeometry(0.6, 7, 5), 0.3, i).scale(0.5, 1, 1), mm, Math.cos(a) * 1.65, 0.5 + rand() * 2.8, Math.sin(a) * 1.65, g).rotation.y = -a;
      }
    } else if (kind === 'ice') {
      mesh(wobble(new THREE.CylinderGeometry(2.3, 2.6, 3.4, 9, 3), 0.5, 4), mat(0xd0ecf4, { transparent: true, opacity: 0.6, roughness: 0.1 }), 0, 1.6, 0, g);
    } else if (kind === 'crystal') {
      const cm = mat(0xa07cff, { emissive: 0x7a4cff, emissiveIntensity: 1.3, roughness: 0.2 });
      for (let i = 0; i < 10; i++) {
        const a = rand() * Math.PI * 2;
        const c = mesh(new THREE.OctahedronGeometry(0.4, 0).scale(0.5, 2.6, 0.5), cm, Math.cos(a) * 1.9, 0.6 + rand() * 2.6, Math.sin(a) * 1.9, g);
        c.rotation.set(Math.cos(a) * 0.8, 0, Math.sin(a) * -0.8);
      }
    }
    return g;
  };
  props.prop(
    'generator-over',
    { scorch: genOver('scorch'), husk: genOver('husk'), moss: genOver('moss'), ice: genOver('ice'), crystal: genOver('crystal') },
    (c) => {
      if (c.timeline === 'past') return '';
      if (c.timeline === 'present') return c.d.burned ? 'husk' : c.facts.generatorRepaired ? '' : 'scorch';
      return { overgrown: 'moss', frozen: 'ice', ash: 'husk', seam: 'crystal' }[c.d.futureLook];
    },
    V(-17, 1.5, 8),
  );
  // The control stand of the generator: a start/stop lever and a status lamp.
  const stand = group(scene, GEN_STAND.x, 0, GEN_STAND.z);
  stand.rotation.y = -Math.PI / 2;
  mesh(rbox(0.7, 1.0, 0.45, 0.05), m.hullDark, 0, 0.5, 0, stand);
  mesh(rbox(0.8, 0.08, 0.55, 0.03), m.trim, 0, 1.02, 0, stand);
  const leverPivot = group(stand, 0, 1.08, 0.05);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), m.metal, 0, 0.25, 0, leverPivot);
  mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(0xd0402a), 0, 0.5, 0, leverPivot);
  const standLamp = mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x333333), 0.25, 1.1, -0.15, stand);
  const standLabel = labelPlane(['GEN-1', 'START · STOP'], 0.5, 0.22, { bg: '#1d2640', color: '#e3c565', font: 40 });
  standLabel.position.set(0, 0.75, -0.235);
  standLabel.rotation.y = Math.PI;
  stand.add(standLabel);
  col.box(GEN_STAND.x, GEN_STAND.z, 0.6, 0.8);
  const lampGreen = glow(0x7aff9a, 2);
  const lampRed = glow(0xff4030, 2.5);
  const lampDark = mat(0x333333);
  let leverAngle = -0.6;
  let leverVel = 0;
  let genSpeed = 0;
  // Red emergency lights while the generator is stopped (2614).
  const emergency = [new THREE.PointLight(0xff2a1a, 0, 14, 1.4), new THREE.PointLight(0xff2a1a, 0, 18, 1.4)];
  emergency[0].position.set(-15, 3.6, 8);
  emergency[1].position.set(0, 4.2, 8);
  for (const l of emergency) scene.add(l);
  props.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const rep = c.facts.generatorRepaired;
    const stopped = c.timeline === 'past' && genProc.phase === 'stopped';
    // The lever: up = running, down = stopped (on a spring).
    const step = Math.min(dt, 1 / 30);
    leverVel += (((stopped ? 0.7 : -0.6) - leverAngle) * 120 - leverVel * 10) * step;
    leverAngle += leverVel * step;
    leverPivot.rotation.x = leverAngle;
    standLamp.material = c.timeline !== 'past' ? lampDark : stopped ? (Math.sin(time * 8) > 0 ? lampRed : lampDark) : lampGreen;
    for (const l of emergency) l.intensity = stopped ? 6 + Math.max(0, Math.sin(time * 5)) * 14 : 0;
    let speed = 0;
    if (c.timeline === 'past') {
      speed = stopped ? 0 : rep ? 6 : 1.2 + Math.sin(time * 5) * 0.8;
      core.material = stopped ? coreOff : rep ? coreOn : coreDim;
    } else if (c.timeline === 'present' && c.d.presentPowered) {
      speed = 2.2;
      core.material = coreOn;
    } else {
      core.material = coreOff;
    }
    // The rotor spins down slowly when the generator stops, and up again when it starts.
    genSpeed += (speed - genSpeed) * Math.min(1, dt * (speed < genSpeed ? 0.9 : 1.6));
    rotor.rotation.y += dt * genSpeed;
    // With the coupler upside down, the generator shakes: it is wearing itself out.
    const wearing = c.timeline === 'past' && !rep && genSpeed > 0.5;
    gen.position.x = -17 + (wearing ? (Math.random() - 0.5) * 0.014 : 0);
    gen.position.z = 8 + (wearing ? (Math.random() - 0.5) * 0.01 : 0);
    // The coupler: reversed (arrow down) or correct (arrow up). During a stop it shows the turn at once.
    const target = (c.timeline === 'past' ? couplerUpright(rep) : rep) ? 0 : Math.PI;
    coupler.rotation.x += (target - coupler.rotation.x) * Math.min(1, dt * 4);
  });
  emitters.push({ pos: V(-15, 2.2, 8), kind: 'sparks', rate: 5, active: (c) => c.timeline === 'past' && !c.facts.generatorRepaired });
  emitters.push({ pos: V(-15.2, 2.8, 8), kind: 'sparks', rate: 1.5, active: (c) => c.timeline === 'present' && c.d.flooded });

  // Maintenance terminal of the generator.
  const genTerm = group(scene, -13, 0, 2.6);
  mesh(rbox(0.8, 1.1, 0.4, 0.06), m.hullDark, 0, 0.55, 0, genTerm);
  mesh(rbox(0.9, 0.6, 0.12, 0.04), m.trim, 0, 1.4, -0.05, genTerm).rotation.x = -0.3;
  const genScreen = new Screen(0.78, 0.48, 512);
  genScreen.mesh.position.set(0, 1.42, 0.02);
  genScreen.mesh.rotation.x = -0.3;
  genTerm.add(genScreen.mesh);
  col.box(-13, 2.6, 0.9, 0.5);
  props.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    if (c.timeline === 'past') {
      drawReadout(
        genScreen,
        c.facts.generatorRepaired
          ? {
              title: 'GEN-1',
              rows: [
                { label: 'OUTPUT', value: '100', unit: '%', tone: 'good' },
                { label: 'WEAR', value: ' 12', unit: '%', tone: 'good' },
              ],
              foot: 'COUPLER OK',
              footTone: 'good',
            }
          : {
              title: 'GEN-1',
              rows: [
                { label: 'OUTPUT', value: ' 40', unit: '%', tone: 'warn' },
                { label: 'WEAR', value: ' 87', unit: '%', tone: 'bad' },
              ],
              foot: 'BEARINGS HOT · COUPLER WRONG?',
              footTone: 'bad',
              blinkOn: Math.sin(time * 4) > 0,
            },
      );
    } else if (c.timeline === 'present') {
      const blink = Math.sin(time * 4) > 0;
      if (c.d.presentPowered) drawReadout(genScreen, { title: 'GEN-1', rows: [{ label: 'OUTPUT', value: ' 61', unit: '%', tone: 'good' }], foot: '300 YEARS OLD', footTone: 'warn' });
      else genScreen.set({ lines: ['GENERATOR LOG', 'READ ME', blink ? '> READ' : '  READ'], color: '#7fb0ff', bg: '#0d1424' }, c.d.burned ? 0.3 : 1);
    } else {
      genScreen.set({ lines: [], color: '#000', bg: '#080a0c' });
    }
  });

  // ---------- Pump room: valves, gauge, reservoir and pipes ----------
  const manifold = group(scene, 16, 0, 2.2);
  mesh(rbox(5.0, 2.6, 0.3, 0.1), m.hullDark, 0, 1.6, 0.05, manifold);
  const makeValve = (x: number, label: string) => {
    const wheel = group(manifold, x, 1.5 - 0.0, 0.38);
    mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 16), mat(0xb03a2a), 0, 0, 0, wheel);
    for (let i = 0; i < 3; i++) mesh(rbox(0.6, 0.05, 0.05, 0.02), m.metal, 0, 0, 0, wheel).rotation.z = (i / 3) * Math.PI;
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8).rotateX(Math.PI / 2), m.metal, 0, 0, -0.15, wheel);
    const lp = labelPlane([label], 1.3, 0.24, { bg: '#1d2640', color: '#e3c565', font: 44 });
    lp.position.set(x, 0.85, 0.22);
    manifold.add(lp);
    const lamp = mesh(new THREE.SphereGeometry(0.07, 8, 6), glow(0x7aff9a), x + 0.55, 1.95, 0.25, manifold);
    return { wheel, lamp };
  };
  const valveA = makeValve(-1.5, 'PIPE A · RADIATOR');
  const valveB = makeValve(1.5, 'PIPE B · ICE TANK');
  const gauge = new Screen(1.2, 0.7, 640);
  gauge.mesh.position.set(0, 2.2, 0.22);
  manifold.add(gauge.mesh);
  col.box(16, 2.4, 5.0, 0.6);
  const lampOpen = glow(0x7aff9a, 2);
  const lampShut = glow(0xff4030, 2);
  const lampDead = mat(0x333333);
  props.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const f = c.facts;
    const aT = f.valveRadiatorOpen ? Math.PI * 1.5 : 0;
    const bT = f.valveReservoirOpen ? Math.PI * 1.5 : 0;
    valveA.wheel.rotation.z += (aT - valveA.wheel.rotation.z) * Math.min(1, dt * 5);
    valveB.wheel.rotation.z += (bT - valveB.wheel.rotation.z) * Math.min(1, dt * 5);
    const live = c.timeline === 'past';
    valveA.lamp.material = live ? (f.valveRadiatorOpen ? lampOpen : lampShut) : lampDead;
    valveB.lamp.material = live ? (f.valveReservoirOpen ? lampOpen : lampShut) : lampDead;
    if (!live) {
      const pl = c.timeline === 'present' ? c.d.presentLook : 'none';
      if (pl === 'flooded')
        drawReadout(gauge, {
          rows: [
            { label: 'POWER', value: '---', tone: 'bad' },
            { label: 'TANK', value: '  0', unit: '%', tone: 'bad' },
            { label: 'TEMP', value: '---', tone: 'bad' },
          ],
          foot: 'PIPE B BROKEN · TANK EMPTY',
          footTone: 'bad',
        });
      else if (pl === 'powered')
        drawReadout(gauge, {
          rows: [
            { label: 'POWER', value: '100', unit: '%', tone: 'good' },
            { label: 'TANK', value: ' 30', unit: '%', tone: 'good' },
            { label: 'TEMP', value: ' 22', unit: '°C', tone: 'good' },
          ],
          foot: 'PIPE A FLOW · TEMP OK',
          footTone: 'good',
        });
      else gauge.draw('dark', (g2, W, H) => {
        g2.fillStyle = '#0b0f14';
        g2.fillRect(0, 0, W, H);
      });
      return;
    }
    const s = c.d.coolingStatus;
    const blink = Math.sin(time * 6) > 0;
    const r = coolingReadings(c);
    const radiator = f.valveRadiatorOpen ? (f.shutterOpen ? 'A FLOW' : 'A NO FLOW') : 'A CLOSED';
    const reservoir = f.valveReservoirOpen ? 'B OPEN' : 'B CLOSED';
    const status = s === 'overpressure' ? 'TANK WILL BREAK' : s === 'overheat' ? 'NO COOLING' : s === 'stable' ? 'ALL GREEN' : 'OK';
    const n3 = (n: number) => String(n).padStart(3, ' ');
    drawReadout(gauge, {
      rows: [
        { label: 'POWER', value: n3(r.power), unit: '%', tone: r.power === 100 ? 'warn' : 'good' },
        { label: 'TANK', value: n3(r.pressure), unit: '%', tone: r.pressure > PRESSURE_LIMIT ? 'bad' : 'good' },
        { label: 'TEMP', value: n3(r.tempC), unit: '°C', tone: r.tempC > TEMP_LIMIT ? 'bad' : r.tempC > 30 ? 'warn' : 'good' },
      ],
      foot: `${radiator} · ${reservoir} · ${status}`,
      footTone: s === 'overpressure' || s === 'overheat' ? 'bad' : 'good',
      blinkOn: blink,
    });
  });
  // Pipes from the manifold: up, to the east wall (the radiator) and to the reservoir.
  // Pipe A (blue, thick): up from valve A, along the walls and THROUGH the east wall to the radiator outside.
  // Pipe B (orange): to the ice tank. White arrows on the pipes show which way the heat goes.
  const pipeA = tinted(0x3f8fc0, { metalness: 0.25, roughness: 0.45 });
  const pipeBMat = tinted(0xd9792c, { metalness: 0.2, roughness: 0.5 });
  const arrowMat = mat(0xf3ead8, { emissive: 0x555555 });
  const run = (pts: THREE.Vector3[], r: number, material: THREE.Material, arrows = true) => {
    for (let i = 0; i < pts.length - 1; i++) {
      scene.add(pipeBetween(pts[i], pts[i + 1], r, material));
      mesh(new THREE.SphereGeometry(r * 1.05, 10, 8), material, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, scene);
      if (!arrows) continue;
      const dir = pts[i + 1].clone().sub(pts[i]);
      const len = dir.length();
      dir.normalize();
      for (let d = 0.8; d < len - 0.4; d += 1.4) {
        const cone = mesh(new THREE.ConeGeometry(r * 0.75, r * 1.2, 3), arrowMat, 0, 0, 0, scene);
        cone.position.copy(pts[i]).addScaledVector(dir, d);
        cone.position.y += r * 0.95;
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      }
    }
  };
  run([V(14.5, 2.9, 2.55), V(14.5, 3.3, 2.55), V(21.55, 3.3, 2.55), V(21.55, 3.3, 8), V(22.75, 3.3, 8)], 0.26, pipeA);
  run([V(17.5, 1.1, 2.75), V(17.5, 0.3, 3.2), V(17.5, 0.3, 9.4), V(18.1, 0.3, 10.0), V(18.1, 1.0, 10.0)], 0.2, pipeBMat); // Low, along the floor.
  // Rings where pipe A goes through the east wall (inside and outside).
  for (const x of [21.78, 22.22]) mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 18).rotateY(Math.PI / 2), m.metal, x, 3.3, 8, scene);
  // Signs along the pipes.
  const signA = labelPlane(['PIPE A  →  RADIATOR', 'goes OUTSIDE, east wall'], 2.4, 0.66, { bg: '#16304a', color: '#9fd8ff', font: 40 });
  signA.position.set(21.79, 2.45, 6.4);
  signA.rotation.y = -Math.PI / 2;
  scene.add(signA);
  const signA2 = labelPlane(['PIPE A  →'], 0.8, 0.22, { bg: '#16304a', color: '#9fd8ff', font: 60 });
  signA2.position.set(18, 3.75, 2.62);
  scene.add(signA2);
  const signB = labelPlane(['PIPE B  →  ICE TANK'], 1.1, 0.24, { bg: '#3a2210', color: '#ffc890', font: 50 });
  signB.position.set(17.5, 0.62, 6);
  signB.rotation.y = -Math.PI / 2;
  signB.rotation.x = -0.6;
  scene.add(signB);
  // A status screen where pipe A leaves the room: are the radiator shutters (outside) open?
  const shutterScreen = new Screen(1.5, 0.85);
  shutterScreen.mesh.position.set(21.78, 2.2, 9.5); // Between two wall pillars.
  shutterScreen.mesh.rotation.y = -Math.PI / 2;
  scene.add(shutterScreen.mesh);
  props.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    if (c.timeline === 'future' || (c.timeline === 'present' && !c.d.presentPowered)) return shutterScreen.set({ lines: [], color: '#000', bg: '#080a0c' });
    const open = c.facts.shutterOpen;
    const blink = Math.sin(time * 4) > 0;
    shutterScreen.set(
      open
        ? { lines: ['PIPE A → OUTSIDE', 'RADIATOR SHUTTERS', 'OPEN'], color: '#9ff0b0', bg: '#0e2418' }
        : { lines: ['PIPE A → OUTSIDE', 'RADIATOR SHUTTERS', blink ? 'CLOSED !' : 'CLOSED', 'Outside, east wall'], color: '#ff8a6a', bg: '#2a0e0a' },
    );
  });
  // Pipe from the generator room through the hall ceiling.
  scene.add(pipeBetween(V(-15, 3.9, 2.6), V(15, 3.95, 2.6), 0.12, m.pipe));
  // Hangers: under the dome the pipe hangs from the dome ribs, so it does not float in the air.
  for (let x = -7; x <= 7; x += 2.33) {
    const dx = x;
    const dz = 2.6 - 8;
    const top = HALL_HEIGHT + Math.sqrt(Math.max(0, 9.4 * 9.4 - dx * dx - dz * dz)) - 0.15;
    scene.add(pipeBetween(V(x, 4.0, 2.6), V(x, top, 2.6), 0.025, m.metal));
    mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 12).rotateY(Math.PI / 2), m.metal, x, 3.92, 2.6, scene);
  }

  const tank = group(scene, ANCHORS.reservoir.x, 0, ANCHORS.reservoir.z);
  mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.4, 18), mat(0x8a9a9a, { metalness: 0.3, roughness: 0.5 }), 0, 1.7, 0, tank);
  for (const y of [0.5, 1.7, 2.9]) mesh(new THREE.TorusGeometry(1.62, 0.06, 6, 24).rotateX(Math.PI / 2), m.trim, 0, y, 0, tank);
  const tl = labelPlane(['ICE TANK', 'PIPE B'], 1.2, 0.4, { bg: '#1d2640', color: '#e3c565', font: 34 });
  tl.position.set(-1.0, 2.2, -1.3);
  tl.rotation.y = -Math.PI * 0.75;
  tank.add(tl);
  col.circle(ANCHORS.reservoir.x, ANCHORS.reservoir.z, 1.75);
  // The rupture (only after the flood).
  const rupture = new THREE.Group();
  rupture.position.set(ANCHORS.reservoir.x - 1.3, 1.4, ANCHORS.reservoir.z - 0.9);
  mesh(new THREE.BoxGeometry(0.1, 1.2, 0.5), mat(0x111111), 0, 0, 0, rupture).rotation.set(0, -0.6, 0.2);
  for (let i = 0; i < 5; i++) mesh(new THREE.ConeGeometry(0.08, 0.4, 3), m.metal, 0.08, -0.5 + i * 0.25, (i % 2) * 0.15, rupture).rotation.z = -1.4;
  props.prop('rupture', { rupture }, (c) => (c.timeline === 'present' && c.d.flooded ? 'rupture' : ''), ANCHORS.reservoir.clone());
  emitters.push({ pos: V(ANCHORS.reservoir.x - 1.4, 1.5, ANCHORS.reservoir.z - 1.0), kind: 'spray', rate: 40, active: (c) => c.timeline === 'present' && c.d.flooded });
  emitters.push({ pos: V(0, 4.3, 8), kind: 'drip', rate: 3, active: (c) => c.timeline === 'present' && c.d.flooded, area: { minX: -9, maxX: 21, minZ: 0, maxZ: 16 } });
  emitters.push({ pos: V(16, 3.8, 8), kind: 'steam', rate: 6, active: (c) => c.timeline === 'past' && c.d.coolingStatus === 'overheat' });

  // Cooling diagnostic terminal.
  const coolTerm = group(scene, 12.5, 0, 13.4);
  coolTerm.rotation.y = Math.PI;
  mesh(rbox(0.8, 1.1, 0.4, 0.06), m.hullDark, 0, 0.55, 0, coolTerm);
  mesh(rbox(0.9, 0.6, 0.12, 0.04), m.trim, 0, 1.4, -0.05, coolTerm).rotation.x = -0.3;
  const coolScreen = new Screen(0.78, 0.48);
  coolScreen.mesh.position.set(0, 1.42, 0.02);
  coolScreen.mesh.rotation.x = -0.3;
  coolTerm.add(coolScreen.mesh);
  col.box(12.5, 13.4, 0.9, 0.5);
  props.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const blink = Math.sin(time * 4) > 0;
    if (c.timeline === 'present') {
      if (c.d.flooded) coolScreen.set({ lines: ['PIPE B: TANK BROKE', '2614 · DAY 2', blink ? '> READ LOG' : '  READ LOG'], color: '#ffc070', bg: '#241a10' });
      else if (c.d.burned) coolScreen.set({ lines: ['THERMAL EVENT', 'GEN-1 FIRE', blink ? '> READ LOG' : '  READ LOG'], color: '#ff8060', bg: '#240c0c' }, 0.6);
      else coolScreen.set({ lines: ['COOLING LOG', c.d.presentPowered ? 'NOMINAL' : 'LOW POWER', blink ? '> READ' : '  READ'], color: '#7fb0ff', bg: '#0d1424' });
    } else if (c.timeline === 'past') coolScreen.set({ lines: ['COOLING', 'SEE MANIFOLD'], color: '#9ff0d0', bg: '#10241f' });
    else coolScreen.set({ lines: [], color: '#000', bg: '#080a0c' });
  });

  // Exterior radiator and its shutters.
  const rad = buildRadiator(bc);
  let shutterK = 0;
  props.animators.push((dt, _t, ctxOf, t) => {
    const c = ctxOf(t);
    const target = c.facts.shutterOpen ? 1 : 0;
    shutterK += (target - shutterK) * Math.min(1, dt * 3);
    setRadiator(rad.slats, rad.lever, shutterK);
  });
  // Ice on the closed shutters in the present.
  const frost = new THREE.Group();
  frost.position.set(23.9, 0, 8);
  for (let i = 0; i < 8; i++) mesh(wobble(new THREE.IcosahedronGeometry(0.35, 0), 0.2, i), mat(0xd8eef6, { roughness: 0.2 }), 0.1, 0.4 + i * 0.4, -2 + (i % 4) * 1.3, frost);
  props.prop('radiator-frost', { frost }, (c) => (c.timeline !== 'past' && !c.facts.shutterOpen ? 'frost' : ''), ANCHORS.radiator.clone());

  // ---------- Workshop: bench, Lantern, locker, survey screen ----------
  const bench = group(scene, -13, 0, -8);
  mesh(rbox(1.3, 0.12, 3.2, 0.04), m.wood, 0, 0.95, 0, bench);
  for (const [x, z] of [
    [-0.5, -1.4],
    [0.5, -1.4],
    [-0.5, 1.4],
    [0.5, 1.4],
  ])
    mesh(rbox(0.1, 0.95, 0.1, 0.02), m.trim, x, 0.47, z, bench);
  // Tools and parts on the bench.
  mesh(rbox(0.4, 0.25, 0.3, 0.04), mat(PALETTE.teal), 0.1, 1.13, -1.0, bench);
  mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10), mat(PALETTE.mutedYellow), -0.2, 1.16, 0.4, bench);
  mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 14).rotateX(Math.PI / 2), m.metal, 0.2, 1.04, 0.9, bench);
  const benchLamp = mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xffd28a, 2), -0.4, 1.6, -0.2, bench);
  mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4), m.metal, -0.4, 1.3, -0.2, bench);
  col.box(-13, -8, 1.4, 3.3);
  // Bella's mug.
  const mug = group(bench, 0.25, 1.01, -0.2);
  mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.13, 10).translate(0, 0.065, 0), mat(PALETTE.orange), 0, 0, 0, mug);
  mesh(new THREE.TorusGeometry(0.035, 0.012, 5, 10), mat(PALETTE.orange), 0.065, 0.07, 0, mug);

  // The Lantern: Bella's transmitter.
  const lantern = group(scene, ANCHORS.lantern.x, 0, ANCHORS.lantern.z);
  mesh(new THREE.CylinderGeometry(0.8, 0.95, 0.4, 12), m.hullDark, 0, 0.2, 0, lantern);
  mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 8), m.metal, 0, 0.9, 0, lantern);
  const rings: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const r = group(lantern, 0, 1.75, 0);
    mesh(new THREE.TorusGeometry(0.42 + i * 0.13, 0.03, 6, 28), i === 1 ? m.pipeOrange : m.metal, 0, 0, 0, r);
    r.rotation.set(i * 0.7, i * 1.1, 0);
    rings.push(r);
  }
  const lanternCoreOff = mat(0x4a4a58, { roughness: 0.3 });
  const lanternCoreOn = glow(0xffe0a0, 3.5);
  const lanternCoreFused = mat(0x8a70c0, { emissive: 0x5a30a0, emissiveIntensity: 0.6 });
  const lanternCore = mesh(new THREE.IcosahedronGeometry(0.24, 1), lanternCoreOff, 0, 1.75, 0, lantern);
  // Parts that are missing until the Lantern is complete.
  const lanternParts = new THREE.Group();
  lanternParts.position.set(ANCHORS.lantern.x, 0, ANCHORS.lantern.z);
  for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5), m.pipeOrange, Math.cos(i * 2.1) * 0.55, 1.1, Math.sin(i * 2.1) * 0.55, lanternParts).rotation.set(Math.sin(i * 2.1) * 0.3, 0, -Math.cos(i * 2.1) * 0.3);
  props.prop('lantern-parts', { parts: lanternParts }, (c) => (c.timeline === 'past' && c.d.coolingRerouted ? 'parts' : ''), ANCHORS.lantern.clone());
  col.circle(ANCHORS.lantern.x, ANCHORS.lantern.z, 0.95);
  const ringScreen = new Screen(0.7, 0.42);
  const rsStand = group(scene, ANCHORS.lanternScreen.x, 0, ANCHORS.lanternScreen.z);
  mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.3, 6), m.metal, 0, 0.65, 0, rsStand);
  ringScreen.mesh.position.set(0, 1.5, 0.03);
  ringScreen.mesh.rotation.x = -0.3;
  rsStand.add(ringScreen.mesh);
  props.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const on = c.timeline === 'past' && c.d.coolingRerouted;
    lanternCore.material = on ? lanternCoreOn : c.timeline !== 'past' && c.d.bellaSentMessage ? lanternCoreFused : lanternCoreOff;
    const sp = on ? 1.2 : 0;
    rings.forEach((r, i) => {
      r.rotation.x += dt * sp * (0.6 + i * 0.3);
      r.rotation.y += dt * sp * (0.4 + i * 0.2);
    });
    lanternCore.scale.setScalar(on ? 1 + Math.sin(time * 3) * 0.06 : 1);
    lanternCore.visible = !c.d.lanternCoreRemoved;
    if (c.timeline === 'past') {
      const tuned = c.d.lanternTuned;
      ringScreen.set({
        lines: ['LANTERN · RINGS', `1 ${GLYPHS[RING1]}   2 ${GLYPHS[c.facts.ring2]}   3 ${GLYPHS[c.facts.ring3]}`, c.d.lanternCoreRemoved ? 'NO CORE' : tuned ? 'LOCKED: TESSALY' : 'NO TARGET'],
        color: tuned ? '#9ff0d0' : '#ffd28a',
        bg: tuned ? '#10241f' : '#241a10',
      });
    } else ringScreen.set({ lines: [], color: '#000', bg: '#080a0c' });
    benchLamp.visible = c.timeline === 'past';
  });

  // Locker with Bella's things.
  const locker = group(scene, -13.55, 0, -3.6);
  mesh(rbox(0.6, 2.0, 1.0, 0.06), mat(PALETTE.teal), 0, 1.0, 0, locker);
  mesh(rbox(0.04, 0.3, 0.06, 0.02), m.metal, 0.31, 1.1, 0.35, locker);
  const photoTex = new THREE.CanvasTexture(familyPhoto());
  photoTex.colorSpace = THREE.SRGBColorSpace;
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.23), new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.7 }));
  photo.rotation.z = 0.06;
  photo.position.set(0.31, 1.5, -0.15);
  photo.rotation.y = Math.PI / 2;
  locker.add(photo);
  col.box(-13.55, -3.6, 0.7, 1.1);

  // Survey screen (shows the Seam readings).
  const survey = new Screen(1.4, 0.8, 512);
  survey.mesh.position.set(-3.22, 1.8, -8.6); // Between two wall pillars.
  survey.mesh.rotation.y = -Math.PI / 2;
  scene.add(survey.mesh);
  props.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    if (c.timeline === 'present' && c.d.presentPowered)
      // 300 years later, the survey still runs: it found the Seam's symbol.
      return drawReadout(survey, {
        title: 'RIFT-7 SURVEY',
        rows: [{ label: 'YEARS', value: '300', tone: 'violet' }],
        foot: Math.sin(time * 3) > 0 ? 'SYMBOL FOUND · READ' : 'SYMBOL FOUND',
        footTone: 'good',
      });
    if (c.timeline !== 'past') return survey.set({ lines: [], color: '#000', bg: '#080a0c' });
    const rising = c.d.coolingRerouted && c.facts.heardRecording;
    const v = c.d.coolingRerouted ? (rising ? 0.82 : 0.55) : 0.31;
    drawReadout(survey, {
      title: 'RIFT-7 SURVEY',
      rows: [{ label: 'FIELD', value: String(Math.round(v * 100)).padStart(3, ' '), unit: '%', tone: rising ? 'bad' : 'violet' }],
      foot: rising ? 'UNSTABLE · UP 12%' : 'CONTAINED',
      footTone: rising ? 'bad' : 'violet',
      blinkOn: Math.sin(time * 5) > 0,
    });
  });

  // Hologram projector (future, only if Bella survived and left a recording).
  const projector = new THREE.Group();
  projector.position.set(ANCHORS.lantern.x + 1.4, 0, ANCHORS.lantern.z + 0.6);
  mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.5, 10), m.hullDark, 0, 0.25, 0, projector);
  mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10), glow(0x80f0e0, 2.5), 0, 0.52, 0, projector);
  props.prop('projector', { projector }, (c) => (c.timeline === 'future' && c.d.bellaSurvived ? 'projector' : ''), ANCHORS.lantern.clone());

  // ---------- Control room door ----------
  const door = group(scene, 4, 0, -10);
  const doorMat = mat(PALETTE.orange);
  const leftLeaf = mesh(rbox(1.5, 2.7, 0.2, 0.05), doorMat, -0.75, 1.35, 0, door);
  const rightLeaf = mesh(rbox(1.5, 2.7, 0.2, 0.05), doorMat, 0.75, 1.35, 0, door);
  for (const leaf of [leftLeaf, rightLeaf]) mesh(new THREE.BoxGeometry(1.4, 0.12, 0.22), mat(PALETTE.navy), 0, 0.3, 0, leaf);
  const window_ = mesh(new THREE.CircleGeometry(0.25, 16), glow(0xb090ff, 1.5), 0.55, 1.9, 0.11, leftLeaf);
  window_.rotation.y = 0;
  const doorPanel = group(scene, 5.75, 1.5, -9.2);
  mesh(rbox(0.1, 0.5, 0.35, 0.03), m.hullDark, 0, 0, 0, doorPanel);
  const doorLamp = mesh(new THREE.SphereGeometry(0.06, 8, 6), glow(0xff4030, 2), -0.07, 0.1, 0, doorPanel);
  const doorLampAmber = glow(0xffa030, 2);
  const doorLampGreen = glow(0x7aff9a, 2);
  const doorLampRed = glow(0xff4030, 2);
  const doorOpenFor = (c: WorldContext) =>
    c.timeline === 'past' ? true : c.timeline === 'present' ? c.d.controlDoorOpenPresent : c.d.controlDoorOpenFuture;
  col.box(4, -10, 3.2, 0.5, (c) => !doorOpenFor(c));
  let doorK = 0;
  props.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const open = doorOpenFor(c);
    doorK += ((open ? 1 : 0) - doorK) * Math.min(1, dt * 3);
    leftLeaf.position.x = -0.75 - doorK * 1.35;
    rightLeaf.position.x = 0.75 + doorK * 1.35;
    doorLamp.material = open ? doorLampGreen : c.timeline === 'present' && c.d.flooded ? doorLampAmber : doorLampRed;
    (window_.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8 + Math.max(0, Math.sin(time * 2.2)) * 1.5;
  });
  emitters.push({ pos: V(5.7, 1.5, -9.2), kind: 'sparks', rate: 3, active: (c) => c.timeline === 'present' && c.d.flooded });

  // Bella's note on the door (future, after she survived).
  const note = labelPlane(['For the stranger', 'who keeps showing up.', 'M.'], 0.36, 0.26, { bg: '#f2e6c8', color: '#5a3a26', font: 30 });
  note.position.set(ANCHORS.bellaNote.x, ANCHORS.bellaNote.y, ANCHORS.bellaNote.z + 0.01);
  props.prop('bella-note', { note }, (c) => (c.timeline === 'future' && c.d.seamOpen ? 'note' : ''), ANCHORS.bellaNote.clone());

  // ---------- Control room: containment console, beacon and the Seam ----------
  const desk = group(scene, 4, 0, -14.4);
  desk.rotation.y = Math.PI; // The screen faces the door; the operator sits on the door side.
  mesh(rbox(3.2, 1.0, 0.8, 0.1), m.hullDark, 0, 0.5, 0, desk);
  mesh(rbox(3.3, 0.12, 1.0, 0.05), m.trim, 0, 1.05, 0, desk);
  const consoleScreen = new Screen(1.6, 0.7, 640);
  // The screen sits on the front of its board (the operator's side is local -z) and leans back with it.
  consoleScreen.mesh.position.set(0, 1.55, -0.305);
  consoleScreen.mesh.rotation.set(0.35, Math.PI, 0);
  desk.add(consoleScreen.mesh);
  mesh(rbox(1.75, 0.85, 0.08, 0.03), m.trim, 0, 1.55, -0.25, desk).rotation.x = 0.35;
  col.box(4, -14.4, 3.3, 0.9);

  // The shield's backup panel on the desk: a switch and two lamps (MAIN green, BACKUP amber).
  const bk = group(scene, ANCHORS.backupSwitch.x, 1.11, ANCHORS.backupSwitch.z);
  mesh(rbox(0.5, 0.08, 0.32, 0.02), m.hullDark, 0, 0.04, 0, bk);
  const bkLabel = labelPlane(['SHIELD', 'BACKUP CELLS'], 0.42, 0.14, { bg: '#1d2640', color: '#e3c565', font: 44 });
  bkLabel.rotation.x = -Math.PI / 2;
  bkLabel.position.set(0, 0.085, 0.07);
  bk.add(bkLabel);
  const bkSwitch = group(bk, -0.12, 0.09, -0.07);
  mesh(rbox(0.05, 0.14, 0.05, 0.015), mat(0xe8a23a), 0, 0.07, 0, bkSwitch);
  const bkMain = mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0x333333), 0.08, 0.1, -0.08, bk);
  const bkBackup = mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0x333333), 0.16, 0.1, -0.08, bk);
  const bkGreen = glow(0x7aff9a, 2);
  const bkAmber = glow(0xffb040, 2.5);
  const bkOff = mat(0x333333);
  props.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const past = c.timeline === 'past';
    const onBackup = past && (genProc.phase === 'backup' || genProc.phase === 'stopped');
    bkSwitch.rotation.x += ((onBackup ? 0.6 : -0.6) - bkSwitch.rotation.x) * Math.min(1, dt * 12);
    bkMain.material = past && !onBackup ? bkGreen : bkOff;
    bkBackup.material = onBackup ? (genProc.backupLeft < 15 && Math.sin(time * 10) > 0 ? bkOff : bkAmber) : bkOff;
  });

  const archive = group(scene, ANCHORS.archive.x, 0, ANCHORS.archive.z + 0.15);
  mesh(rbox(0.8, 1.1, 0.4, 0.06), m.hullDark, 0, 0.55, 0, archive);
  mesh(rbox(0.9, 0.6, 0.12, 0.04), m.trim, 0, 1.4, -0.05, archive).rotation.x = -0.3;
  const archiveScreen = new Screen(0.78, 0.48);
  archiveScreen.mesh.position.set(0, 1.42, 0.02);
  archiveScreen.mesh.rotation.x = -0.3;
  archive.add(archiveScreen.mesh);
  col.box(ANCHORS.archive.x, ANCHORS.archive.z + 0.15, 0.9, 0.5);
  props.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const blink = Math.sin(time * 4) > 0 ? '> ' : '  ';
    if (c.timeline === 'past') archiveScreen.set({ lines: ['RIFT-7 SURVEY', 'RIFT SYMBOL: ?', 'DATA: 5 YEARS'], color: '#b8a0ff', bg: '#140f24' });
    else if (c.timeline === 'present' && c.d.presentPowered) archiveScreen.set({ lines: ['ARCHIVE', '300 YEARS OF DATA', blink + 'READ'], color: '#7fb0ff', bg: '#0d1424' });
    else archiveScreen.set({ lines: [], color: '#000', bg: '#080a0c' });
  });

  const beacon = group(scene, 4, 0, -18);
  mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.5, 14), m.hullDark, 0, 0.25, 0, beacon);
  mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 8), m.metal, 0, 1.3, 0, beacon);
  const orbMat = mat(0xc8b0ff, { emissive: 0x9a70ff, emissiveIntensity: 2, roughness: 0.2 });
  const orb = mesh(new THREE.IcosahedronGeometry(0.32, 2), orbMat, 0, ANCHORS.beacon.y, 0, beacon);
  for (let i = 0; i < 2; i++) mesh(new THREE.TorusGeometry(0.55 + i * 0.12, 0.03, 6, 24), m.pipeOrange, 0, ANCHORS.beacon.y, 0, beacon).rotation.x = Math.PI / 2 + i * 0.4;
  col.circle(4, -18, 1.2);
  // The Seam: a glowing crack in the floor around the beacon.
  const crackMat = mat(0x8a60ff, { emissive: 0x8a60ff, emissiveIntensity: 1.5 });
  const crack = new THREE.Group();
  crack.position.x = 4; // The control room's x (its parts are placed around x = 0).
  {
    const cr = rng(99);
    for (let i = 0; i < 14; i++) {
      const a = cr() * Math.PI * 2;
      const r0 = 1.3 + cr() * 0.5;
      const len = 1 + cr() * 2.5;
      // Keep the crack out of the viewing pit.
      const mx = Math.cos(a) * (r0 + len / 2);
      const mz = -18 + Math.sin(a) * (r0 + len / 2);
      if (mz < -18.9 && Math.abs(mx) < 2.6) continue; // (mx is relative to the beacon.)
      const seg = mesh(new THREE.BoxGeometry(0.08 + cr() * 0.08, 0.02, len), crackMat, Math.cos(a) * (r0 + len / 2), 0.02, -18 + Math.sin(a) * (r0 + len / 2), crack);
      seg.rotation.y = -a + Math.PI / 2 + (cr() - 0.5) * 0.4;
    }
  }
  scene.add(crack);
  const seamGrowth = new THREE.Group();
  seamGrowth.position.x = 4;
  seamGrowth.add(dressRoom('crystal', { minX: -6, maxX: 6, minZ: -21, maxZ: -15 }, 77, ROOM_HEIGHT));
  {
    const cm = mat(0xb090ff, { emissive: 0x8050ff, emissiveIntensity: 1.6, roughness: 0.2, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const c = mesh(new THREE.OctahedronGeometry(0.5, 0).scale(0.5, 3.2, 0.5), cm, Math.cos(a) * 1.8, 1.2, -18 + Math.sin(a) * 1.8, seamGrowth);
      c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
  }
  props.prop('seam-growth', { growth: seamGrowth }, (c) => (c.timeline === 'future' && c.d.seamOpen ? 'growth' : ''), V(4, 1, -18));
  // Rubble that fills the control room in futures where it collapsed and sealed the Seam.
  const collapsedCtrl = new THREE.Group();
  collapsedCtrl.position.x = 4;
  {
    const cr = rng(55);
    for (let i = 0; i < 30; i++) {
      const s = 0.6 + cr() * 1.4;
      mesh(rockGeo(s, i), m.rubble, -6 + cr() * 12, s * 0.3, -21 + cr() * 9, collapsedCtrl).rotation.set(cr() * 3, cr() * 3, 0);
    }
    for (let i = 0; i < 6; i++) mesh(rbox(3, 0.3, 1.2, 0.05), m.hull, -5 + cr() * 10, 0.6 + cr(), -20 + cr() * 8, collapsedCtrl).rotation.set(cr() - 0.5, cr() * 3, cr() - 0.5);
  }
  props.prop('control-collapse', { rubble: collapsedCtrl }, (c) => (c.timeline === 'future' && !c.d.seamOpen ? 'rubble' : ''), V(4, 1, -16));

  props.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
    // The signal: three short pulses, a pause (three sentences).
    const ph = (time % 4.2) / 4.2;
    const sig = ph < 0.45 ? Math.max(0, Math.sin((ph / 0.45) * Math.PI * 6)) : 0;
    if (c.timeline === 'past') {
      orbMat.emissiveIntensity = 1.2 + pulse * 0.6;
      crackMat.emissiveIntensity = c.d.coolingRerouted ? 1.2 + pulse : 0.5;
    } else if (c.timeline === 'present') {
      orbMat.emissiveIntensity = 0.6 + sig * 3.5;
      crackMat.emissiveIntensity = c.d.seamOpen ? 1.5 + pulse : 0.15;
    } else {
      orbMat.emissiveIntensity = c.d.seamOpen ? 2.5 + pulse : 0.2;
      crackMat.emissiveIntensity = c.d.seamOpen ? 3 : 0.1;
    }
    orb.rotation.y = time * 0.5;
    if (c.timeline === 'past') {
      drawSurges(consoleScreen, time, c.d.coolingRerouted ? 55 : 31, c.d.governorActive);
    } else if (c.timeline === 'present') {
      if (c.d.seamOpen)
        consoleScreen.set({ lines: ['RIFT-7: UNSEALED', 'ANCHOR LINK READY', Math.sin(time * 3) > 0 ? '> CONNECT' : '  CONNECT'], color: '#d0b8ff', bg: '#1a0f2e' });
      else drawReadout(consoleScreen, { title: 'BEACON LOOP · AUDIO FRAGMENT', rows: [{ label: 'LENGTH', value: '00:00:07', tone: 'info' }], foot: 'PLAYING SINCE 2614', footTone: 'info' });
    } else {
      consoleScreen.set(
        c.d.seamOpen
          ? { lines: ['ANCHOR RECORD', 'RIFT-7 · 2609-3207', Math.sin(time * 3) > 0 ? '> READ' : '  READ'], color: '#d0b8ff', bg: '#1a0f2e' }
          : { lines: [], color: '#000', bg: '#080a0c' },
      );
    }
  });

  // ---------- Entrance tunnel: roof, collapse and the outer door ----------
  const tunnelRoof = new THREE.Group();
  mesh(rbox(4.8, 0.35, 8.4, 0.12), m.hull, 0, 3.78, 22, tunnelRoof);
  const tunnelCeil = mesh(new THREE.PlaneGeometry(4, 8), m.ceiling, 0, 3.59, 22, tunnelRoof);
  tunnelCeil.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xffcf8a, 2), 0, 3.45, 19.5 + i * 2.6, tunnelRoof);
  const collapse = new THREE.Group();
  {
    const cr = rng(31);
    for (let i = 0; i < 26; i++) {
      const s = 0.4 + cr() * 0.9;
      mesh(rockGeo(s, i + 4), cr() < 0.5 ? m.rubble : m.rockDark, -1.7 + cr() * 3.4, s * 0.4 + cr() * 1.6 * (1 - Math.abs(cr() - 0.5)), 21.2 + cr() * 4, collapse).rotation.set(cr() * 3, cr() * 3, 0);
    }
    const slab = mesh(rbox(4.6, 0.35, 4.4, 0.1), m.hull, 0.3, 1.6, 23.2, collapse);
    slab.rotation.set(0.5, 0.1, 0.25);
    const slab2 = mesh(rbox(4.6, 0.35, 3.6, 0.1), m.hull, -0.2, 2.6, 20.0, collapse);
    slab2.rotation.set(-0.3, 0, -0.15);
  }
  const iceWall = new THREE.Group();
  mesh(wobble(new THREE.BoxGeometry(4, 3.6, 3, 3, 3, 3), 0.5, 2), mat(0xd0ecf4, { transparent: true, opacity: 0.75, roughness: 0.1 }), 0, 1.8, 23, iceWall);
  const mossyCollapse = new THREE.Group();
  {
    const cr = rng(32);
    for (let i = 0; i < 10; i++) {
      const s = 0.3 + cr() * 0.6;
      mesh(rockGeo(s, i + 40), m.rubble, (cr() < 0.5 ? -1.5 : 1.5) + (cr() - 0.5) * 0.4, s * 0.3, 20.5 + cr() * 5, mossyCollapse);
    }
    mossyCollapse.add(dressRoom('moss', { minX: -2, maxX: 2, minZ: 18, maxZ: 26 }, 88, 3.6));
  }
  const blockedEntrance = (c: WorldContext) => c.timeline === 'present' || (c.timeline === 'future' && (c.d.futureLook === 'frozen' || c.d.futureLook === 'ash'));
  props.prop(
    'tunnel',
    { roof: tunnelRoof, collapse, ice: iceWall, moss: mossyCollapse },
    (c) => {
      if (c.timeline === 'past') return 'roof';
      if (c.timeline === 'present') return 'collapse';
      return c.d.futureLook === 'frozen' ? 'ice' : c.d.futureLook === 'ash' ? 'collapse' : 'moss';
    },
    V(0, 1.5, 22),
  );
  col.box(0, 23.2, 4, 4.2, blockedEntrance);
  // Outer door frame and lamp.
  const frame = group(scene, 0, 0, 26.1);
  mesh(rbox(5.2, 0.6, 0.8, 0.15), m.trim, 0, 3.75, 0, frame);
  for (const s of [-1, 1]) mesh(rbox(0.6, 3.6, 0.8, 0.15), m.trim, s * 2.3, 1.8, 0, frame);
  const doorLight = mesh(new THREE.SphereGeometry(0.16, 8, 6), glow(0xffb060, 2.5), 0, 3.75, 0.45, scene);
  doorLight.position.set(0, 3.75, 26.55);
  props.animators.push((_dt, _t, ctxOf, t) => {
    doorLight.visible = ctxOf(t).timeline === 'past';
  });

  // ---------- Exterior details: windows, antenna, pipes ----------
  const windowsOn = glow(0xffc070, 1.8);
  const windowsOff = mat(0x1a2030, { roughness: 0.3 });
  const windows: THREE.Mesh[] = [];
  const addWin = (x: number, z: number, ry: number) => {
    const w = mesh(rbox(1.4, 0.5, 0.1, 0.05), windowsOff, x, 3.0, z, scene);
    w.rotation.y = ry;
    windows.push(w);
  };
  for (let i = 0; i < 3; i++) {
    addWin(-20 + i * 3.6, 14.25, 0);
    addWin(12 + i * 3.6, 14.25, 0);
    addWin(-22.25, 4 + i * 3.6, Math.PI / 2);
    addWin(-4 + i * 4, -22.25, 0);
  }
  props.animators.push((_dt, _t, ctxOf, t) => {
    const c = ctxOf(t);
    const on = (c.timeline === 'past' && genProc.phase !== 'stopped') || (c.timeline === 'present' && c.d.presentPowered);
    for (const w of windows) w.material = on ? windowsOn : windowsOff;
  });
  // The antenna dish on the control room roof.
  const dish = (kind: 'up' | 'bent' | 'crystal') => {
    const g = new THREE.Group();
    g.position.set(8, ROOM_HEIGHT + 0.35, -18);
    mesh(new THREE.CylinderGeometry(0.15, 0.25, 2.2, 8), m.metal, 0, 1.1, 0, g);
    const head = group(g, 0, 2.3, 0);
    const bowl = mesh(new THREE.SphereGeometry(1.6, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), tinted(PALETTE.cream, { side: THREE.DoubleSide }), 0, 0, 0, head);
    bowl.rotation.x = Math.PI * 0.62;
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 4), m.metal, 0, 0.3, 0.6, head).rotation.x = 1.0;
    if (kind === 'bent') head.rotation.set(0.9, 0.3, 0.6);
    if (kind === 'crystal') {
      const cm = mat(0xa07cff, { emissive: 0x7a4cff, emissiveIntensity: 1.3 });
      for (let i = 0; i < 5; i++) mesh(new THREE.OctahedronGeometry(0.4, 0).scale(0.5, 2.4, 0.5), cm, (i - 2) * 0.4, 0.4, 0, head).rotation.z = (i - 2) * 0.3;
      head.rotation.set(0.5, 0, -0.4);
    }
    g.userData.head = head;
    return g;
  };
  const dishUp = dish('up');
  props.prop(
    'dish',
    { up: dishUp, bent: dish('bent'), crystal: dish('crystal') },
    (c) => (c.timeline === 'past' ? 'up' : c.timeline === 'future' && c.d.seamOpen ? 'crystal' : 'bent'),
    V(8, 6, -18),
  );
  props.animators.push((dt) => {
    (dishUp.userData.head as THREE.Object3D).rotation.y += dt * 0.15;
  });
  scene.add(pipeBetween(V(-22.4, 0.6, 3), V(-22.4, 0.6, 13), 0.16, m.pipeOrange));
  scene.add(pipeBetween(V(22.4, 0.5, 3), V(22.4, 0.5, 5.4), 0.16, m.pipe));

  // ---------- Water (present flood) and ice (future frozen) ----------
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, fogColor: { value: new THREE.Color() } },
    vertexShader: `uniform float time; varying vec3 vW; void main(){ vec3 p = position; vec4 w = modelMatrix*vec4(p,1.0);
      w.y += sin(w.x*1.3+time*1.2)*0.015 + cos(w.z*1.7+time*0.9)*0.015; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float time; varying vec3 vW;
      void main(){ vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(V.y, 0.0), 3.0);
        float r = sin(vW.x*3.1+time*1.4)*sin(vW.z*2.7-time*1.1);
        vec3 c = mix(vec3(0.004,0.012,0.018), vec3(0.025,0.055,0.07), clamp(fres*0.8 + r*0.08, 0.0, 1.0));
        float line = smoothstep(0.97, 1.0, sin((vW.x+vW.z)*3.0 + r*2.0 + time*0.8));
        c += line*0.012; gl_FragColor = vec4(c, 0.92); }`,
  });
  const iceMat = mat(0xd6eef6, { roughness: 0.12, metalness: 0, transparent: true, opacity: 0.82, emissive: 0x2a4a5a, emissiveIntensity: 0.25 });
  const surface = (material: THREE.Material, y: number) => {
    const g = new THREE.Group();
    for (const [name, r] of Object.entries(ROOMS) as [RoomName, Rect][]) {
      if (name === 'hangar') continue;
      if (name === 'hall') {
        const shape = new THREE.Shape(
          [
            [-7, 18],
            [7, 18],
            [10, 15],
            [10, 1],
            [7, -2],
            [-7, -2],
            [-10, 1],
            [-10, 15],
          ].map(([x, z]) => new THREE.Vector2(x, -z)),
        );
        const w = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
        w.rotation.x = -Math.PI / 2;
        w.position.y = y;
        g.add(w);
      } else {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ), material);
        w.rotation.x = -Math.PI / 2;
        w.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
        g.add(w);
      }
    }
    return g;
  };
  const water = surface(waterMat, 0.42);
  water.renderOrder = 2;
  const ice = surface(iceMat, 0.06);
  // Water and ice are flat: they change with a vertical scale only.
  props.prop('water', { water }, (c) => (c.timeline === 'present' && c.d.flooded ? 'water' : ''), V(0, 0.4, 4));
  props.prop('ice', { ice }, (c) => (c.timeline === 'future' && c.d.futureLook === 'frozen' ? 'ice' : ''), V(0, 0.4, 4));
  props.animators.push((_dt, time) => {
    waterMat.uniforms.time.value = time;
  });

  // ---------- Exterior emitters ----------
  emitters.push({ pos: V(0, 0.3, 0), kind: 'ember', rate: 8, active: (c) => c.d.burned && c.timeline !== 'past', area: { minX: -22, maxX: -10, minZ: 2, maxZ: 14 } });

  // ---------- Lights ----------
  const roomLight = (x: number, y: number, z: number, dist: number, scale = 1, flicker = 0) => {
    const l = new THREE.PointLight(0xffffff, 1, dist, 1.6);
    l.position.set(x, y, z);
    props.light({
      light: l,
      flicker,
      get: (c) => {
        let r: { color: number; intensity: number };
        if (c.timeline === 'past') r = { color: 0xffc080, intensity: c.facts.generatorRepaired ? 30 : 20 };
        else if (c.timeline === 'present')
          r = {
            dark: { color: 0x4a6aa0, intensity: 3 },
            powered: { color: 0xeef2ff, intensity: 16 },
            flooded: { color: 0x9fd0e0, intensity: 9 },
            burned: { color: 0xff6030, intensity: 2.5 },
          }[c.d.presentLook];
        else
          r = {
            overgrown: { color: 0xa8e0a0, intensity: 7 },
            frozen: { color: 0xc0e8ff, intensity: 9 },
            ash: { color: 0xff7040, intensity: 2.5 },
            seam: { color: 0xb48cff, intensity: 14 },
          }[c.d.futureLook];
        return { color: r.color, intensity: r.intensity * scale };
      },
    });
  };
  roomLight(0, 3.9, 4, 18, 1.3);
  roomLight(0, 3.9, 13, 18, 1.3);
  roomLight(-16, 3.6, 8, 14, 1, 0.15);
  roomLight(16, 3.6, 8, 14, 1, 0.1);
  roomLight(-8.5, 3.4, -6, 13);
  roomLight(4, 3.4, -16, 13);
  roomLight(0, 3.0, 22, 10, 0.7);
  roomLight(16, 5.1, -11, 16, 0.75);
  roomLight(24, 5.1, -18, 16, 0.6);

  const genLight = new THREE.PointLight(0x9ff0ff, 0, 9, 1.8);
  genLight.position.set(-15, 1.8, 8);
  props.light({
    light: genLight,
    flicker: 0.3,
    get: (c) =>
      c.timeline === 'past'
        ? c.facts.generatorRepaired
          ? { color: 0x9ff0ff, intensity: 14 }
          : { color: 0xffa040, intensity: 5 }
        : c.timeline === 'present' && c.d.presentPowered
          ? { color: 0x9ff0ff, intensity: 8 }
          : { color: 0x000000, intensity: 0 },
  });
  const beaconLight = new THREE.PointLight(0xb090ff, 0, 12, 1.6);
  beaconLight.position.set(4, 2.4, -18);
  props.light({
    light: beaconLight,
    get: (c) =>
      c.timeline === 'future'
        ? c.d.seamOpen
          ? { color: 0xc090ff, intensity: 22 }
          : { color: 0, intensity: 0 }
        : { color: 0xb090ff, intensity: c.timeline === 'present' ? 6 : 8 },
  });
  const lanternLight = new THREE.PointLight(0xffe0a0, 0, 8, 1.6);
  lanternLight.position.set(ANCHORS.lantern.x, 1.8, ANCHORS.lantern.z);
  props.light({
    light: lanternLight,
    get: (c) => (c.timeline === 'past' && c.d.coolingRerouted ? { color: 0xffe0a0, intensity: 10 } : { color: 0, intensity: 0 }),
  });


  return { emitters, generatorRotor: rotor };
}

export type { Timeline };

/**
 * The Rift surges: its energy jumps many times an hour, with no pattern that a person can see.
 * The shield must push back at each surge. By hand it is always a moment late; the Keeper (which knows
 * the Rift's symbol) follows exactly. The console shows both lines, and the shield load in digits.
 */
function riftSurge(t: number): number {
  const base = 0.22 * Math.sin(t * 1.7) + 0.16 * Math.sin(t * 3.3 + 1.2) + 0.1 * Math.sin(t * 7.1 + 0.4);
  const spikes = 0.75 * Math.pow(Math.max(0, Math.sin(t * 0.83 + Math.sin(t * 0.31) * 2)), 10) + 0.55 * Math.pow(Math.max(0, Math.sin(t * 1.27 + 2.1)), 14);
  return base + spikes;
}

function drawSurges(screen: Screen, time: number, load: number, keeper: boolean): void {
  // About 15 pictures a second is enough for a moving graph.
  screen.draw(`surge:${Math.floor(time * 15)}:${load}:${keeper}`, (g, W, H) => {
    const k = W / 640;
    g.fillStyle = '#1c1f25';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#e3c565';
    g.font = `700 ${24 * k}px "Chakra Petch", sans-serif`;
    g.textBaseline = 'middle';
    g.fillText('RIFT SHIELD', 20 * k, 24 * k);
    // The graph window.
    const gx = 20 * k;
    const gy = 46 * k;
    const gw = 410 * k;
    const gh = H - 100 * k;
    g.fillStyle = '#070a09';
    g.fillRect(gx, gy, gw, gh);
    const lag = keeper ? 0 : 0.35; // A person reacts a moment late.
    const line = (color: string, delay: number, width: number) => {
      g.strokeStyle = color;
      g.lineWidth = width * k;
      g.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = time - 6 + (i / 80) * 6 - delay;
        const v = riftSurge(t);
        const x = gx + (i / 80) * gw;
        const y = gy + gh * 0.78 - v * gh * 0.62;
        i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    };
    line('#c8a8ff', 0, 3);
    line('#7fe0d0', lag, 2);
    // The legend.
    g.font = `600 ${15 * k}px "Chakra Petch", sans-serif`;
    g.fillStyle = '#c8a8ff';
    g.fillText('RIFT SURGE', gx + 10 * k, gy + 16 * k);
    g.fillStyle = '#7fe0d0';
    g.fillText(keeper ? 'SHIELD · KEEPER' : 'SHIELD · BY HAND', gx + 130 * k, gy + 16 * k);
    // The shield load, in digits, on the right.
    g.fillStyle = '#9aa1ab';
    g.font = `600 ${18 * k}px "Chakra Petch", sans-serif`;
    g.fillText('LOAD', 450 * k, 64 * k);
    g.fillStyle = '#070a09';
    g.fillRect(445 * k, 80 * k, 175 * k, 110 * k);
    drawSeg(g, String(load).padStart(3, ' '), 458 * k, 98 * k, 74 * k, '#c8a8ff', 'rgba(200,168,255,0.09)');
    // The foot line, with a lamp.
    const footY = H - 26 * k;
    g.fillStyle = keeper ? '#7dffb0' : '#ffc24a';
    g.beginPath();
    g.arc(30 * k, footY, 10 * k, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#cfd3d8';
    g.font = `400 ${22 * k}px "Share Tech Mono", monospace`;
    g.fillText(keeper ? 'THE KEEPER FOLLOWS THE SURGES' : 'PERSON ON DUTY · PUSH BACK EVERY SURGE', 52 * k, footY);
  });
}
