/**
 * The music: a small, original folk theme, made in code (no sound files).
 * The theme starts from the beacon's 3 tones (D, E, B). The piece changes with the time and the stage:
 *   prologue:       only the motif on bells, over a slow pad.
 *   2614 (past):    a fingerpicked guitar and a bass. Act I is a curious tune; Act II brings the reed and the theme;
 *                   in Act III the theme doubles one octave up; Act IV is the same motif in a bittersweet minor key.
 *   2914 (present): the guitar, slower and alone, in a minor key. Long silences. Darker in Act IV.
 *   3207 (future):  glass bells. The motif bends (B becomes B flat).
 *   the ending:     the full theme.
 * The music plays in phrases with silence between them, so that the world can breathe.
 */

type Chord = { root: number; minor?: boolean; sus?: boolean };
type Note = [midi: number | null, beats: number];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// D major. Chords in the guitar range (root near D3 = 50).
const D: Chord = { root: 50 };
const Bm: Chord = { root: 47, minor: true };
const G: Chord = { root: 43 };
const A: Chord = { root: 45 };
const Em: Chord = { root: 52, minor: true };
const Bb: Chord = { root: 46 };
const C: Chord = { root: 48 };
const Dsus: Chord = { root: 50, sus: true };

/** The main melody (8 bars of 4 beats). Bar 1 and bar 5 are the beacon's motif. */
const THEME: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [69, 1], [71, 0.5], [74, 0.5], [76, 2],
  [78, 1.5], [76, 0.5], [74, 1], [71, 1],
  [69, 3], [null, 1],
  [74, 1], [76, 1], [71, 2],
  [67, 1], [69, 1], [71, 1], [74, 1],
  [76, 1.5], [74, 0.5], [71, 1], [69, 1],
  [74, 4],
];
const THEME_CHORDS = [D, Bm, G, A, D, Em, A, D];

/** The lonely version: B minor, the motif only, with space. */
const LONELY: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [null, 4],
  [74, 1], [76, 1], [71, 1], [69, 1],
  [66, 4],
];
const LONELY_CHORDS = [Bm, G, D, A, Bm, G, Em, Bm];

/** Act I in 2614: a curious tune in G. Everything is new. */
const CURIOUS: Note[] = [
  [71, 1], [74, 1], [76, 2],
  [74, 1], [71, 1], [69, 2],
  [67, 1], [69, 1], [71, 1], [74, 1],
  [69, 4],
  [71, 1], [74, 1], [76, 1], [79, 1],
  [78, 1], [76, 1], [74, 2],
  [72, 1], [71, 1], [69, 1], [71, 1],
  [67, 4],
];
const CURIOUS_CHORDS = [G, D, C, D, G, D, C, G];

/** Act IV: the door. B minor, with a hard F sharp major. Bittersweet. */
const FSharp: Chord = { root: 42 };
const DOOR: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [74, 1], [73, 1], [69, 2],
  [71, 1], [74, 1], [76, 1], [78, 1],
  [73, 4],
  [74, 1], [76, 1], [71, 2],
  [67, 1], [71, 1], [74, 2],
  [76, 1.5], [74, 0.5], [73, 1], [69, 1],
  [71, 4],
];
const DOOR_CHORDS = [Bm, G, Em, FSharp, Bm, G, FSharp, Bm];

/** The strange version: the motif bends. */
const BENT: Note[] = [
  [74, 2], [76, 2], [70, 4],
  [null, 4], [72, 2], [74, 2],
  [76, 2], [74, 2], [70, 4],
  [74, 8],
];
const BENT_CHORDS = [D, Bb, C, Dsus];

/** The prologue: only the beacon's motif on bells, over a slow pad. */
const WAKE: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 8],
  [74, 2], [76, 2], [71, 4],
  [null, 8],
];
const WAKE_CHORDS = [Bm, Bm, G, G];

/** One piece of music: what plays, how fast, and how long the silence after it is. */
interface Piece {
  bpm: number;
  chords: Chord[];
  /** Beats in each chord (4 = one bar). */
  beatsPerChord?: number;
  melody?: Note[];
  voice?: 'reed' | 'pluck' | 'bell';
  /** Play the melody in every phrase, or in every second phrase. */
  melodyEvery?: 1 | 2;
  /** Double the melody one octave up, on plucked strings (Act III: the Lantern shines). */
  octave?: boolean;
  guitar?: 'full' | 'sparse';
  bass?: boolean;
  pad?: boolean;
  rest: [number, number];
  /** Play this many phrases, then stop (the ending: the theme two times, then silence). */
  times?: number;
}

export type MusicPiece = 'wake' | 'present' | 'present-late' | 'past-1' | 'past-2' | 'past-3' | 'past-4' | 'future' | 'ending';

const PIECES: Record<MusicPiece, Piece> = {
  wake: { bpm: 56, chords: WAKE_CHORDS, beatsPerChord: 8, melody: WAKE, voice: 'bell', melodyEvery: 1, pad: true, rest: [30, 50] },
  present: { bpm: 64, chords: LONELY_CHORDS, melody: LONELY, voice: 'pluck', melodyEvery: 2, guitar: 'sparse', rest: [35, 60] },
  'present-late': { bpm: 58, chords: DOOR_CHORDS, melody: LONELY, voice: 'bell', melodyEvery: 2, guitar: 'sparse', pad: true, rest: [30, 50] },
  'past-1': { bpm: 80, chords: CURIOUS_CHORDS, melody: CURIOUS, voice: 'pluck', melodyEvery: 2, guitar: 'full', bass: true, rest: [16, 28] },
  'past-2': { bpm: 84, chords: THEME_CHORDS, melody: THEME, voice: 'reed', melodyEvery: 2, guitar: 'full', bass: true, rest: [14, 26] },
  'past-3': { bpm: 90, chords: THEME_CHORDS, melody: THEME, voice: 'reed', melodyEvery: 1, octave: true, guitar: 'full', bass: true, rest: [14, 24] },
  'past-4': { bpm: 68, chords: DOOR_CHORDS, melody: DOOR, voice: 'reed', melodyEvery: 1, guitar: 'sparse', bass: true, pad: true, rest: [18, 30] },
  future: { bpm: 50, chords: BENT_CHORDS, beatsPerChord: 8, melody: BENT, voice: 'bell', melodyEvery: 1, pad: true, rest: [22, 40] },
  ending: { bpm: 70, chords: THEME_CHORDS, melody: THEME, voice: 'reed', melodyEvery: 1, guitar: 'full', bass: true, pad: true, rest: [4, 6], times: 2 },
};

/** Which piece plays: it depends on the time and on the stage of the story. */
export function pickPiece(time: 'past' | 'present' | 'future', act: number, ending: boolean): MusicPiece | null {
  if (ending) return 'ending';
  // Inside the crashed lander (act -1): no music. The alarm is enough.
  if (act < 0) return null;
  if (time === 'future') return 'future';
  if (time === 'present') return act === 0 ? 'wake' : act >= 4 ? 'present-late' : 'present';
  return (['past-1', 'past-1', 'past-2', 'past-3', 'past-4'] as const)[Math.max(0, Math.min(4, act))];
}

export class Music {
  private bus: GainNode;
  private phrase: GainNode | null = null;
  private phraseEnd = 0;
  private nextAt = 0;
  private piece: MusicPiece | null | undefined = undefined;
  private count = 0;
  private cache = new Map<number, AudioBuffer>();

  constructor(
    private ac: AudioContext,
    out: AudioNode,
    reverb: AudioNode,
  ) {
    this.bus = ac.createGain();
    this.bus.gain.value = 1;
    this.bus.connect(out);
    const send = ac.createGain();
    send.gain.value = 0.45;
    this.bus.connect(send).connect(reverb);
  }

  /** Called each frame. duck: 0 = full, 1 = silent (a time jump, a quiet moment). */
  update(piece: MusicPiece | null, duck: number): void {
    const t = this.ac.currentTime;
    this.bus.gain.setTargetAtTime(0.9 * (1 - duck), t, 0.4);
    if (piece !== this.piece) {
      const first = !this.piece;
      this.stopPhrase(1.5);
      this.piece = piece;
      this.count = 0;
      // A new piece starts after a short silence (the ending starts at once; out of the lander, a long breath first).
      this.nextAt = t + (piece === 'ending' ? 1 : first ? 12 : 6);
    }
    if (piece === null || t < this.nextAt || (this.phrase && t < this.phraseEnd)) return;
    const p = PIECES[piece];
    if (p.times !== undefined && this.count >= p.times) return;
    const len = this.play(p, t + 0.1);
    this.phraseEnd = t + len;
    this.nextAt = this.phraseEnd + p.rest[0] + Math.random() * (p.rest[1] - p.rest[0]);
  }

  private stopPhrase(fade: number): void {
    const p = this.phrase;
    if (!p) return;
    this.phrase = null;
    p.gain.setTargetAtTime(0, this.ac.currentTime, fade / 3);
    setTimeout(() => p.disconnect(), fade * 1000 + 500);
  }

  /** Plays one phrase of a piece. Returns its length in seconds. */
  private play(p: Piece, t0: number): number {
    this.stopPhrase(0.5);
    const g = this.ac.createGain();
    g.gain.value = 1;
    g.connect(this.bus);
    this.phrase = g;
    const n = this.count++;
    const beat = 60 / p.bpm;
    const per = p.beatsPerChord ?? 4;
    if (p.guitar) this.guitar(g, t0, p.chords, beat, per, p.guitar === 'sparse' ? 0.75 : 1, p.guitar === 'sparse');
    if (p.bass) this.bass(g, t0, p.chords, beat, per);
    if (p.pad) for (const [i, ch] of p.chords.entries()) this.pad(g, t0 + i * per * beat, ch, per * beat);
    if (p.melody && n % (p.melodyEvery ?? 1) === 0) {
      this.melody(g, t0, p.melody, beat, p.voice ?? 'pluck');
      if (p.octave) this.melody(g, t0, p.melody.map(([m, l]) => [m === null ? null : m + 12, l] as Note), beat, 'pluck', 0.09);
    }
    return p.chords.length * per * beat + 3;
  }

  /** Fingerpicking: 8 notes in each bar, the bass on beats 1 and 3. */
  private guitar(out: AudioNode, t0: number, chords: Chord[], beat: number, per: number, vol: number, sparse = false): void {
    const pattern = [0, 3, 2, 4, 1, 3, 2, 4];
    for (const [bar, ch] of chords.entries()) {
      const v = this.voicing(ch);
      for (let i = 0; i < per * 2; i++) {
        if (sparse && (i % 8 === 5 || i % 8 === 7) && Math.random() < 0.6) continue;
        const at = t0 + (bar * per + i * 0.5) * beat + (Math.random() - 0.5) * 0.02;
        const accent = i % 8 === 0 ? 1 : i % 8 === 4 ? 0.8 : 0.55;
        this.pluck(out, v[pattern[i % 8]], at, 0.16 * vol * accent * (0.85 + Math.random() * 0.3), (i % 2 ? 0.35 : -0.25));
      }
    }
  }

  private voicing(c: Chord): number[] {
    const third = c.sus ? 5 : c.minor ? 3 : 4;
    return [c.root, c.root + 7, c.root + 12, c.root + 12 + third, c.root + 19];
  }

  /** A soft upright-bass note on the root of each bar. */
  private bass(out: AudioNode, t0: number, chords: Chord[], beat: number, per: number): void {
    for (const [bar, ch] of chords.entries()) {
      const at = t0 + bar * per * beat;
      const o = this.ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hz(ch.root - 12);
      const e = this.ac.createGain();
      e.gain.setValueAtTime(0, at);
      e.gain.linearRampToValueAtTime(0.09, at + 0.04);
      e.gain.exponentialRampToValueAtTime(0.001, at + beat * 3.6);
      o.connect(e).connect(out);
      o.start(at);
      o.stop(at + beat * 4);
    }
  }

  private melody(out: AudioNode, t0: number, notes: Note[], beat: number, voice: 'reed' | 'pluck' | 'bell', vol = 0.2): void {
    let b = 0;
    for (const [m, len] of notes) {
      const at = t0 + b * beat;
      b += len;
      if (m === null) continue;
      if (voice === 'reed') this.reed(out, m, at, len * beat);
      else if (voice === 'pluck') this.pluck(out, m, at, vol, 0.1);
      else this.bell(out, m, at, 0.06);
    }
  }

  /** A harmonica-like reed: two detuned waves, a soft filter, a slow vibrato. */
  private reed(out: AudioNode, m: number, at: number, dur: number): void {
    const ac = this.ac;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1500;
    f.Q.value = 0.8;
    const e = ac.createGain();
    const peak = 0.045;
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(peak, at + 0.09);
    e.gain.setValueAtTime(peak * 0.85, at + Math.max(0.1, dur - 0.15));
    e.gain.linearRampToValueAtTime(0, at + dur + 0.12);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 5.2;
    const depth = ac.createGain();
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(hz(m) * 0.006, at + Math.min(0.6, dur));
    lfo.connect(depth);
    for (const [type, det] of [['sawtooth', -4], ['square', 5]] as const) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = hz(m);
      o.detune.value = det;
      depth.connect(o.frequency);
      const lv = ac.createGain();
      lv.gain.value = type === 'square' ? 0.35 : 0.6;
      o.connect(lv).connect(f);
      o.start(at);
      o.stop(at + dur + 0.2);
    }
    lfo.start(at);
    lfo.stop(at + dur + 0.2);
    f.connect(e).connect(out);
  }

  /** A glass bell: inharmonic partials and a long tail. */
  private bell(out: AudioNode, m: number, at: number, vol: number): void {
    for (const [ratio, v, decay] of [[1, 1, 4.5], [2.76, 0.35, 2], [5.4, 0.15, 1.1], [0.5, 0.25, 5]] as const) {
      const o = this.ac.createOscillator();
      o.frequency.value = hz(m) * ratio;
      o.detune.value = (Math.random() - 0.5) * 12;
      const e = this.ac.createGain();
      e.gain.setValueAtTime(0, at);
      e.gain.linearRampToValueAtTime(vol * v, at + 0.01);
      e.gain.exponentialRampToValueAtTime(0.0005, at + decay);
      o.connect(e).connect(out);
      o.start(at);
      o.stop(at + decay + 0.1);
    }
  }

  /** A slow, breathing pad under the bells. */
  private pad(out: AudioNode, t0: number, c: Chord, dur: number): void {
    for (const m of this.voicing(c).slice(1, 4)) {
      const o = this.ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = hz(m);
      o.detune.value = (Math.random() - 0.5) * 14;
      const e = this.ac.createGain();
      e.gain.setValueAtTime(0, t0);
      e.gain.linearRampToValueAtTime(0.022, t0 + dur * 0.4);
      e.gain.linearRampToValueAtTime(0, t0 + dur + 1);
      o.connect(e).connect(out);
      o.start(t0);
      o.stop(t0 + dur + 1.2);
    }
  }

  /** A plucked string (Karplus-Strong), made once for each pitch and kept. */
  private pluck(out: AudioNode, m: number, at: number, vol: number, pan: number): void {
    const src = this.ac.createBufferSource();
    src.buffer = this.string(m);
    const e = this.ac.createGain();
    e.gain.value = vol;
    const p = this.ac.createStereoPanner();
    p.pan.value = pan;
    src.connect(e).connect(p).connect(out);
    src.start(at);
  }

  private string(m: number): AudioBuffer {
    const hit = this.cache.get(m);
    if (hit) return hit;
    const sr = this.ac.sampleRate;
    const len = Math.floor(sr * 3.2);
    const buf = this.ac.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const period = Math.max(2, Math.round(sr / hz(m)));
    const ring = new Float32Array(period);
    // A soft pick: smoothed noise.
    let prev = 0;
    for (let i = 0; i < period; i++) {
      prev = prev * 0.5 + (Math.random() * 2 - 1) * 0.5;
      ring[i] = prev;
    }
    const decay = m < 50 ? 0.9985 : m < 62 ? 0.997 : 0.995;
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const j = i % period;
      const v = ring[j];
      d[i] = v;
      ring[j] = decay * 0.5 * (v + ring[(j + 1) % period]);
      peak = Math.max(peak, Math.abs(v));
    }
    if (peak > 0) for (let i = 0; i < len; i++) d[i] /= peak;
    this.cache.set(m, buf);
    return buf;
  }
}
