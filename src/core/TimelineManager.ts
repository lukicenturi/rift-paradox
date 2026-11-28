/**
 * The timeline manager keeps the current timeline and the transition between two timelines.
 * The transition is a progress value from 0 to 1. A wave goes out from the player:
 * an object at distance d changes when progress > d / WAVE_RANGE.
 * The player can reverse a transition: the progress then goes back to 0.
 */
import type { Timeline } from '../state/types';

export const TRANSITION_SECONDS = 1.5;
export const WAVE_RANGE = 60;

export type TimelineListener = (event: 'start' | 'reverse' | 'complete', from: Timeline, to: Timeline) => void;

export class TimelineManager {
  current: Timeline = 'present';
  from: Timeline = 'present';
  to: Timeline = 'present';
  progress = 0; // 0 = from, 1 = to
  private direction: 1 | -1 = 1;
  active = false;
  private listeners = new Set<TimelineListener>();

  on(l: TimelineListener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit(e: 'start' | 'reverse' | 'complete', from: Timeline, to: Timeline): void {
    for (const l of this.listeners) l(e, from, to);
  }

  /** Request a change. Returns false if nothing happens. */
  request(target: Timeline): boolean {
    if (this.active) {
      // A request for the origin while a transition runs reverses it.
      if (target === this.from && this.direction === 1) {
        this.direction = -1;
        this.emit('reverse', this.to, this.from);
        return true;
      }
      if (target === this.to && this.direction === -1) {
        this.direction = 1;
        this.emit('reverse', this.from, this.to);
        return true;
      }
      return false;
    }
    if (target === this.current) return false;
    this.from = this.current;
    this.to = target;
    this.progress = 0;
    this.direction = 1;
    this.active = true;
    this.emit('start', this.from, this.to);
    return true;
  }

  /** Set the timeline at once, with no transition. */
  jump(t: Timeline): void {
    this.current = this.from = this.to = t;
    this.active = false;
    this.progress = 0;
  }

  update(dt: number): void {
    if (!this.active) return;
    this.progress += (this.direction * dt) / TRANSITION_SECONDS;
    if (this.progress >= 1) {
      this.progress = 1;
      this.active = false;
      this.current = this.to;
      this.emit('complete', this.from, this.to);
    } else if (this.progress <= 0) {
      this.progress = 0;
      this.active = false;
      this.current = this.from;
      this.emit('complete', this.to, this.from);
    }
  }

  /** The timeline that an object at distance `dist` from the wave origin shows now. */
  timelineAt(dist: number): Timeline {
    if (!this.active) return this.current;
    return this.progress > Math.min(0.97, dist / WAVE_RANGE) ? this.to : this.from;
  }

  /** The timeline that the player stands in (for collisions and interactions). */
  get playerTimeline(): Timeline {
    if (!this.active) return this.current;
    return this.progress > 0.5 ? this.to : this.from;
  }

  /** The direction of the wave: true while it goes to `to`. */
  get forward(): boolean {
    return this.direction === 1;
  }
}
