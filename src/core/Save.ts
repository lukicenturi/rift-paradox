/** Save and load the progress in local storage. One slot. */
import type { Facts } from '../state/WorldState';
import type { Timeline } from '../state/types';

// A new key for the Bella rename: older saves use fact names that no longer exist, so they start fresh.
let KEY = 'rift-paradox-save-v3';

/** Development only: use a separate save slot, so that tests never touch the player's save. */
export function useTestSave(): void {
  KEY = 'rift-paradox-save-test';
}

/** One conversation in the log: who, in which year, and the lines (speaker name and text). */
export interface TalkEntry {
  title: string;
  year: string;
  lines: { who: string; text: string }[];
}

export interface SaveData {
  facts: Readonly<Facts>;
  timeline: Timeline;
  x: number;
  z: number;
  yaw: number;
  done: string[];
  links: string[];
  /** The field log (optional: older saves do not have it). */
  known?: string[];
  seenLog?: string[];
  /** What people said: the recent conversations (optional: older saves do not have it). */
  talk?: TalkEntry[];
}

export function writeSave(s: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage can be full or blocked. The game still runs without a save.
  }
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SaveData;
    if (!s || typeof s !== 'object' || !s.facts || !['past', 'present', 'future'].includes(s.timeline)) return null;
    return s;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(KEY + '-photos');
  } catch {
    // Nothing to do.
  }
}

/** The field log photos (one small JPEG for each card), kept next to the save. */
export function loadPhotos(): Record<string, string> {
  try {
    const raw = localStorage.getItem(KEY + '-photos');
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function writePhotos(p: Record<string, string>): void {
  try {
    localStorage.setItem(KEY + '-photos', JSON.stringify(p));
  } catch {
    // Storage can be full. The log shows a blank frame instead.
  }
}
