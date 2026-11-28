/**
 * Room signs and the station map. The signs are painted on the walls, so they exist in all timelines.
 * They receive light like the walls, with a small glow so that you can read them in the dark present.
 */
import * as THREE from 'three';
import type { BuildContext, RoomName } from './Layout';
import { ROOMS } from './Layout';

/** The name of each room, for signs and for the HUD. */
export const ROOM_NAMES: Record<RoomName, string> = {
  hall: 'Main hall',
  gen: 'Generator room',
  pump: 'Pump room · cooling',
  workshop: 'Workshop',
  corridor: 'Corridor to the control room',
  control: 'Control room · Rift shield',
  tunnel: 'Entrance tunnel',
  hangar: 'Hangar · comms',
};

function signMaterial(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = Math.round(128 * w);
  c.height = Math.round(128 * h);
  const g = c.getContext('2d')!;
  draw(g, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.8 });
}

/** A sign plate: a dark plate, a coloured stripe on the left, the room name, and an optional small line. */
function plate(title: string, sub: string, arrow: '' | '←' | '→' | '↑'): THREE.Mesh {
  const w = Math.max(2.2, 0.75 + title.length * 0.14, 0.75 + sub.length * 0.08);
  const h = sub ? 0.64 : 0.46;
  const material = signMaterial(
    (g, W, H) => {
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1b2136');
      bg.addColorStop(1, '#10141f');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      // Accent stripe and a thin frame.
      g.fillStyle = '#f0b050';
      g.fillRect(0, 0, Math.round(H * 0.12), H);
      g.strokeStyle = 'rgba(243, 234, 216, 0.25)';
      g.lineWidth = 3;
      g.strokeRect(1.5, 1.5, W - 3, H - 3);
      const left = H * 0.26;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = '#f6eedc';
      g.font = `700 ${Math.round(H * (sub ? 0.34 : 0.46))}px "Chakra Petch", sans-serif`;
      const t = (arrow ? arrow + '  ' : '') + title.toUpperCase();
      g.fillText(t, left, sub ? H * 0.38 : H * 0.53);
      if (sub) {
        g.fillStyle = '#f0b050';
        g.font = `600 ${Math.round(H * 0.17)}px "Chakra Petch", sans-serif`;
        g.fillText(sub.toUpperCase().split('').join(String.fromCharCode(8202)), left, H * 0.74);
      }
    },
    w,
    h,
  );
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
}

/** Put a sign above a doorway. `face` is the direction that the sign faces (the side the reader stands on). */
function doorSign(bc: BuildContext, x: number, z: number, face: 'n' | 's' | 'e' | 'w', title: string, sub = '', y = 3.35): void {
  const m = plate(title, sub, '');
  m.scale.setScalar(1.3);
  const off = 0.27;
  const dir = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[face];
  m.position.set(x + dir[0] * off, y, z + dir[1] * off);
  m.rotation.y = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[face];
  bc.scene.add(m);
}

export function buildSigns(bc: BuildContext): void {
  // Outer entrance.
  doorSign(bc, 0, 25.85, 's', 'Halden Relay Station', 'Entrance', 4.4);
  // Tunnel <-> hall.
  doorSign(bc, 0, 18, 's', 'Main hall', '', 3.15);
  doorSign(bc, 0, 18, 'n', 'Exit', 'Entrance tunnel · landing pad', 3.35);
  // Hall <-> generator room (west).
  doorSign(bc, -10, 8, 'e', 'Generator room', 'GEN-1 · main power');
  doorSign(bc, -10, 8, 'w', 'Main hall');
  // Hall <-> pump room (east).
  doorSign(bc, 10, 8, 'w', 'Pump room', 'Cooling · pipes A and B');
  doorSign(bc, 10, 8, 'e', 'Main hall');
  // Hall <-> corridor to the control room (north).
  doorSign(bc, 4, -2, 's', 'Control room', 'Rift shield · straight ahead');
  doorSign(bc, 4, -2, 'n', 'Main hall');
  // Hall <-> workshop (north-west).
  doorSign(bc, -5.1, -2, 's', 'Workshop', 'Engineering · M. Venn');
  doorSign(bc, -5.1, -2, 'n', 'Main hall');
  // The control room door itself.
  doorSign(bc, 4, -10, 's', 'Control room', 'Rift shield · crew only', 3.25);
  doorSign(bc, 4, -10, 'n', 'Corridor', 'To the main hall', 3.25);
  // The hangar (outside, north-east).
  doorSign(bc, 20, -6, 's', 'Hangar', 'Comms · the Wren · D. Okafor', 3.5);
}

/** The station map on the hall wall near the entrance. Returns the position of the board. */
export function buildMapBoard(bc: BuildContext): THREE.Vector3 {
  const W = 2.6;
  const H = 2.0;
  const material = signMaterial(
    (g, cw, ch) => {
      g.fillStyle = '#1d2640';
      g.fillRect(0, 0, cw, ch);
      g.strokeStyle = '#e0a54a';
      g.lineWidth = 5;
      g.strokeRect(5, 5, cw - 10, ch - 10);
      g.fillStyle = '#e0a54a';
      g.font = `700 ${Math.round(ch * 0.07)}px "Chakra Petch", sans-serif`;
      g.textAlign = 'center';
      g.fillText('HALDEN RELAY STATION', cw / 2, ch * 0.1);
      // The map: world x -24..24 (left to right), z -24..28 (top to bottom). North is up.
      const mx = (x: number) => cw * 0.06 + ((x + 24) / 58) * cw * 0.88;
      const mz = (z: number) => ch * 0.15 + ((z + 24) / 52) * ch * 0.8;
      const colors: Partial<Record<RoomName, string>> = { control: '#5a4890', gen: '#8a5a2a', pump: '#2f6a6a', workshop: '#7a6a3a', hangar: '#4a5a3a' };
      const label: Record<RoomName, string> = {
        hall: 'MAIN HALL',
        gen: 'GENERATOR',
        pump: 'PUMP ROOM',
        workshop: 'WORKSHOP',
        corridor: '',
        control: 'CONTROL ROOM',
        tunnel: 'ENTRANCE',
        hangar: 'HANGAR',
      };
      for (const [name, r] of Object.entries(ROOMS) as [RoomName, (typeof ROOMS)[RoomName]][]) {
        g.fillStyle = colors[name] ?? '#3a4560';
        g.fillRect(mx(r.minX), mz(r.minZ), mx(r.maxX) - mx(r.minX), mz(r.maxZ) - mz(r.minZ));
        g.strokeStyle = '#f1e6cf';
        g.lineWidth = 2;
        g.strokeRect(mx(r.minX), mz(r.minZ), mx(r.maxX) - mx(r.minX), mz(r.maxZ) - mz(r.minZ));
        if (label[name]) {
          g.fillStyle = '#f1e6cf';
          g.font = `700 ${Math.round(ch * (name === 'tunnel' ? 0.032 : 0.042))}px "Chakra Petch", sans-serif`;
          g.fillText(label[name], mx((r.minX + r.maxX) / 2), mz((r.minZ + r.maxZ) / 2) + ch * 0.015);
        }
      }
      // The comms tower outside the hangar.
      g.fillStyle = '#e0a54a';
      g.beginPath();
      g.arc(mx(31.5), mz(-14), ch * 0.014, 0, Math.PI * 2);
      g.fill();
      g.font = `600 ${Math.round(ch * 0.03)}px "Chakra Petch", sans-serif`;
      g.fillText('TOWER', mx(31.5), mz(-14) + ch * 0.045);
      // "You are here".
      g.fillStyle = '#ff8a4a';
      g.beginPath();
      g.arc(mx(-6), mz(17), ch * 0.018, 0, Math.PI * 2);
      g.fill();
      g.font = `600 ${Math.round(ch * 0.032)}px "Chakra Petch", sans-serif`;
      g.fillText('YOU ARE HERE', mx(-6), mz(17) - ch * 0.03);
      g.fillStyle = '#e0a54a';
      g.fillText('N ↑', cw * 0.92, ch * 0.1);
    },
    W,
    H,
  );
  const board = new THREE.Mesh(new THREE.PlaneGeometry(W, H), material);
  // On the inside of the south wall of the hall, left of the entrance, facing north.
  board.position.set(-5.2, 1.9, 17.76);
  board.rotation.y = Math.PI;
  bc.scene.add(board);
  return board.position.clone();
}
