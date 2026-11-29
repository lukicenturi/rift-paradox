/**
 * The prologue: the player's crashed lander, south-east of the landing pad.
 * The player wakes up inside it (present, 2914). The hatch is jammed until the player pulls the release.
 * The chronometer lies in the debris. The only power cell nearby is in the lander's emergency beacon.
 * The lander exists in the present and the future (as an old wreck), not in the past.
 */
import * as THREE from 'three';
import type { BuildContext } from './Layout';
import type { WorldContext } from '../state/Causality';
import { materials, mat, glow } from './Materials';
import { rbox, mesh, group, labelPlane } from './Geo';
import type { Emitter } from './Station';
import { buildTrackerModel } from './TrackerModel';
import { alarmLight } from '../state/AlarmClock';
import { Screen, drawReadout } from './Screen';
import { childDrawing } from '../ui/Illustrations';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The cabin centre. The cabin is 4.4 m long (x) and 2.8 m wide (z). The hatch is in the north wall. */
const LX = 6;
const LZ = 40.6;
const HALF_X = 2.2;
const HALF_Z = 1.4;
const HATCH_HALF = 0.75;

export const LANDER_ANCHORS = {
  wake: V(LX + 0.2, 0, LZ + 0.4),
  release: V(LX + 1.25, 1.25, LZ - HALF_Z + 0.2),
  hatch: V(LX, 1.1, LZ - HALF_Z),
  console: V(LX - HALF_X + 0.35, 1.2, LZ + 0.2),
  /** On the outside of the north wall, right of the hatch: the first thing you see when you step out. */
  beacon: V(LX + 1.55, 1.2, LZ - HALF_Z - 0.5),
  /** The mission paper, clipped to the inside of the north wall, left of the hatch. */
  brief: V(LX - 1.25, 1.55, LZ - HALF_Z + 0.1),
  /** The child's drawing, taped to the inside of the south wall, behind the seat. */
  drawing: V(LX - 1.0, 1.6, LZ + HALF_Z - 0.12),
  /** The wreck of Assignment 6, west of the second landing pad. Its log screen faces the pad. */
  wreck6: V(-14.2, 1.1, 36.2),
  /** On the landing pad: the pad top is 0.3 m above the ground. */
  chronometer: V(2.6, 0.31, 35.4),
};

const notPast = (c: WorldContext) => c.timeline !== 'past';

export function buildLander(bc: BuildContext, emitters: Emitter[]): void {
  const m = materials();
  const P = bc.props;
  const hull = mat(0x3b5c7a, { roughness: 0.6, metalness: 0.3 });
  const hullDark = mat(0x22344a, { roughness: 0.7, metalness: 0.3 });
  const scorch = mat(0x15110e, { roughness: 1 });
  const warn = mat(0xe8a23a);

  // ---------- The wreck (present and future) ----------
  const wreck = new THREE.Group();
  const body = group(wreck, LX, 0, LZ);
  body.rotation.z = 0.035; // It came down a little crooked.
  // Floor, roof, walls (the north wall has the hatch opening).
  mesh(rbox(HALF_X * 2 + 0.2, 0.14, HALF_Z * 2 + 0.2, 0.05), hullDark, 0, 0.07, 0, body);
  mesh(rbox(HALF_X * 2 + 0.3, 0.2, HALF_Z * 2 + 0.3, 0.08), hull, 0, 2.5, 0, body);
  mesh(rbox(HALF_X * 2 + 0.2, 2.4, 0.14, 0.05), hull, 0, 1.25, HALF_Z, body);
  mesh(rbox(0.14, 2.4, HALF_Z * 2, 0.05), hull, -HALF_X, 1.25, 0, body);
  mesh(rbox(0.14, 2.4, HALF_Z * 2, 0.05), hull, HALF_X, 1.25, 0, body);
  const side = HALF_X - HATCH_HALF;
  mesh(rbox(side, 2.4, 0.14, 0.05), hull, -HATCH_HALF - side / 2, 1.25, -HALF_Z, body);
  mesh(rbox(side, 2.4, 0.14, 0.05), hull, HATCH_HALF + side / 2, 1.25, -HALF_Z, body);
  mesh(rbox(HATCH_HALF * 2, 0.4, 0.14, 0.05), hull, 0, 2.25, -HALF_Z, body);
  // Warning stripes round the hatch.
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.08, 2.0, 0.16), warn, s * (HATCH_HALF + 0.04), 1.0, -HALF_Z, body);
  // The nose: a cracked cockpit window at the west end.
  mesh(new THREE.SphereGeometry(1.25, 14, 10, 0, Math.PI).rotateY(-Math.PI / 2).scale(0.9, 0.9, 1), hull, -HALF_X - 0.05, 1.3, 0, body);
  const glass = mesh(new THREE.CircleGeometry(0.55, 16).rotateY(-Math.PI / 2), mat(0x203040, { emissive: 0x101820, roughness: 0.1 }), -HALF_X - 0.95, 1.5, 0, body);
  glass.scale.set(1, 0.7, 1.2);
  // The engine at the east end, broken and smoking.
  mesh(new THREE.CylinderGeometry(0.7, 0.95, 1.0, 12).rotateZ(Math.PI / 2), hullDark, HALF_X + 0.6, 1.0, 0, body);
  mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 12).rotateZ(Math.PI / 2), scorch, HALF_X + 1.15, 1.0, 0, body);
  // A bent fin and a broken landing leg.
  const fin = mesh(rbox(1.4, 0.08, 0.9, 0.03), hull, 0.6, 2.7, 0.9, body);
  fin.rotation.set(0.5, 0, 0.3);
  const leg = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), m.metal, 1.6, 0.4, -1.6, body);
  leg.rotation.set(1.1, 0, 0.4);
  // Inside: the crash seat (facing the hatch), the console with a cracked screen, loose cables.
  const seat = group(body, 0.2, 0, 1.05);
  mesh(rbox(0.7, 0.12, 0.6, 0.04), hullDark, 0, 0.55, 0, seat);
  mesh(rbox(0.7, 0.9, 0.12, 0.04), hullDark, 0, 1.0, 0.28, seat);
  mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), warn, -0.22, 1.0, 0.2, seat).rotation.z = 0.3; // A harness strap, cut.
  mesh(rbox(0.5, 1.1, 1.6, 0.05), hullDark, -HALF_X + 0.32, 0.75, 0.2, body);
  // The status screen: seven-segment readouts for the hull, the navigation and the beacon.
  const status = new Screen(0.9, 0.6, 512);
  status.mesh.position.set(-HALF_X + 0.585, 1.5, 0.2);
  status.mesh.rotation.set(0, Math.PI / 2, 0);
  body.add(status.mesh);
  for (let i = 0; i < 3; i++) {
    const cable = mesh(new THREE.TorusGeometry(0.18 + i * 0.06, 0.022, 6, 18, Math.PI), m.trim, -0.6 + i * 0.5, 2.42, -0.4 + i * 0.3, body);
    cable.rotation.x = Math.PI;
  }
  // The mission paper: clipped to the wall, left of the hatch, a little crooked after the crash.
  const brief = group(body, -1.25, 1.55, -HALF_Z + 0.1);
  brief.rotation.z = -0.06;
  mesh(rbox(0.27, 0.36, 0.012, 0.004), mat(0x5a3e2c), 0, 0, -0.006, brief); // The clipboard.
  const sheet = labelPlane(['CONTINUITY OFFICE', 'ASSIGNMENT 7', '', 'HALDEN STATION', 'OSTRA', '', 'CHANGE NOTHING.'], 0.23, 0.31, { bg: '#efe6cf', color: '#3a2c20', font: 19 });
  sheet.position.z = 0.002;
  brief.add(sheet);
  mesh(rbox(0.1, 0.035, 0.02, 0.006), mat(0x8a8f96, { metalness: 0.7, roughness: 0.35 }), 0, 0.16, 0.008, brief); // The clip.
  // The child's drawing, taped behind the seat: the promise that the agent carries ("I saved your seat").
  const drawTex = new THREE.CanvasTexture(childDrawing());
  drawTex.colorSpace = THREE.SRGBColorSpace;
  const drawing = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), new THREE.MeshStandardMaterial({ map: drawTex, roughness: 0.9 }));
  drawing.position.set(-1.0, 1.6, HALF_Z - 0.08);
  drawing.rotation.set(0, Math.PI, 0.04);
  body.add(drawing);
  for (const sx of [-0.17, 0.17]) mesh(new THREE.BoxGeometry(0.07, 0.025, 0.005), mat(0xd8d0a8, { roughness: 1 }), -1.0 + sx, 1.74, HALF_Z - 0.085, body); // Tape.
  // The hatch release on the inside, next to the hatch (a yellow and black handle).
  mesh(rbox(0.2, 0.34, 0.08, 0.03), warn, 1.25, 1.25, -HALF_Z + 0.12, body);
  mesh(new THREE.BoxGeometry(0.06, 0.2, 0.12), mat(0x111111), 1.25, 1.2, -HALF_Z + 0.18, body);
  // The emergency beacon, on the outside of the north wall, right of the hatch: a box with a mast and a lamp.
  // The player sees it (and its blinking lamp) as soon as they step out of the hatch.
  const beacon = group(body, 1.55, 0, -HALF_Z - 0.25);
  beacon.rotation.y = Math.PI / 2; // The cell and the label face north, away from the hull.
  mesh(rbox(0.4, 0.7, 0.6, 0.04), hullDark, 0, 1.0, 0, beacon);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), m.metal, 0, 2.0, 0, beacon);
  const tag = labelPlane(['BEACON', 'DO NOT REMOVE'], 0.36, 0.2, { bg: '#e8a23a', color: '#1a1208', font: 44 });
  tag.position.set(0.21, 1.15, 0);
  tag.rotation.y = Math.PI / 2;
  beacon.add(tag);
  const cellOn = glow(0x9ff0ff, 2.4);
  const cellOff = mat(0x1a1d24);
  const cell = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 10), cellOn, 0.21, 0.82, 0, beacon);
  cell.rotation.z = Math.PI / 2;
  const lampOn = glow(0xff6a20, 3);
  const lampOff = mat(0x331a10);
  const lamp = mesh(new THREE.SphereGeometry(0.09, 8, 6), lampOn, 0, 2.75, 0, beacon);

  // Debris on the ground and a long scorch trail from the east.
  const trail = mesh(new THREE.PlaneGeometry(16, 2.6).rotateX(-Math.PI / 2), scorch, LX + 9, 0.015, LZ + 0.4, wreck);
  trail.rotation.y = 0.08;
  const rand = mulberry(7);
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const r = 3 + rand() * 4;
    const x = LX + Math.cos(a) * r;
    const z = LZ + Math.sin(a) * r * 0.8;
    const piece = mesh(rbox(0.2 + rand() * 0.6, 0.06 + rand() * 0.15, 0.2 + rand() * 0.5, 0.03), rand() < 0.5 ? hull : hullDark, x, 0.06, z, wreck);
    piece.rotation.set(rand() * 0.4, rand() * 6, rand() * 0.4);
  }
  P.prop('lander', { wreck }, (c) => (c.timeline === 'past' ? '' : 'wreck'), V(LX, 1, LZ));

  // ---------- The wreck of Assignment 6 (present and future): the lander before yours ----------
  // It came down hard and broke in two. Its log screen still glows a little (present).
  const six = new THREE.Group();
  const W6 = LANDER_ANCHORS.wreck6;
  const rust = mat(0x5a4636, { roughness: 0.9, metalness: 0.2 });
  const front = group(six, W6.x, 0, W6.z);
  front.rotation.set(0.08, 0.7, -0.12);
  mesh(rbox(2.4, 2.0, 2.6, 0.08), hull, 0, 1.0, 0, front);
  mesh(rbox(2.5, 0.18, 2.7, 0.06), hullDark, 0, 2.05, 0, front);
  mesh(new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI).rotateY(-Math.PI / 2).scale(0.9, 0.85, 1), hull, -1.2, 1.1, 0, front);
  mesh(rbox(0.06, 1.6, 2.5, 0.02), scorch, 1.21, 1.0, 0, front); // The torn end.
  const plate6 = labelPlane(['CONTINUITY OFFICE', 'ASSIGNMENT 6'], 0.9, 0.3, { bg: '#e9ecf2', color: '#2a2f45', font: 40 });
  plate6.position.set(0, 1.5, 1.31);
  front.add(plate6);
  const back = group(six, W6.x + 3.2, 0, W6.z + 1.4);
  back.rotation.set(-0.1, 0.35, 0.2);
  mesh(rbox(1.6, 1.6, 2.2, 0.08), hullDark, 0, 0.7, 0, back);
  mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.9, 10).rotateZ(Math.PI / 2), rust, 1.1, 0.8, 0, back);
  mesh(new THREE.PlaneGeometry(7, 2.2).rotateX(-Math.PI / 2), scorch, W6.x + 1.8, 0.016, W6.z + 0.7, six).rotation.y = 0.4;
  // The log screen, on the side of the front piece that faces the pad: a faint green glow.
  const log6 = mesh(new THREE.PlaneGeometry(0.5, 0.32), glow(0x7dffb0, 0.3), 0.6, 1.1, 1.32, front);
  log6.rotation.y = 0;
  P.prop('wreck6', { six }, (c) => (c.timeline === 'past' ? '' : 'six'), V(W6.x, 1, W6.z));
  bc.col.circle(W6.x, W6.z, 1.9, (c) => c.timeline !== 'past');
  bc.col.circle(W6.x + 3.2, W6.z + 1.4, 1.3, (c) => c.timeline !== 'past');

  // ---------- The hatch (it swings down into a ramp) ----------
  const hatch = new THREE.Group();
  hatch.position.set(LX, 0.1, LZ - HALF_Z - 0.02);
  mesh(rbox(HATCH_HALF * 2 + 0.12, 2.08, 0.12, 0.05), hull, 0, 1.0, 0, hatch); // A little wider than the opening: no gap.
  mesh(new THREE.BoxGeometry(1.0, 0.08, 0.14), warn, 0, 1.6, 0, hatch);
  mesh(new THREE.BoxGeometry(1.0, 0.08, 0.14), warn, 0, 0.4, 0, hatch);
  bc.scene.add(hatch);
  let hatchAngle = 0;
  P.animators.push((dt, _time, ctxOf, t) => {
    const c = ctxOf(t);
    hatch.visible = c.timeline !== 'past';
    const target = c.facts.hatchOpen || c.timeline === 'future' ? 1.35 : 0;
    hatchAngle += (target - hatchAngle) * Math.min(1, dt * 3);
    hatch.rotation.x = -hatchAngle;
  });

  // ---------- The chronometer in the debris ----------
  // The same tracker as in the hand: it lies on its back, a little tilted, the cracked screen up and dark.
  const chrono = group(bc.scene, LANDER_ANCHORS.chronometer.x, LANDER_ANCHORS.chronometer.y, LANDER_ANCHORS.chronometer.z);
  chrono.scale.setScalar(1.3);
  chrono.rotation.set(0.08, 0.6, -0.06);
  // It has no power: a black screen and a dark antenna tip.
  const faceMat = mat(0x07090c, { roughness: 0.12, metalness: 0.4 });
  const parts = buildTrackerModel(faceMat, mat(0x3a2a24));
  parts.group.rotation.x = -Math.PI / 2;
  parts.group.position.y = 0.02;
  chrono.add(parts.group);
  const face = parts.screen;
  // The broken strap, still on one grip.
  mesh(new THREE.BoxGeometry(0.22, 0.008, 0.025), mat(0xb08a5a), 0.16, 0.012, 0.03, chrono).rotation.y = 0.5;
  // A faint blue glint that pulses, so the player can find the tracker in the dark.
  // The glass catches the red flashes of the lander's alarm: a small red glint on the pad, in time with the siren.
  const glintSpot = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3a28, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glintSpot.position.set(0.02, 0.06, 0.02);
  chrono.add(glintSpot);
  const glint = new THREE.PointLight(0xff4a30, 0, 2.2, 1.6);
  glint.position.set(LANDER_ANCHORS.chronometer.x, LANDER_ANCHORS.chronometer.y + 0.35, LANDER_ANCHORS.chronometer.z);
  bc.scene.add(glint);
  P.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    chrono.visible = c.timeline === 'present' && !c.facts.hasChronometer;
    // The alarm runs while the beacon has power (the tracker lies here before you take the cell).
    const flash = chrono.visible && !c.facts.chronoPowered ? alarmLight(time) : 0;
    (glintSpot.material as THREE.MeshBasicMaterial).opacity = flash * 0.8;
    glintSpot.scale.setScalar(0.7 + flash * 0.5);
    glint.intensity = flash * 1.6;
    void face;
  });

  // ---------- Lights: a red alarm in the cabin while the beacon has power ----------
  const alarm = new THREE.PointLight(0xff3020, 0, 7, 1.5);
  alarm.position.set(LX, 2.1, LZ);
  bc.scene.add(alarm);
  P.animators.push((_dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const live = c.timeline === 'present' && !c.facts.chronoPowered;
    // The lights keep the beat of the siren (one shared clock).
    const beat = live ? alarmLight(time) : 0;
    alarm.intensity = live ? 1.5 + beat * 10.5 : 0;
    lamp.material = beat > 0.5 ? lampOn : lampOff;
    cell.visible = c.timeline !== 'past' && !c.facts.chronoPowered;
    const beaconOn = !c.facts.chronoPowered;
    const blinkOn = Math.sin(time * 4) > 0;
    drawReadout(status, {
      title: 'LANDER STATUS',
      rows: [
        { label: 'HULL', value: ' 18', unit: '%', tone: 'bad' },
        { label: 'NAV', value: '---', tone: 'warn' },
        { label: 'BEACON', value: beaconOn ? ' On' : 'OFF', tone: beaconOn ? 'good' : 'bad' },
      ],
      foot: beaconOn ? 'KEEP THE BEACON ON' : 'BEACON CELL REMOVED',
      footTone: beaconOn ? 'warn' : 'bad',
      blinkOn,
    });
    cell.material = c.timeline === 'present' ? cellOn : cellOff;
  });
  emitters.push({ pos: V(LX + HALF_X + 1.2, 1.2, LZ), kind: 'steam', rate: 3, active: (c: WorldContext) => c.timeline === 'present' });

  // ---------- Colliders (not in the past) ----------
  const col = bc.col;
  col.segment(LX - HALF_X, LZ + HALF_Z, LX + HALF_X, LZ + HALF_Z, 0.12, notPast);
  col.segment(LX - HALF_X, LZ - HALF_Z, LX - HALF_X, LZ + HALF_Z, 0.12, notPast);
  col.segment(LX + HALF_X, LZ - HALF_Z, LX + HALF_X, LZ + HALF_Z, 0.12, notPast);
  col.segment(LX - HALF_X, LZ - HALF_Z, LX - HATCH_HALF, LZ - HALF_Z, 0.12, notPast);
  col.segment(LX + HATCH_HALF, LZ - HALF_Z, LX + HALF_X, LZ - HALF_Z, 0.12, notPast);
  // The closed hatch.
  col.segment(LX - HATCH_HALF, LZ - HALF_Z, LX + HATCH_HALF, LZ - HALF_Z, 0.12, (c) => c.timeline === 'present' && !c.facts.hatchOpen);
  // The nose, the engine and the beacon on the outside.
  col.circle(LX - HALF_X - 0.6, LZ, 1.0, notPast);
  col.circle(LX + HALF_X + 0.8, LZ, 0.9, notPast);
  col.circle(LX + 1.55, LZ - HALF_Z - 0.25, 0.35, notPast);
  // Furniture inside.
  col.box(LX - HALF_X + 0.32, LZ + 0.2, 0.5, 1.6, notPast);
  col.box(LX + 0.2, LZ + 1.1, 0.7, 0.4, notPast);
}

function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
