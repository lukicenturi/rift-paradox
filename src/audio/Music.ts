/**
 * The music: a slow, quiet score, made in code (no sound files).
 * The theme starts from the beacon's 3 tones (D, E, B). The piece changes with the time and the stage:
 *   prologue:       the motif on a soft piano, over a cold, open drone (B, no third).
 *   2614 (past):    a felt piano, a warm pad and a cello. Act I is a curious tune (G Lydian); Act II brings the theme
 *                   (D major, but it starts on the G chord); in Act III the theme is full, with a cello line and a
 *                   soft light above it; Act IV is the same motif in B minor, and the cello sings it.
 *   2914 (present): single piano notes over a cold drone. Open fifths, long silences. Darker in Act IV.
 *   3207 (future):  the motif bends (B becomes B flat, in a whole-tone colour). Glass tones that swell, and a whisper.
 *   the ending:     the full theme, two times, then silence.
 * The music plays in phrases with silence between them, so that the world can breathe.
 * The tempos are slow and the notes are long: this is not a dance.
 */

/** A chord: the low note, and the notes of the pad above it (MIDI numbers). */
type Chord = { bass: number; notes: number[] };
type Note = [midi: number | null, beats: number];
type Source = AudioScheduledSourceNode;

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const ch = (bass: number, ...notes: number[]): Chord => ({ bass, notes });

// The warm chords of 2614. Sevenths, ninths and suspended chords: no plain triads.
const Gmaj7 = ch(43, 55, 59, 62, 66);
const DoverFs = ch(42, 57, 62, 66);
const Em9 = ch(40, 55, 59, 62, 66);
const Asus = ch(45, 57, 62, 64);
const EmOverA = ch(45, 55, 59, 64);
const Bm7 = ch(47, 57, 62, 66);
const Dadd9 = ch(50, 57, 62, 64, 66);
const AoverG = ch(43, 57, 61, 64);

/**
 * The main melody (8 bars of 4 beats). Bar 1 and bar 5 are the beacon's motif.
 * Bar 2 answers the motif one step lower (C sharp, D, A): the half steps keep the tune away from a 5-note scale.
 */
const THEME: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [73, 1], [74, 1], [69, 2],
  [71, 1.5], [73, 0.5], [74, 1], [78, 1],
  [76, 3], [null, 1],
  [74, 1], [76, 1], [71, 2],
  [73, 1], [74, 1], [78, 2],
  [79, 1.5], [78, 0.5], [76, 1], [73, 1],
  [74, 4],
];
// The theme starts on the G chord, not on the home chord: it reaches for home, and arrives only in the last bar.
const THEME_CHORDS = [Gmaj7, DoverFs, Em9, Asus, Gmaj7, Bm7, EmOverA, Dadd9];
/** The cello line under the theme: one or two long notes in each bar. */
const THEME_CELLO: Note[] = [[59, 4], [57, 4], [55, 4], [52, 4], [59, 4], [62, 2], [61, 2], [59, 2], [61, 2], [62, 4]];

/** Act I in 2614: a curious tune in G Lydian (the C sharp is the question). It ends open, on a suspended chord. */
const CURIOUS: Note[] = [
  [71, 1], [74, 1], [76, 2],
  [73, 3], [69, 1],
  [71, 2], [66, 2],
  [67, 4],
  [71, 1], [74, 1], [76, 2],
  [78, 2], [76, 1], [73, 1],
  [74, 3], [71, 1],
  [76, 4],
];
const CURIOUS_CHORDS = [Gmaj7, AoverG, Gmaj7, Em9, Gmaj7, AoverG, Bm7, Asus];

/** Act IV: the door. B minor. Bar 7 falls through A sharp (the F sharp major chord): the hard choice. */
const Bm9 = ch(47, 54, 61, 62, 66);
const Bm = ch(47, 54, 59, 62, 66);
const GmajLow = ch(43, 54, 59, 62);
const FsSus = ch(42, 54, 59, 61);
const FsMajor = ch(42, 54, 58, 61);
const DOOR: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [74, 1], [73, 1], [69, 2],
  [71, 1], [74, 1], [76, 1], [79, 1],
  [78, 3], [null, 1],
  [74, 1], [76, 1], [71, 2],
  [79, 2], [78, 1], [74, 1],
  [76, 1.5], [74, 0.5], [73, 1], [70, 1],
  [71, 4],
];
const DOOR_CHORDS = [Bm9, GmajLow, Em9, FsSus, Bm9, GmajLow, FsMajor, Bm];

/** The prologue: only the motif, over open chords (8 beats each). */
const Bsus2 = ch(47, 54, 61, 66);
const Gopen = ch(43, 50, 57, 62, 66);
const Em9Low = ch(40, 52, 59, 62, 66);
const WAKE: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 8],
  [74, 2], [76, 2], [71, 2], [73, 2],
  [66, 8],
];
const WAKE_CHORDS = [Bsus2, Gopen, Em9Low, Bsus2];

/** 2914: the lonely version. Bare fifths, and it does not come home (the last chord stays open). */
const B5 = ch(47, 54, 59);
const GoverB = ch(47, 55, 62, 66);
const Esus2 = ch(40, 52, 59, 66);
const FsOpen = ch(42, 54, 59, 61);
const LONELY: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 8],
  [null, 2], [74, 2], [73, 4],
  [null, 2], [71, 2], [66, 4],
];
/** The answer, low and slow: F sharp, G, F sharp (one half step up and back: a sigh). */
const LONELY_LOW: Note[] = [
  [59, 4], [null, 4],
  [66, 4], [67, 4],
  [66, 8],
  [null, 8],
];
const LONELY_CHORDS = [B5, GoverB, Esus2, FsOpen];

/** 2914 in Act IV: darker. The motif one octave down, over a cello drone. It stops on the F sharp chord and waits. */
const BmLow = ch(47, 54, 62, 66);
const GmajDark = ch(43, 55, 62, 66);
const EmDark = ch(40, 52, 59, 67);
const DARK: Note[] = [
  [62, 2], [64, 2], [59, 4],
  [null, 4], [62, 2], [64, 2],
  [67, 6], [66, 2],
  [61, 8],
];
const DARK_HIGH: Note[] = [
  [null, 8],
  [71, 4], [69, 4],
  [67, 4], [64, 4],
  [66, 8],
];
const DARK_CHORDS = [BmLow, GmajDark, EmDark, FsMajor];
const DARK_CELLO: Note[] = [[47, 8], [43, 8], [40, 8], [42, 8]];

/** 3207: the strange version. The motif bends: B becomes B flat, and the notes come from a whole-tone scale. */
const BbLydian = ch(46, 53, 57, 62, 64);
const CLydian = ch(48, 55, 62, 64, 66);
const BbAug = ch(46, 54, 58, 62);
const Dhollow = ch(50, 57, 62, 64);
const BENT: Note[] = [
  [74, 2], [76, 2], [70, 4],
  [null, 4], [72, 2], [74, 2],
  [76, 2], [78, 2], [70, 4],
  [74, 8],
];
const BENT_CHORDS = [BbLydian, CLydian, BbAug, Dhollow];

/** One piece of music: what plays, how fast, and how long the silence after it is. */
interface Piece {
  bpm: number;
  chords: Chord[];
  /** Beats in each chord (4 = one bar). */
  beatsPerChord?: number;
  /** The melodies. Phrase number n plays melody n (they go around). */
  melodies: Note[][];
  /** The voice of the melody: a felt piano, or a glass tone that swells and bends. */
  voice: 'piano' | 'glass';
  /** The pad under the phrase: warm (2614), cold (2914) or bent (3207). */
  pad: 'warm' | 'cold' | 'bent';
  /** The left hand of the piano: 2 slow notes in each bar, or 4. */
  hand?: 'half' | 'flow';
  /** A cello on the low note of each chord. */
  bass?: boolean;
  /** A cello line. */
  cello?: Note[];
  /** The cello also sings the melody, one octave down (Act IV: the door). */
  celloSings?: boolean;
  /** From this phrase on, a soft light doubles the melody one octave up (Act III: the Lantern shines). */
  shineFrom?: number;
  rest: [number, number];
  /** Play this many phrases, then stop (the ending: the theme two times, then silence). */
  times?: number;
}

export type MusicPiece = 'wake' | 'present' | 'present-late' | 'past-1' | 'past-2' | 'past-3' | 'past-4' | 'future' | 'ending';

const PIECES: Record<MusicPiece, Piece> = {
  wake: { bpm: 48, chords: WAKE_CHORDS, beatsPerChord: 8, melodies: [WAKE], voice: 'piano', pad: 'cold', rest: [30, 50] },
  present: { bpm: 46, chords: LONELY_CHORDS, beatsPerChord: 8, melodies: [LONELY, LONELY_LOW], voice: 'piano', pad: 'cold', rest: [35, 60] },
  'present-late': { bpm: 44, chords: DARK_CHORDS, beatsPerChord: 8, melodies: [DARK, DARK_HIGH], voice: 'piano', pad: 'cold', cello: DARK_CELLO, rest: [30, 50] },
  'past-1': { bpm: 56, chords: CURIOUS_CHORDS, melodies: [CURIOUS], voice: 'piano', pad: 'warm', hand: 'half', rest: [18, 30] },
  'past-2': { bpm: 58, chords: THEME_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'half', bass: true, rest: [16, 28] },
  'past-3': { bpm: 60, chords: THEME_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'flow', bass: true, cello: THEME_CELLO, shineFrom: 0, rest: [16, 26] },
  'past-4': { bpm: 50, chords: DOOR_CHORDS, melodies: [DOOR], voice: 'piano', pad: 'warm', hand: 'half', bass: true, celloSings: true, rest: [18, 30] },
  future: { bpm: 40, chords: BENT_CHORDS, beatsPerChord: 8, melodies: [BENT], voice: 'glass', pad: 'bent', rest: [22, 40] },
  ending: { bpm: 54, chords: THEME_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'flow', bass: true, cello: THEME_CELLO, shineFrom: 1, rest: [4, 6], times: 2 },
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

/** One phrase that plays now: its output, and its sound sources (so that a change of piece can stop them). */
interface Phrase {
  gain: GainNode;
  srcs: Source[];
}

export class Music {
  private bus: GainNode;
  private phrase: Phrase | null = null;
  private srcs: Source[] = [];
  private phraseEnd = 0;
  private nextAt = 0;
  private piece: MusicPiece | null | undefined = undefined;
  private count = 0;
  private noiseBuf: AudioBuffer | null = null;

  constructor(
    private ac: AudioContext,
    out: AudioNode,
    reverb: AudioNode,
  ) {
    this.bus = ac.createGain();
    this.bus.gain.value = 1;
    this.bus.connect(out);
    // A long room around the music: space is a part of this score.
    const send = ac.createGain();
    send.gain.value = 0.6;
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
    const t = this.ac.currentTime;
    p.gain.gain.setTargetAtTime(0, t, fade / 3);
    // Stop the sources too (also those that did not start yet), so that they use no CPU after the fade.
    for (const s of p.srcs) {
      try {
        s.stop(t + fade + 0.3);
      } catch {
        // The source ended already.
      }
    }
    setTimeout(() => p.gain.disconnect(), fade * 1000 + 500);
  }

  /** Plays one phrase of a piece. Returns its length in seconds. */
  private play(p: Piece, t0: number): number {
    this.stopPhrase(0.5);
    const g = this.ac.createGain();
    g.gain.value = 1;
    g.connect(this.bus);
    this.srcs = [];
    this.phrase = { gain: g, srcs: this.srcs };
    const n = this.count++;
    const beat = 60 / p.bpm;
    const per = p.beatsPerChord ?? 4;
    const bar = per * beat;
    for (const [i, c] of p.chords.entries()) {
      const at = t0 + i * bar;
      if (p.pad === 'warm') this.warmPad(g, at, c, bar);
      else if (p.pad === 'cold') this.coldPad(g, at, c, bar);
      else this.bentPad(g, at, c, bar, i % 2 ? 1 : -1);
      if (p.bass) this.cello(g, c.bass, at, bar, 0.04);
      if (p.hand) this.hand(g, at, c, beat, p.hand === 'flow');
    }
    if (p.cello) this.line(p.cello, t0, beat, (m, at, dur) => this.cello(g, m, at, dur, 0.034));
    const melody = p.melodies[n % p.melodies.length];
    if (p.voice === 'glass') {
      // The bent note (B flat) falls a little more at its end.
      this.line(melody, t0, beat, (m, at, dur) => this.glass(g, m, at, dur, m === 70 ? -45 : 0));
    } else {
      this.line(melody, t0, beat, (m, at, dur) => this.piano(g, m, at, dur, 0.13, 0.12));
    }
    if (p.celloSings) this.line(melody, t0, beat, (m, at, dur) => this.cello(g, m - 12, at, dur, 0.042));
    if (p.shineFrom !== undefined && n >= p.shineFrom) this.line(melody, t0, beat, (m, at, dur) => this.shine(g, m + 12, at, dur));
    return p.chords.length * bar + 4;
  }

  /** Calls `voice` for each note of a line (not for the rests). */
  private line(notes: Note[], t0: number, beat: number, voice: (m: number, at: number, dur: number) => void): void {
    let b = 0;
    for (const [m, len] of notes) {
      const at = t0 + b * beat;
      b += len;
      if (m !== null) voice(m, at, len * beat);
    }
  }

  /** Starts a source, stops it at `end`, and keeps it so that stopPhrase can stop it sooner. */
  private run(s: Source, at: number, end: number): void {
    s.start(at);
    s.stop(end);
    this.srcs.push(s);
  }

  /** The left hand of the piano: the low note, then slow chord notes. No fast patterns. */
  private hand(out: AudioNode, at: number, c: Chord, beat: number, flow: boolean): void {
    const n = c.notes;
    const late = () => Math.random() * 0.025;
    this.piano(out, c.bass, at + late(), beat * 4, 0.085, -0.25);
    if (flow) {
      this.piano(out, n[0], at + beat + late(), beat * 3, 0.05, -0.15);
      this.piano(out, n[1], at + beat * 2 + late(), beat * 2, 0.055, -0.05);
      this.piano(out, n[2], at + beat * 3 + late(), beat * 2, 0.045, -0.15);
    } else {
      this.piano(out, n[1], at + beat * 2 + late(), beat * 2, 0.055, -0.15);
    }
  }

  /**
   * A felt piano: a sine and a soft triangle. The filter closes after the hit, so that the tone is round, not bright.
   * The note rings after its written length, as with the pedal down.
   */
  private piano(out: AudioNode, m: number, at: number, dur: number, vol: number, pan: number): void {
    const ac = this.ac;
    const f = hz(m);
    const ring = Math.min(Math.max(2.4, 5.5 - (m - 40) * 0.07), dur + 2.2);
    const peak = vol * (0.88 + Math.random() * 0.24);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(Math.min(2600, f * 5), at);
    lp.frequency.exponentialRampToValueAtTime(Math.min(1100, f * 2), at + 0.7);
    const e = ac.createGain();
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(peak, at + 0.014);
    e.gain.exponentialRampToValueAtTime(peak * 0.5, at + 0.3);
    e.gain.exponentialRampToValueAtTime(0.0004, at + ring);
    const pn = ac.createStereoPanner();
    pn.pan.value = pan;
    for (const [type, det, lv] of [['sine', 0, 0.75], ['triangle', 4, 0.4]] as const) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = det;
      const g = ac.createGain();
      g.gain.value = lv;
      o.connect(g).connect(lp);
      this.run(o, at, at + ring + 0.05);
    }
    lp.connect(e).connect(pn).connect(out);
  }

  /** A soft light above the melody: one pure tone with a slow start. */
  private shine(out: AudioNode, m: number, at: number, dur: number): void {
    const o = this.ac.createOscillator();
    o.frequency.value = hz(m);
    const e = this.ac.createGain();
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(0.014, at + Math.min(0.5, dur * 0.6));
    e.gain.exponentialRampToValueAtTime(0.0003, at + dur + 1.6);
    o.connect(e).connect(out);
    this.run(o, at, at + dur + 1.7);
  }

  /** A cello: two saw waves behind a low filter, a slow bow, and a small vibrato that comes late. */
  private cello(out: AudioNode, m: number, at: number, dur: number, vol: number): void {
    const ac = this.ac;
    const f = hz(m);
    const end = at + dur + 0.9;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.6;
    lp.frequency.setValueAtTime(Math.min(900, Math.max(320, f * 2)), at);
    lp.frequency.linearRampToValueAtTime(Math.min(1300, Math.max(420, f * 3.2)), at + Math.min(1.2, dur * 0.6));
    lp.frequency.linearRampToValueAtTime(Math.min(900, Math.max(320, f * 2)), end);
    const e = ac.createGain();
    const bow = Math.min(0.45, dur * 0.4);
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(vol, at + bow);
    e.gain.setValueAtTime(vol, at + Math.max(bow, dur - 0.1));
    e.gain.linearRampToValueAtTime(0, end);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 4.8;
    const depth = ac.createGain();
    depth.gain.setValueAtTime(0, at + Math.min(0.6, dur * 0.4));
    depth.gain.linearRampToValueAtTime(f * 0.004, at + Math.min(1.6, dur));
    lfo.connect(depth);
    for (const det of [-5, 5]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      depth.connect(o.frequency);
      o.connect(lp);
      this.run(o, at, end + 0.05);
    }
    this.run(lfo, at, end + 0.05);
    lp.connect(e).connect(out);
  }

  /** The envelope of a pad: a slow swell, then a slow fall into the next chord. */
  private swell(at: number, dur: number, vol: number): GainNode {
    const e = this.ac.createGain();
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(vol, at + Math.min(3.5, dur * 0.45));
    e.gain.setValueAtTime(vol, at + dur * 0.8);
    e.gain.linearRampToValueAtTime(0, at + dur + 2.6);
    return e;
  }

  /** 2614: a warm pad. Pairs of detuned saw waves behind a low filter that opens a little, as a breath. */
  private warmPad(out: AudioNode, at: number, c: Chord, dur: number): void {
    const ac = this.ac;
    const end = at + dur + 2.7;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.3;
    lp.frequency.setValueAtTime(520, at);
    lp.frequency.linearRampToValueAtTime(880, at + dur * 0.55);
    lp.frequency.linearRampToValueAtTime(520, end);
    const e = this.swell(at, dur, 0.0135);
    for (const m of c.notes) {
      for (const det of [-8, 7]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = hz(m);
        o.detune.value = det + (Math.random() - 0.5) * 4;
        o.connect(lp);
        this.run(o, at, end);
      }
    }
    lp.connect(e).connect(out);
  }

  /** 2914: a cold pad. Pure tones only, a low drone, and a thin tone high above (the cold air). */
  private coldPad(out: AudioNode, at: number, c: Chord, dur: number): void {
    const ac = this.ac;
    const end = at + dur + 2.7;
    const e = this.swell(at, dur, 1);
    const top = c.notes[c.notes.length - 1];
    const tones: [number, number][] = [[c.bass, 0.05], [c.bass + 12, 0.02], ...c.notes.map((m): [number, number] => [m, 0.017]), [top + 24, 0.0035]];
    for (const [m, lv] of tones) {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = hz(m);
      o.detune.value = (Math.random() - 0.5) * 6;
      const g = ac.createGain();
      g.gain.value = lv;
      o.connect(g).connect(e);
      this.run(o, at, end);
    }
    e.connect(out);
  }

  /** 3207: a pad that does not stay in tune. The tones drift apart during the chord. A whisper of noise moves above. */
  private bentPad(out: AudioNode, at: number, c: Chord, dur: number, dir: number): void {
    const ac = this.ac;
    const end = at + dur + 2.7;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(500, at);
    lp.frequency.linearRampToValueAtTime(1500, at + dur * 0.6);
    lp.frequency.linearRampToValueAtTime(500, end);
    const e = this.swell(at, dur, 1);
    const tones: [number, number][] = [[c.bass, 0.045], ...c.notes.map((m): [number, number] => [m, 0.02])];
    for (const [i, [m, lv]] of tones.entries()) {
      const o = ac.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = hz(m);
      // Each tone drifts in its own direction (the low note stays).
      const drift = i === 0 ? 0 : dir * (i % 2 ? 1 : -1) * (12 + i * 5);
      o.detune.setValueAtTime(-drift * 0.3, at);
      o.detune.linearRampToValueAtTime(drift, end);
      const g = ac.createGain();
      g.gain.value = lv;
      o.connect(g).connect(lp);
      this.run(o, at, end);
    }
    lp.connect(e).connect(out);
    // The whisper: noise through a narrow filter that moves from one chord note to a different one.
    const top = c.notes[c.notes.length - 1];
    const src = ac.createBufferSource();
    src.buffer = this.noise();
    src.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 14;
    bp.frequency.setValueAtTime(hz(top + 12), at);
    bp.frequency.exponentialRampToValueAtTime(hz(c.notes[1] + 24), at + dur * 0.7);
    bp.frequency.exponentialRampToValueAtTime(hz(c.notes[0] + 24), end);
    const w = this.swell(at, dur, 0.11);
    const pn = ac.createStereoPanner();
    pn.pan.setValueAtTime(-0.6 * dir, at);
    pn.pan.linearRampToValueAtTime(0.6 * dir, end);
    src.connect(bp).connect(w).connect(pn).connect(out);
    this.run(src, at, end);
  }

  /**
   * 3207: a glass tone. It grows from nothing (as a sound that plays in reverse), and it comes up into tune.
   * `fall`: the cents that the note falls at its end (the bent note).
   */
  private glass(out: AudioNode, m: number, at: number, dur: number, fall: number): void {
    const ac = this.ac;
    const f = hz(m);
    const top = at + dur * 0.55;
    const end = at + dur + 3;
    const e = ac.createGain();
    e.gain.setValueAtTime(0.0005, at);
    e.gain.exponentialRampToValueAtTime(0.06, top);
    e.gain.exponentialRampToValueAtTime(0.0004, end);
    for (const [ratio, lv] of [[1, 1], [2, 0.16], [3.01, 0.05]] as const) {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * ratio;
      o.detune.setValueAtTime(-38, at);
      o.detune.linearRampToValueAtTime(0, top);
      o.detune.linearRampToValueAtTime(fall, end);
      const g = ac.createGain();
      g.gain.value = lv;
      o.connect(g).connect(e);
      this.run(o, at, end + 0.05);
    }
    e.connect(out);
  }

  /** 2 seconds of white noise, made once and kept. */
  private noise(): AudioBuffer {
    if (this.noiseBuf) return this.noiseBuf;
    const sr = this.ac.sampleRate;
    const buf = this.ac.createBuffer(1, sr * 2, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    return buf;
  }
}
