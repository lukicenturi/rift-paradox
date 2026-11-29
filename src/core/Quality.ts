/** The graphics quality setting. It is kept in local storage. */
export type QualityLevel = 'high' | 'medium' | 'low';

export interface QualitySettings {
  level: QualityLevel;
  label: string;
  pixelRatio: number;
  /** Shadow map size, or 0 for no shadows. */
  shadows: number;
  ambientOcclusion: boolean;
  /** The part of the ground cover (rocks, grass) that is drawn, 0..1. */
  scatter: number;
}

const LEVELS: Record<QualityLevel, QualitySettings> = {
  high: { level: 'high', label: 'High', pixelRatio: 1.75, shadows: 2048, ambientOcclusion: true, scatter: 1 },
  medium: { level: 'medium', label: 'Medium', pixelRatio: 1.25, shadows: 1024, ambientOcclusion: false, scatter: 0.6 },
  low: { level: 'low', label: 'Low', pixelRatio: 1, shadows: 0, ambientOcclusion: false, scatter: 0.3 },
};

const KEY = 'paradox-quality';
/** The level that the game chose itself (the player did not choose one). */
const AUTO_KEY = 'paradox-quality-auto';

function read(key: string): QualityLevel | null {
  try {
    const v = localStorage.getItem(key) as QualityLevel | null;
    return v && v in LEVELS ? v : null;
  } catch {
    return null;
  }
}

/** True when the player chose a level in Settings. Then the game does not change it. */
export function playerChoseQuality(): boolean {
  return read(KEY) !== null;
}

export function loadQuality(): QualitySettings {
  return LEVELS[read(KEY) ?? read(AUTO_KEY) ?? 'high'];
}

/**
 * The first start, with no level chosen: a level from the graphics card. A software renderer gets Low;
 * a laptop or phone graphics chip, or a small processor, gets Medium.
 */
export function detectQuality(gl: WebGLRenderingContext | WebGL2RenderingContext): QualitySettings {
  const saved = read(KEY) ?? read(AUTO_KEY);
  if (saved) return LEVELS[saved];
  let name = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).toLowerCase();
  } catch {
    // No name: decide from the processor only.
  }
  let level: QualityLevel = 'high';
  if (/swiftshader|llvmpipe|software|basic render/.test(name)) level = 'low';
  else if (/intel|mali|adreno|powervr|videocore/.test(name) || (navigator.hardwareConcurrency || 8) <= 4) level = 'medium';
  return LEVELS[level];
}

/** The game runs slowly: one level lower, kept as the game's own choice (the player can still choose in Settings). */
export function lowerQuality(q: QualitySettings): QualitySettings | null {
  const next: QualityLevel | null = q.level === 'high' ? 'medium' : q.level === 'medium' ? 'low' : null;
  if (!next) return null;
  try {
    localStorage.setItem(AUTO_KEY, next);
  } catch {
    // No storage: the level lasts for this session only.
  }
  return LEVELS[next];
}

/** Choose a level directly (the Settings screen), and keep it. */
export function setQuality(level: QualityLevel): QualitySettings {
  try {
    localStorage.setItem(KEY, level);
  } catch {
    // No storage: the setting lasts for this session only.
  }
  return LEVELS[level];
}

export function nextQuality(q: QualitySettings): QualitySettings {
  const order: QualityLevel[] = ['high', 'medium', 'low'];
  const next = LEVELS[order[(order.indexOf(q.level) + 1) % order.length]];
  try {
    localStorage.setItem(KEY, next.level);
  } catch {
    // No storage: the setting lasts for this session only.
  }
  return next;
}
