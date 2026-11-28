/**
 * A small dialogue runner. A conversation is a list of steps: lines, choices and fact changes.
 * It is not a big dialogue tree: each choice holds a few lines and then the conversation continues.
 */
import type { Facts } from '../state/WorldState';
import type { Derived } from '../state/Causality';
import type { Emotion, Pose } from '../characters/Character';

export type Speaker = 'mara' | 'you' | 'rec' | 'note' | 'dosh' | 'rourke';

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
  mara: 'Mara',
  you: 'You',
  rec: 'Mara · recording',
  note: '',
  dosh: 'Dosh',
  rourke: 'Commander Rourke',
};

export interface DialogueView {
  showLine(line: Line): void;
  showChoices(options: string[]): void;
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

  constructor(private readonly view: DialogueView) {}

  start(steps: Step[]): void {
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
    if (!this.active || this.choices) return;
    if (!this.lineDone) {
      this.lineTime = 999;
      return;
    }
    this.next();
  }

  choose(index: number): void {
    if (!this.choices) return;
    const opt = this.shown[index];
    if (!opt) return;
    this.choices = null;
    // A choice in brackets is an action, not a spoken line.
    const said: Step[] = opt.text.startsWith('(') ? [] : [{ who: 'you', text: opt.text }];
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
        this.view.showChoices(this.shown.map((c) => c.text));
        return;
      }
      this.current = step;
      this.lineTime = 0;
      this.view.showLine(step);
      this.onLine(step);
      return;
    }
  }

  private test(c: Cond): boolean {
    const s = this.state();
    return s ? c(s.f, s.d) : true;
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
