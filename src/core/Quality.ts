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

export function loadQuality(): QualitySettings {
  try {
    const v = localStorage.getItem(KEY) as QualityLevel | null;
    if (v && v in LEVELS) return LEVELS[v];
  } catch {
    // No storage: use the default.
  }
  return LEVELS.high;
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
