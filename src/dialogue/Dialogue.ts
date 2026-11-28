/**
 * A small dialogue runner. A conversation is a list of steps: lines, choices and fact changes.
 * It is not a big dialogue tree: each choice holds a few lines and then the conversation continues.
 */
import type { Facts } from '../state/WorldState';
import type { Derived } from '../state/Causality';
import type { Emotion, Pose } from '../characters/Character';

export type Speaker = 'bella' | 'you' | 'rec' | 'note' | 'dosh' | 'rourke';

/** A condition on what the player knows now. A step or a choice with a false condition is skipped. */
export type Cond = (f: Readonly<Facts>, d: Derived) => boolean;

export interface Line {
  if?: Cond;
  who: Speaker;
  text: string;
  emo?: Emotion;
  pose?: Pose;
  /** A short music cue under the line: sad (loss), dread (danger), hope (good news). */
  cue?: 'sad' | 'dread' | 'hope';
}
export interface ChoiceOption {
  /** Show this option only when the player knows enough to say it. */
  if?: Cond;
  text: string;
  then: Step[];
}
export interface ChoiceStep {
  if?: Cond;
  choice: ChoiceOption[];
}
export interface SetStep {
  if?: Cond;
  set: Partial<Facts>;
}
export type Step = Line | ChoiceStep | SetStep;

export interface Conversation {
  id: string;
  /** The conversation is available now. */
  when: (f: Readonly<Facts>, d: Derived) => boolean;
  steps: Step[];
  /** Repeatable conversations are idle talk. Others play once. */
  repeat?: boolean;
}

export const SPEAKER_NAME: Record<Speaker, string> = {
  bella: 'Bella',
  you: 'You',
  rec: 'Bella · recording',
  note: '',
  dosh: 'Dosh',
  rourke: 'Commander Rourke',
};

/** How a line is shown: typed (live), or at once when the player rewinds. */
export interface LineView {
  /** Show the whole line at once (a line that the player already saw). */
  full?: boolean;
  /** While rewinding: which earlier line this is (1-based) and how many lines there are so far. */
  review?: { at: number; of: number };
  /** The player can go back to an earlier line. */
  canBack?: boolean;
}

export interface DialogueView {
  showLine(line: Line, view?: LineView): void;
  showChoices(options: string[], canBack?: boolean): void;
  hide(): void;
}

export class DialogueRunner {
  private stack: { steps: Step[]; i: number }[] = [];
  active = false;
  current: Line | null = null;
  choices: ChoiceStep | null = null;
  /** The time since the line started (for the typewriter). */
  lineTime = 0;
  onSet: (p: Partial<Facts>) => void = () => {};
  onLine: (l: Line) => void = () => {};
  onEnd: () => void = () => {};
  /** The facts now, for the conditions on steps and choices. */
  state: () => { f: Readonly<Facts>; d: Derived } | null = () => null;
  /** The options shown now (after the conditions). */
  private shown: ChoiceOption[] = [];
  /** Every line of this conversation that the player saw, in order (for rewinding). */
  readonly seen: Line[] = [];
  /** -1: live. Otherwise the index in `seen` of the earlier line on screen now. */
  review = -1;
  /** Called for each line that the player sees (for the saved transcript). */
  onShown: (l: Line) => void = () => {};

  constructor(private readonly view: DialogueView) {}

  start(steps: Step[]): void {
    this.seen.length = 0;
    this.review = -1;
    this.stack = [{ steps, i: 0 }];
    this.active = true;
    this.next();
  }

  /** Characters per second of the typewriter. */
  static readonly CPS = 48;

  get lineDone(): boolean {
    return !this.current || this.lineTime * DialogueRunner.CPS >= this.current.text.length;
  }

  update(dt: number): void {
    if (this.active) this.lineTime += dt;
  }

  /** E or click: finish the line, or go to the next step. */
  advance(): void {
    if (!this.active) return;
    if (this.review >= 0) return this.forward();
    if (this.choices) return;
    if (!this.lineDone) {
      this.lineTime = 999;
      return;
    }
    this.next();
  }

  /** Q: show the line before the one on screen. Nothing that the line did happens again. */
  back(): void {
    if (!this.active) return;
    const live = this.liveIndex();
    if (this.review < 0) this.review = live;
    if (this.review <= 0) return;
    this.review--;
    this.view.showLine(this.seen[this.review], { full: true, review: { at: this.review + 1, of: this.seen.length }, canBack: this.review > 0 });
  }

  /** E while rewinding: the next line, and at the end, back to where the conversation is now. */
  private forward(): void {
    this.review++;
    if (this.review >= this.liveIndex()) {
      this.review = -1;
      if (this.choices) this.view.showChoices(this.shown.map((c) => c.text), this.seen.length > 0);
      else if (this.current) {
        this.lineTime = 999;
        this.view.showLine(this.current, { full: true, canBack: this.seen.length > 1 });
      }
      return;
    }
    this.view.showLine(this.seen[this.review], { full: true, review: { at: this.review + 1, of: this.seen.length }, canBack: true });
  }

  /** The place of the live screen in `seen`: the current line, or (with choices open) after the last line. */
  private liveIndex(): number {
    return this.choices ? this.seen.length : this.seen.length - 1;
  }

  choose(index: number): void {
    if (!this.choices || this.review >= 0) return;
    const opt = this.shown[index];
    if (!opt) return;
    this.choices = null;
    // A choice in brackets is an action, not a spoken line. It still goes into the history.
    const action = opt.text.startsWith('(');
    if (action) {
      const l: Line = { who: 'you', text: opt.text };
      this.seen.push(l);
      this.onShown(l);
    }
    const said: Step[] = action ? [] : [{ who: 'you', text: opt.text }];
    this.stack.push({ steps: [...said, ...opt.then], i: 0 });
    this.next();
  }

  private next(): void {
    for (;;) {
      const top = this.stack[this.stack.length - 1];
      if (!top) return this.end();
      if (top.i >= top.steps.length) {
        this.stack.pop();
        continue;
      }
      const step = top.steps[top.i++];
      if (step.if && !this.test(step.if)) continue;
      if ('set' in step) {
        this.onSet(step.set);
        continue;
      }
      if ('choice' in step) {
        this.shown = step.choice.filter((c) => !c.if || this.test(c.if));
        if (!this.shown.length) continue;
        this.choices = step;
        this.view.showChoices(this.shown.map((c) => c.text), this.seen.length > 0);
        return;
      }
      this.current = step;
      this.lineTime = 0;
      this.seen.push(step);
      this.onShown(step);
      this.view.showLine(step, { canBack: this.seen.length > 1 });
      this.onLine(step);
      return;
    }
  }

  private test(c: Cond): boolean {
    const s = this.state();
    return s ? c(s.f, s.d) : true;
  }

  /** Pause: hide the conversation, but keep its place. */
  suspend(): void {
    this.view.hide();
  }

  /** After a pause: show the conversation again, where it stopped. */
  redraw(): void {
    if (!this.active) return;
    this.review = -1;
    if (this.choices) this.view.showChoices(this.shown.map((c) => c.text), this.seen.length > 0);
    else if (this.current) {
      this.lineTime = 999;
      this.view.showLine(this.current, { full: true, canBack: this.seen.length > 1 });
    }
  }

  end(): void {
    this.active = false;
    this.current = null;
    this.choices = null;
    this.stack = [];
    this.view.hide();
    this.onEnd();
  }
}
