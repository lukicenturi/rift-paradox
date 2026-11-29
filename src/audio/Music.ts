/**
 * The music: a slow, quiet score, made in code (no sound files).
 * The theme starts from the beacon's 3 tones (D, E, B). The piece follows the story:
 *   2614 (past):    a felt piano, a warm pad and a cello. Bella is alive here, so this music is human.
 *                   Act I is a curious tune; when the generator runs with the wrong cooling, the tune becomes uneasy.
 *                   Act II brings the theme; after the letter, the piano plays it more slowly, with a cello.
 *                   Act III is the full theme with a soft light; when the message can tear the Rift, it loses its home chord.
 *                   Act IV is the motif in B minor; with the Keeper in place, it becomes a slow vigil.
 *                   All of it gets a little slower as the last night comes closer.
 *   2914 (present): single piano notes over a cold drone. One piece for each state of the station:
 *                   dark (the first history), flooded, burned, powered, after Bella's remains, the torn sky, the Keeper.
 *   3207 (future):  glass tones that swell. Overgrown is calm, frozen is high and thin, ash is low,
 *                   the open Seam bends out of tune, and a Keeper history almost comes home.
 *   the 5 endings:  each one has its own piece. It plays 2 or 3 phrases, then it stops.
 * The choices of the player add a colour to the next phrase (a soft light, or a low shadow). They do not start the piece again.
 * The music plays in phrases with silence between them, so that the world can breathe.
 * The tempos are slow and the notes are long: this is not a dance.
 */
import type { WorldContext } from '../state/Causality';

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

// ---------- 2914: one piece for each state of the station ----------

/** Flooded: E minor. High notes fall as drops of water. The answer is low: B, C, B (a sigh under the water). */
const CoverE = ch(40, 55, 60, 64, 71);
const Am9 = ch(45, 52, 60, 64, 71);
const Bsus4 = ch(47, 54, 59, 64);
const DROWNED: Note[] = [
  [86, 1], [88, 1], [83, 2], [null, 1], [79, 1], [76, 2],
  [null, 2], [84, 1], [83, 1], [79, 2], [76, 2],
  [null, 2], [81, 1], [76, 1], [72, 2], [71, 2],
  [null, 2], [78, 2], [76, 4],
];
const DROWNED_DEEP: Note[] = [
  [59, 4], [null, 4],
  [60, 4], [59, 4],
  [57, 6], [null, 2],
  [54, 8],
];
const DROWNED_CHORDS = [Em9Low, CoverE, Am9, Bsus4];

/** Burned: B Phrygian. The C natural falls a half step to B: nothing grows here. Low piano, and a cello that does not move. */
const CoverB = ch(47, 55, 60, 64);
const ASHES: Note[] = [
  [62, 2], [64, 2], [59, 4],
  [null, 2], [60, 2], [64, 2], [60, 2],
  [67, 4], [66, 2], [64, 2],
  [60, 3], [59, 5],
];
const ASHES_HIGH: Note[] = [
  [null, 8],
  [79, 4], [76, 4],
  [null, 2], [71, 6],
  [72, 2], [71, 6],
];
const ASHES_CHORDS = [B5, CoverB, EmDark, B5];
const ASHES_CELLO: Note[] = [[47, 16], [40, 8], [47, 8]];

/** Powered: the station runs, and the control room is open. The motif goes up this time (D, E, F sharp), and it ends on a question. */
const LIT: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 2], [74, 2], [76, 2], [78, 2],
  [81, 4], [78, 2], [74, 2],
  [76, 6], [null, 2],
];
const LIT_LOW: Note[] = [
  [null, 4], [66, 4],
  [69, 4], [71, 4],
  [69, 8],
  [71, 8],
];
const LIT_CHORDS = [Bsus2, Gopen, DoverFs, Esus2];

/** After the remains: the start of her theme from 2614, as single slow notes. The second time, a cello sings it too. */
const ELEGY: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [73, 2], [74, 2], [69, 4],
  [71, 3], [73, 1], [74, 2], [78, 2],
  [76, 8],
];
const ELEGY_CHORDS = [BmLow, DoverFs, Em9Low, Esus2];

/** A Keeper history: the Rift is held. D major, open and still. The price is not paid yet, so the tune stays in the air. */
const HELD: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 4], [74, 2], [76, 2],
  [78, 6], [null, 2],
  [81, 2], [78, 6],
];
const HELD_LOW: Note[] = [
  [null, 8],
  [69, 4], [71, 4],
  [66, 8],
  [62, 8],
];
const HELD_CHORDS = [Dhollow, Gopen, BmLow, Dadd9];

// ---------- 3207 ----------

/** Overgrown: peace. The motif keeps its B natural. The C sharp is the only strange light. */
const GREEN: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 4], [73, 2], [74, 2],
  [78, 2], [76, 2], [71, 4],
  [74, 8],
];
const GREEN_CHORDS = [Gmaj7, DoverFs, Em9Low, Dhollow];

/** Frozen: the motif very high and thin, over pure cold tones. Long silences. */
const FROZEN: Note[] = [
  [86, 2], [88, 2], [83, 4],
  [null, 8],
  [null, 2], [83, 2], [78, 4],
  [null, 2], [76, 6],
];
const FROZEN_CHORDS = [Esus2, CoverE, B5, Esus2];

/** Ash: the burned tune from 2914, lower and slower. The C natural bends down. */
const CINDER: Note[] = [
  [62, 2], [64, 2], [59, 4],
  [null, 4], [60, 4],
  [67, 4], [64, 4],
  [60, 2], [59, 6],
];
const CINDER_CHORDS = [BmLow, CoverB, EmDark, B5];

/** The open Seam: a second tune for the bent piece. It ends on G sharp over D: the sky is torn. */
const TORN: Note[] = [
  [null, 4], [70, 4],
  [76, 2], [78, 2], [72, 4],
  [null, 2], [74, 2], [70, 4],
  [68, 8],
];

/** A Keeper history in 3207: the motif goes up, as in the powered station. It stops on a suspended chord: somebody paid. */
const KEPT: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 2], [74, 2], [76, 2], [78, 2],
  [81, 4], [78, 4],
  [76, 8],
];
const KEPT_CHORDS = [Dadd9, Gmaj7, Bm7, Asus];

// ---------- 2614: the stages inside the acts ----------

/** Act I, the day-2 danger: E minor. The C natural (bar 2) and the C sharp (bar 7) do not agree. It waits on F sharp. */
const CLydian7 = ch(48, 55, 59, 64, 66);
const UNEASE: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [72, 3], [71, 1],
  [74, 1], [76, 1], [79, 2],
  [78, 3], [null, 1],
  [74, 1], [76, 1], [71, 2],
  [72, 2], [76, 1], [72, 1],
  [73, 3], [69, 1],
  [71, 4],
];
const UNEASE_CHORDS = [Em9, CLydian7, Em9, FsSus, Em9, CLydian7, AoverG, FsSus];

/** Act III, when the message can tear the Rift: the same theme, but it starts in B minor and it does not come home. */
const RISK_CHORDS = [Bm7, GmajLow, Em9, FsSus, Bm7, Gmaj7, EmOverA, Asus];

/** Act IV with the Keeper in place: a vigil. Long notes that fall, and the cello sings them. Who holds the lever? */
const VIGIL: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [74, 2], [71, 2],
  [69, 2], [66, 2],
  [64, 3], [null, 1],
  [67, 1], [71, 1], [76, 2],
  [74, 2], [71, 2],
  [73, 3], [71, 1],
  [71, 4],
];
const VIGIL_CHORDS = [Bm9, GmajLow, DoverFs, Asus, Em9, GmajLow, FsSus, Bm];

// ---------- The 5 endings ----------

/** The First History: cold. Bare fifths, a sigh, then the motif one octave down, one last time. */
const FIRST: Note[] = [
  [74, 2], [76, 2], [71, 4],
  [null, 2], [79, 2], [78, 4],
  [null, 2], [73, 2], [71, 4],
  [62, 2], [64, 2], [59, 4],
];
const FIRST_LOW: Note[] = [
  [59, 4], [null, 4],
  [66, 4], [67, 4],
  [66, 8],
  [null, 2], [59, 6],
];
const FIRST_CHORDS = [B5, GoverB, FsOpen, B5];
const FIRST_CELLO: Note[] = [[47, 8], [43, 8], [42, 8], [47, 8]];

/** The Open Sky: the full, warm theme. But under the home chord, the low note is B flat: a family saved, two worlds lost. */
const DoverBb = ch(46, 57, 62, 66);
const SKY_CHORDS = [Gmaj7, DoverFs, Em9, Asus, Gmaj7, Bm7, EmOverA, DoverBb];

/** The Mechanic: G major, plain and kind. The piano plays the tune one time. Then Dosh hums it, a little off key. */
const Am7 = ch(45, 55, 60, 64);
const Cmaj7 = ch(48, 55, 59, 64);
const Gsix = ch(43, 55, 59, 62, 64);
const MECHANIC: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [72, 1], [74, 1], [69, 2],
  [71, 1.5], [72, 0.5], [74, 1], [79, 1],
  [78, 3], [null, 1],
  [74, 1], [76, 1], [71, 2],
  [72, 1], [74, 1], [76, 2],
  [76, 1.5], [74, 0.5], [71, 1], [69, 1],
  [67, 4],
];
const MECHANIC_CHORDS = [Gmaj7, Am7, Em9, Dadd9, Gmaj7, Cmaj7, Am7, Gsix];

/** Her Choice: B minor, and no left hand. Three short sentences. It comes home to B minor: this time she is not late. */
const CHOICE: Note[] = [
  [74, 1], [76, 1], [71, 2],
  [null, 1], [74, 1], [73, 1], [71, 1],
  [76, 1], [79, 1], [78, 2],
  [73, 3], [null, 1],
  [74, 1], [76, 1], [71, 2],
  [79, 2], [78, 1], [74, 1],
  [73, 2], [70, 2],
  [71, 4],
];

/** The Stranger: the theme starts on B minor (the loss) and comes home to D. The last time, it ends high, on the third: peace. */
const STRANGER_CHORDS = [Bm7, DoverFs, Em9, Asus, Gmaj7, Bm7, EmOverA, Dadd9];
const HOME: Note[] = [...THEME.slice(0, 15), [73, 1], [74, 1], [78, 2], [79, 1.5], [78, 0.5], [76, 1], [81, 1], [78, 4]];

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
  /** The level of the melody (1 = normal). High tunes play more softly. */
  vol?: number;
  /** The pad under the phrase: warm (2614), cold (2914) or bent (3207). */
  pad: 'warm' | 'cold' | 'bent';
  /** The bent pad: how far its tones drift out of tune (1 = normal). */
  drift?: number;
  /** The glass voice: this note falls at its end. */
  bentNote?: number;
  /** The left hand of the piano: 2 slow notes in each bar, or 4. */
  hand?: 'half' | 'flow';
  /** From this phrase on, the left hand plays 4 notes in each bar. */
  flowFrom?: number;
  /** A cello on the low note of each chord. */
  bass?: boolean;
  /** A cello line, and the first phrase that has it. */
  cello?: Note[];
  celloFrom?: number;
  /** The cello also sings the melody, one octave down: in every phrase, or only in each second phrase. */
  celloSings?: boolean | 'odd';
  /** From this phrase on, a soft light doubles the melody one octave up. */
  shineFrom?: number;
  /** From this phrase on, a man hums the melody (a little off key), and the piano keeps only its left hand. */
  humFrom?: number;
  rest: [number, number];
  /** Play this many phrases, then stop (the endings). */
  times?: number;
}

export type MusicPiece =
  | 'wake' | 'present-dark' | 'present-flooded' | 'present-burned' | 'present-powered' | 'present-grief' | 'present-late' | 'present-torn' | 'present-held'
  | 'past-1' | 'past-danger' | 'past-2' | 'past-letter' | 'past-3' | 'past-risk' | 'past-4' | 'past-vigil'
  | 'future-green' | 'future-frozen' | 'future-ash' | 'future-seam' | 'future-held'
  | 'end-restore' | 'end-seam' | 'end-dosh' | 'end-bella' | 'end-you';

export const PIECES: Record<MusicPiece, Piece> = {
  // 2914.
  wake: { bpm: 48, chords: WAKE_CHORDS, beatsPerChord: 8, melodies: [WAKE], voice: 'piano', pad: 'cold', rest: [30, 50] },
  'present-dark': { bpm: 46, chords: LONELY_CHORDS, beatsPerChord: 8, melodies: [LONELY, LONELY_LOW], voice: 'piano', pad: 'cold', rest: [35, 60] },
  'present-flooded': { bpm: 42, chords: DROWNED_CHORDS, beatsPerChord: 8, melodies: [DROWNED, DROWNED_DEEP], voice: 'piano', vol: 0.75, pad: 'cold', rest: [30, 50] },
  'present-burned': { bpm: 42, chords: ASHES_CHORDS, beatsPerChord: 8, melodies: [ASHES, ASHES_HIGH], voice: 'piano', pad: 'cold', cello: ASHES_CELLO, rest: [32, 55] },
  'present-powered': { bpm: 48, chords: LIT_CHORDS, beatsPerChord: 8, melodies: [LIT, LIT_LOW], voice: 'piano', pad: 'cold', shineFrom: 0, rest: [28, 45] },
  'present-grief': { bpm: 44, chords: ELEGY_CHORDS, beatsPerChord: 8, melodies: [ELEGY], voice: 'piano', pad: 'cold', celloSings: 'odd', rest: [30, 50] },
  'present-late': { bpm: 44, chords: DARK_CHORDS, beatsPerChord: 8, melodies: [DARK, DARK_HIGH], voice: 'piano', pad: 'cold', cello: DARK_CELLO, rest: [30, 50] },
  'present-torn': { bpm: 44, chords: BENT_CHORDS, beatsPerChord: 8, melodies: [BENT, TORN], voice: 'piano', pad: 'cold', rest: [28, 46] },
  'present-held': { bpm: 46, chords: HELD_CHORDS, beatsPerChord: 8, melodies: [HELD, HELD_LOW], voice: 'piano', pad: 'cold', rest: [30, 50] },
  // 2614.
  'past-1': { bpm: 56, chords: CURIOUS_CHORDS, melodies: [CURIOUS], voice: 'piano', pad: 'warm', hand: 'half', rest: [18, 30] },
  'past-danger': { bpm: 52, chords: UNEASE_CHORDS, melodies: [UNEASE], voice: 'piano', pad: 'warm', hand: 'half', bass: true, rest: [16, 26] },
  'past-2': { bpm: 58, chords: THEME_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'half', bass: true, rest: [16, 28] },
  'past-letter': { bpm: 52, chords: THEME_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'half', cello: THEME_CELLO, rest: [18, 30] },
  'past-3': { bpm: 60, chords: THEME_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'flow', bass: true, cello: THEME_CELLO, shineFrom: 0, rest: [16, 26] },
  'past-risk': { bpm: 56, chords: RISK_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'flow', bass: true, cello: THEME_CELLO, rest: [16, 26] },
  'past-4': { bpm: 50, chords: DOOR_CHORDS, melodies: [DOOR], voice: 'piano', pad: 'warm', hand: 'half', bass: true, celloSings: true, rest: [18, 30] },
  'past-vigil': { bpm: 46, chords: VIGIL_CHORDS, melodies: [VIGIL], voice: 'piano', pad: 'warm', hand: 'half', bass: true, celloSings: true, rest: [20, 32] },
  // 3207.
  'future-green': { bpm: 42, chords: GREEN_CHORDS, beatsPerChord: 8, melodies: [GREEN], voice: 'glass', pad: 'bent', drift: 0.4, rest: [24, 42] },
  'future-frozen': { bpm: 36, chords: FROZEN_CHORDS, beatsPerChord: 8, melodies: [FROZEN], voice: 'glass', vol: 0.7, pad: 'cold', rest: [28, 46] },
  'future-ash': { bpm: 38, chords: CINDER_CHORDS, beatsPerChord: 8, melodies: [CINDER], voice: 'glass', pad: 'bent', drift: 0.8, bentNote: 60, cello: ASHES_CELLO, rest: [26, 44] },
  'future-seam': { bpm: 40, chords: BENT_CHORDS, beatsPerChord: 8, melodies: [BENT, TORN], voice: 'glass', pad: 'bent', drift: 1.3, bentNote: 70, rest: [22, 40] },
  'future-held': { bpm: 44, chords: KEPT_CHORDS, beatsPerChord: 8, melodies: [KEPT], voice: 'glass', pad: 'warm', bass: true, rest: [24, 40] },
  // The endings.
  'end-restore': { bpm: 44, chords: FIRST_CHORDS, beatsPerChord: 8, melodies: [FIRST, FIRST_LOW], voice: 'piano', pad: 'cold', cello: FIRST_CELLO, rest: [5, 7], times: 2 },
  'end-seam': { bpm: 54, chords: SKY_CHORDS, melodies: [THEME], voice: 'piano', pad: 'warm', hand: 'flow', bass: true, cello: THEME_CELLO, shineFrom: 0, rest: [4, 6], times: 2 },
  'end-dosh': { bpm: 54, chords: MECHANIC_CHORDS, melodies: [MECHANIC], voice: 'piano', pad: 'warm', hand: 'half', bass: true, humFrom: 1, rest: [4, 6], times: 2 },
  'end-bella': { bpm: 46, chords: DOOR_CHORDS, melodies: [CHOICE], voice: 'piano', pad: 'warm', bass: true, celloSings: 'odd', rest: [5, 7], times: 2 },
  'end-you': { bpm: 52, chords: STRANGER_CHORDS, melodies: [THEME, THEME, HOME], voice: 'piano', pad: 'warm', hand: 'half', flowFrom: 1, bass: true, cello: THEME_CELLO, celloFrom: 1, shineFrom: 2, rest: [4, 6], times: 3 },
};

/** The ending that plays (the same names as EndingKind in the mission). */
export type MusicEnding = 'restore' | 'seam' | 'dosh' | 'bella' | 'you';

/** The colour that the choices of the player give to the music: a soft light, nothing, or a low shadow. */
export type Tint = 'warm' | 'plain' | 'shadow';

/** What the music plays now. Only a change of `piece` starts new music. The tint and the weight change the next phrase. */
export interface MusicState {
  piece: MusicPiece | null;
  tint: Tint;
  /** 2614 only: 0 on day 1, 1 on the last day. The music gets a little slower. */
  weight: number;
}

/** Which piece plays: it depends on the time, on the stage of the story, and on the state of the world. */
export function pickPiece(c: WorldContext, act: number, ending: MusicEnding | null): MusicPiece | null {
  if (ending) return `end-${ending}`;
  // Inside the crashed lander (act -1): no music. The alarm is enough.
  if (act < 0) return null;
  const { facts: f, d } = c;
  if (c.timeline === 'future') {
    if (d.seamOpen) return 'future-seam';
    if (d.futureLook === 'frozen') return 'future-frozen';
    if (d.futureLook === 'ash') return 'future-ash';
    return d.governorActive ? 'future-held' : 'future-green';
  }
  if (c.timeline === 'present') {
    if (act === 0) return 'wake';
    if (d.presentLook === 'burned') return 'present-burned';
    if (d.presentLook === 'flooded') return 'present-flooded';
    if (d.presentLook === 'dark') return 'present-dark';
    // The station has power.
    if (d.seamOpen) return 'present-torn';
    if (d.governorActive) return 'present-held';
    // Bella is in the chair, and the agent found her.
    if (f.seenBellaRemains && !d.bellaSurvived) return act >= 4 ? 'present-late' : 'present-grief';
    return 'present-powered';
  }
  if (act <= 1) return d.flooded || d.burned ? 'past-danger' : 'past-1';
  if (act === 2) return f.commsRepaired ? 'past-letter' : 'past-2';
  if (act === 3) return d.seamOpen || f.keptSymbol ? 'past-risk' : 'past-3';
  return d.governorActive ? 'past-vigil' : 'past-4';
}

/**
 * The colour from the choices. Kind acts: the tree lives, the letter arrived, the wrench came back, the player told Bella
 * about the fault, told her the whole truth, and she heard Elias's reply. Cold acts: silence about the fault, the symbol
 * kept from her, half of the truth, and the reply that she refused.
 */
export function pickTint(c: WorldContext, ending: MusicEnding | null): Tint {
  // These 2 endings have their own fixed colour.
  if (ending === 'restore' || ending === 'seam') return 'plain';
  const f = c.facts;
  const n = (...v: boolean[]) => v.filter(Boolean).length;
  const kind = n(f.recyclerFixed, f.commsRepaired, f.wrenchReturned, f.toldFault, f.toldTruth, f.replyHeard);
  const cold = n(f.keptQuiet, f.keptSymbol, f.bellaKnows && !f.toldTruth, f.replyRefused);
  if (f.replyRefused || cold >= 2) return 'shadow';
  return kind - cold >= 3 ? 'warm' : 'plain';
}

/** The year of a piece. A change inside one year is a small change: the music waits before it follows. */
const yearOf = (p: MusicPiece | null): string => (p === null ? 'none' : p === 'wake' ? 'present' : p.slice(0, p.indexOf('-')));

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
  /** The piece that the story asks for, and since when. A new piece must stay asked for some time before it starts. */
  private wanted: MusicPiece | null | undefined = undefined;
  private wantedAt = 0;
  private tint: Tint = 'plain';
  private weight = 0;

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
  update(want: MusicState, duck: number): void {
    const t = this.ac.currentTime;
    this.bus.gain.setTargetAtTime(0.9 * (1 - duck), t, 0.4);
    // The tint and the weight colour the next phrase. They do not stop the phrase that plays.
    this.tint = want.tint;
    this.weight = want.weight;
    const piece = want.piece;
    if (piece !== this.wanted) {
      this.wanted = piece;
      this.wantedAt = t;
    }
    if (piece !== this.piece) {
      const end = piece !== null && yearOf(piece) === 'end';
      const small = !!this.piece && yearOf(piece) === yearOf(this.piece);
      // A change inside one year must stay for 4 seconds (a valve or a ring that the player turns must not start new music).
      if (end || t - this.wantedAt >= (small ? 4 : 0.6)) {
        const first = !this.piece;
        this.stopPhrase(small ? 3 : 1.5);
        this.piece = piece;
        this.count = 0;
        // A new piece starts after a silence. The ending waits for its first chord. Out of the lander: a long breath first.
        this.nextAt = t + (end ? 2.5 : first ? 12 : small ? 8 : 6);
      }
    }
    const now = this.piece;
    if (!now || t < this.nextAt || (this.phrase && t < this.phraseEnd)) return;
    const p = PIECES[now];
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
    const warm = this.tint === 'warm';
    const shadow = this.tint === 'shadow';
    // 2614 gets slower as the last night comes closer. A shadow also slows the music a little.
    const beat = 60 / (p.bpm * (1 - 0.08 * this.weight) * (shadow ? 0.96 : 1));
    const per = p.beatsPerChord ?? 4;
    const bar = per * beat;
    const flow = p.hand === 'flow' || (p.flowFrom !== undefined && n >= p.flowFrom);
    for (const [i, c] of p.chords.entries()) {
      const at = t0 + i * bar;
      if (p.pad === 'warm') this.warmPad(g, at, c, bar, warm ? 1.15 : shadow ? 0.8 : 1);
      else if (p.pad === 'cold') this.coldPad(g, at, c, bar);
      else this.bentPad(g, at, c, bar, i % 2 ? 1 : -1, p.drift ?? 1);
      if (p.bass) this.cello(g, c.bass, at, bar, 0.04);
      if (p.hand) this.hand(g, at, c, beat, flow);
      // The shadow: a very low tone under each chord.
      if (shadow) this.sub(g, c.bass - 12, at, bar);
    }
    if (p.cello && n >= (p.celloFrom ?? 0)) this.line(p.cello, t0, beat, (m, at, dur) => this.cello(g, m, at, dur, 0.034));
    const melody = p.melodies[n % p.melodies.length];
    const hum = p.humFrom !== undefined && n >= p.humFrom;
    const vol = p.vol ?? 1;
    if (hum) {
      // The high note of bar 4 starts much too low and comes up late: he reaches for it. The other notes are only a little off.
      this.line(melody, t0, beat, (m, at, dur) => this.hum(g, m - 12, at, dur, m === 78 ? -55 : Math.random() * 24 - 12));
    } else if (p.voice === 'glass') {
      this.line(melody, t0, beat, (m, at, dur) => this.glass(g, m, at, dur, m === p.bentNote ? -45 : 0, vol));
    } else {
      this.line(melody, t0, beat, (m, at, dur) => this.piano(g, m, at, dur, 0.13 * vol, 0.12));
    }
    if (p.celloSings === true || (p.celloSings === 'odd' && n % 2 === 1)) this.line(melody, t0, beat, (m, at, dur) => this.cello(g, m - 12, at, dur, 0.042));
    // The light: a part of the piece, or (more softly) the colour of kind choices. A shadow removes it. Not above very high tunes.
    const own = p.shineFrom !== undefined && n >= p.shineFrom;
    if (!shadow && !hum && (own || (warm && p.voice === 'piano'))) {
      this.line(melody, t0, beat, (m, at, dur) => {
        if (m <= 81) this.shine(g, m + 12, at, dur, own ? 0.014 : 0.009);
      });
    }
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
  private shine(out: AudioNode, m: number, at: number, dur: number, vol: number): void {
    const o = this.ac.createOscillator();
    o.frequency.value = hz(m);
    const e = this.ac.createGain();
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(vol, at + Math.min(0.5, dur * 0.6));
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

  /**
   * A man who hums with his mouth closed: a soft, round tone. Each note starts under its pitch and comes up to `off`
   * (cents from the true pitch). A note that is far off comes nearly into tune, but late.
   */
  private hum(out: AudioNode, m: number, at: number, dur: number, off: number): void {
    const ac = this.ac;
    const f = hz(m);
    const end = at + dur + 0.35;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.8;
    lp.frequency.value = 700;
    const e = ac.createGain();
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(0.05, at + Math.min(0.1, dur * 0.3));
    e.gain.setValueAtTime(0.05, at + Math.max(0.1, dur - 0.08));
    e.gain.linearRampToValueAtTime(0, end);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 5.2;
    const depth = ac.createGain();
    depth.gain.setValueAtTime(0, at + Math.min(0.5, dur * 0.4));
    depth.gain.linearRampToValueAtTime(f * 0.005, at + Math.min(1.4, dur));
    lfo.connect(depth);
    for (const [type, lv] of [['triangle', 1], ['sawtooth', 0.22]] as const) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.setValueAtTime(off - 28, at);
      o.detune.linearRampToValueAtTime(off, at + Math.min(0.2, dur * 0.4));
      if (Math.abs(off) > 30) o.detune.linearRampToValueAtTime(off * 0.15, at + dur * 0.75);
      depth.connect(o.frequency);
      const g = ac.createGain();
      g.gain.value = lv;
      o.connect(g).connect(lp);
      this.run(o, at, end + 0.05);
    }
    this.run(lfo, at, end + 0.05);
    const pn = ac.createStereoPanner();
    pn.pan.value = -0.1;
    lp.connect(e).connect(pn).connect(out);
  }

  /** The shadow: one pure tone, very low, under a chord. */
  private sub(out: AudioNode, m: number, at: number, dur: number): void {
    const o = this.ac.createOscillator();
    o.frequency.value = hz(Math.max(28, m));
    const e = this.swell(at, dur, 0.035);
    o.connect(e).connect(out);
    this.run(o, at, at + dur + 2.7);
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

  /** 2614: a warm pad. Pairs of detuned saw waves behind a low filter that opens a little, as a breath. `open`: 1 = normal. */
  private warmPad(out: AudioNode, at: number, c: Chord, dur: number, open: number): void {
    const ac = this.ac;
    const end = at + dur + 2.7;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.3;
    lp.frequency.setValueAtTime(520 * open, at);
    lp.frequency.linearRampToValueAtTime(880 * open, at + dur * 0.55);
    lp.frequency.linearRampToValueAtTime(520 * open, end);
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
  private bentPad(out: AudioNode, at: number, c: Chord, dur: number, dir: number, amount: number): void {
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
      const drift = i === 0 ? 0 : dir * (i % 2 ? 1 : -1) * (12 + i * 5) * amount;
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
  private glass(out: AudioNode, m: number, at: number, dur: number, fall: number, vol: number): void {
    const ac = this.ac;
    const f = hz(m);
    const top = at + dur * 0.55;
    const end = at + dur + 3;
    const e = ac.createGain();
    e.gain.setValueAtTime(0.0005, at);
    e.gain.exponentialRampToValueAtTime(0.06 * vol, top);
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
