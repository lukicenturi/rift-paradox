/**
 * Palette, painted canvas textures and shared materials.
 * The atmosphere system changes the tint of the "tinted" materials for each timeline.
 */
import * as THREE from 'three';

export const PALETTE = {
  orange: 0xd9822b,
  ochre: 0xc89a3c,
  mutedYellow: 0xe3c565,
  navy: 0x1d2640,
  deepNavy: 0x121828,
  teal: 0x4f8a8b,
  dustyTeal: 0x6fa3a0,
  cream: 0xeadfc8,
  brown: 0x7a5236,
  darkBrown: 0x4a3324,
  rust: 0x9c4a2a,
  violet: 0x8b5cf6,
  skin: 0xd39a72,
  hair: 0x7a3322,
};

function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A painted panel texture: soft brush strokes, panel lines, small dirt. */
type Pattern = 'panel' | 'tile' | 'plain' | 'planks' | 'plate' | 'small' | 'ribbed';
function panelTexture(seed: number, lines: Pattern, size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = rand(seed);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  // Brush strokes.
  for (let i = 0; i < 420; i++) {
    const v = 225 + Math.floor(r() * 30);
    g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.18 + r() * 0.2})`;
    const w = 8 + r() * 40;
    g.save();
    g.translate(r() * size, r() * size);
    g.rotate((r() - 0.5) * 0.6);
    g.fillRect(-w / 2, -2, w, 3 + r() * 5);
    g.restore();
  }
  g.strokeStyle = 'rgba(70,55,40,0.45)';
  g.lineWidth = 2;
  if (lines === 'panel') {
    g.strokeRect(4, 4, size - 8, size - 8);
    g.beginPath();
    g.moveTo(4, size * 0.62);
    g.lineTo(size - 4, size * 0.62);
    g.stroke();
    g.fillStyle = 'rgba(70,55,40,0.5)';
    for (const [x, y] of [
      [14, 14],
      [size - 14, 14],
      [14, size - 14],
      [size - 14, size - 14],
    ]) {
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
    }
  } else if (lines === 'planks') {
    // Vertical boards with a little grain.
    for (let i = 0; i < 4; i++) {
      const x = (i * size) / 4;
      g.fillStyle = `rgba(90,60,35,${0.05 + r() * 0.1})`;
      g.fillRect(x, 0, size / 4, size);
      g.strokeStyle = 'rgba(60,40,25,0.55)';
      g.beginPath();
      g.moveTo(x + 1, 0);
      g.lineTo(x + 1, size);
      g.stroke();
      g.strokeStyle = 'rgba(80,55,30,0.15)';
      for (let k = 0; k < 6; k++) {
        const gx = x + 6 + r() * (size / 4 - 12);
        g.beginPath();
        g.moveTo(gx, 0);
        g.bezierCurveTo(gx + 4, size * 0.3, gx - 4, size * 0.7, gx + 2, size);
        g.stroke();
      }
    }
  } else if (lines === 'plate') {
    // A diamond tread plate.
    g.fillStyle = 'rgba(40,40,45,0.28)';
    for (let y = 0; y < size; y += 16)
      for (let x = (y / 16) % 2 ? 8 : 0; x < size; x += 16) {
        g.save();
        g.translate(x + 4, y + 4);
        g.rotate(((y / 16) % 2 ? 1 : -1) * 0.7);
        g.fillRect(-5, -1.2, 10, 2.4);
        g.restore();
      }
    g.strokeRect(2, 2, size - 4, size - 4);
  } else if (lines === 'small') {
    // Small square tiles (wet rooms).
    g.strokeStyle = 'rgba(40,60,70,0.4)';
    for (let i = 0; i <= 8; i++) {
      g.beginPath();
      g.moveTo((i * size) / 8, 0);
      g.lineTo((i * size) / 8, size);
      g.moveTo(0, (i * size) / 8);
      g.lineTo(size, (i * size) / 8);
      g.stroke();
    }
  } else if (lines === 'ribbed') {
    // Corrugated sheet metal.
    for (let x = 0; x < size; x += 16) {
      const grad = g.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.18)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.12)');
      grad.addColorStop(1, 'rgba(0,0,0,0.18)');
      g.fillStyle = grad;
      g.fillRect(x, 0, 16, size);
    }
  } else if (lines === 'tile') {
    g.strokeStyle = 'rgba(60,45,35,0.4)';
    for (let i = 0; i <= 2; i++) {
      g.beginPath();
      g.moveTo((i * size) / 2, 0);
      g.lineTo((i * size) / 2, size);
      g.moveTo(0, (i * size) / 2);
      g.lineTo(size, (i * size) / 2);
      g.stroke();
    }
  }
  // Dirt at the bottom of the texture.
  const grad = g.createLinearGradient(0, size * 0.7, 0, size);
  grad.addColorStop(0, 'rgba(90,70,50,0)');
  grad.addColorStop(1, 'rgba(90,70,50,0.18)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let cache: ReturnType<typeof buildTextures> | null = null;
function buildTextures() {
  return {
    panel: panelTexture(7, 'panel'),
    tile: panelTexture(11, 'tile'),
    plain: panelTexture(23, 'plain'),
    planks: panelTexture(31, 'planks'),
    plate: panelTexture(37, 'plate'),
    small: panelTexture(41, 'small'),
    ribbed: panelTexture(43, 'ribbed'),
  };
}
export function textures() {
  if (!cache) cache = buildTextures();
  return cache;
}

export interface MatOptions {
  map?: THREE.Texture;
  emissive?: number;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flat?: boolean;
}

export function mat(color: number, o: MatOptions = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: o.map ?? null,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissiveIntensity ?? 1,
    roughness: o.roughness ?? 0.85,
    metalness: o.metalness ?? 0.05,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
    flatShading: o.flat ?? true,
  });
}

/** A material whose color changes with the atmosphere tint. */
export interface Tinted {
  material: THREE.MeshStandardMaterial;
  base: THREE.Color;
  /** 0 = does not follow the tint, 1 = fully follows. */
  strength: number;
}

export const tintedMaterials: Tinted[] = [];

export function tinted(color: number, o: MatOptions = {}, strength = 1): THREE.MeshStandardMaterial {
  const m = mat(color, o);
  tintedMaterials.push({ material: m, base: new THREE.Color(color), strength });
  return m;
}

const tmp = new THREE.Color();
export function applyTint(tint: THREE.Color): void {
  for (const t of tintedMaterials) {
    tmp.setRGB(1, 1, 1).lerp(tint, t.strength);
    t.material.color.copy(t.base).multiply(tmp);
  }
}

/** The shared station materials. */
let shared: ReturnType<typeof buildShared> | null = null;
function buildShared() {
  const tx = textures();
  const wallMap = tx.panel.clone();
  wallMap.repeat.set(1, 1);
  wallMap.needsUpdate = true;
  const floorMap = tx.tile.clone();
  floorMap.repeat.set(1, 1);
  floorMap.needsUpdate = true;
  return {
    wall: tinted(PALETTE.cream, { map: wallMap }),
    wallStripe: tinted(PALETTE.ochre),
    wallDark: tinted(0x37415a),
    floor: tinted(0xb59b7a, { map: floorMap }),
    ceiling: tinted(0x2a3350, { map: tx.plain }),
    trim: tinted(PALETTE.brown),
    metal: tinted(0x8a8f8f, { metalness: 0.35, roughness: 0.6 }),
    pipe: tinted(PALETTE.dustyTeal, { metalness: 0.2, roughness: 0.6 }),
    pipeOrange: tinted(PALETTE.orange),
    hull: tinted(0xd8ccb0, { map: tx.panel }),
    hullDark: tinted(0x5a5f6e),
    rock: tinted(0x9a6b45),
    rockDark: tinted(0x6e4a33),
    ground: tinted(0xb07a48, { flat: true }),
    wood: tinted(0x8a5a35),
    rubble: tinted(0x8b8172),
  };
}
/** Each room has its own colors and surfaces, so that it is easy to remember. */
export interface RoomTheme {
  wall: number;
  wallTex?: 'panel' | 'plain' | 'planks' | 'small' | 'ribbed';
  stripe: number;
  rib: number;
  floor: number;
  floorTex?: 'tile' | 'plate' | 'small' | 'planks' | 'plain';
  ceiling: number;
  /** Lower is shinier (wet tiles). */
  rough?: number;
}

export interface RoomMaterials {
  wall: THREE.MeshStandardMaterial;
  stripe: THREE.MeshStandardMaterial;
  rib: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
}

const roomCache = new Map<RoomTheme, RoomMaterials>();
export function roomMaterials(t: RoomTheme): RoomMaterials {
  const hit = roomCache.get(t);
  if (hit) return hit;
  const tx = textures();
  const out = {
    wall: tinted(t.wall, { map: tx[t.wallTex ?? 'panel'], roughness: t.rough }),
    stripe: tinted(t.stripe),
    rib: tinted(t.rib),
    floor: tinted(t.floor, { map: tx[t.floorTex ?? 'tile'], roughness: t.rough }),
    ceiling: tinted(t.ceiling, { map: tx.plain }),
  };
  roomCache.set(t, out);
  return out;
}

export function materials() {
  if (!shared) shared = buildShared();
  return shared;
}

/** Emissive materials that the atmosphere and the power state control. */
export function glow(color: number, intensity = 1.5): THREE.MeshStandardMaterial {
  return mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.5 });
}
