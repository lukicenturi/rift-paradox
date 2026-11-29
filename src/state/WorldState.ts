/**
 * The world state is the record of the history of the world.
 * Each fact is an event or a piece of knowledge. Facts do not know about
 * the scene. The causal model (Causality.ts) reads facts and gives the
 * state of each object in each timeline.
 */
import type { Timeline } from './types';

export interface Facts {
  // Knowledge of the player (this does not change history).
  enteredStation: boolean;
  seenCollapse: boolean;
  heardSignal: boolean;
  seenControlDoor: boolean;
  seenGenerator: boolean;
  readGeneratorLog: boolean;
  seenFlood: boolean;
  seenFire: boolean;
  readCoolingLog: boolean;
  heardRecording: boolean;
  readAnalysis: boolean;
  visitedFuture: boolean;

  // History events (the player changes these in the past).
  recyclerFixed: boolean;
  generatorRepaired: boolean;
  valveRadiatorOpen: boolean; // Loop A: exterior radiator.
  valveReservoirOpen: boolean; // Loop B: ice reservoir.
  shutterOpen: boolean;

  // The relationship with Bella.
  metBella: boolean;
  hasTorqueKey: boolean;
  askedWork: boolean;
  talkedGenerator: boolean;
  talkedCooling: boolean;
  lantern1: boolean;
  lantern2: boolean;
  bellaKnows: boolean;
  toldTruth: boolean;

  // Act 2: the crew and the comm array.
  metDosh: boolean;
  metRourke: boolean;
  rourkeApproved: boolean;
  hasWrench: boolean;
  wrenchReturned: boolean;
  hasRelayCore: boolean;
  commsRepaired: boolean;
  readLetterBuffer: boolean;
  letterTalk: boolean;

  // Act 3: the Lantern rings (glyph index 0..5).
  ring2: number;
  ring3: number;
  knowTessaly: boolean;
  knowResonance: boolean;

  // Act 4: the governor.
  knowGovernor: boolean;
  hasGovernor: boolean;
  governorCalibrated: boolean;
  carriedCell: 'none' | 'lantern' | 'wren';
  governorCell: 'none' | 'lantern' | 'wren';
  seenGovernorFuture: boolean;
  // Prologue: the crash and the chronometer.
  hatchOpen: boolean;
  hasChronometer: boolean;
  /** The chronometer runs on the cell from the lander's emergency beacon. Nobody can find you now. */
  chronoPowered: boolean;
  pastUnlocked: boolean;
  futureUnlocked: boolean;
  // The chair at the shield console (present).
  seenBellaRemains: boolean;
  seenDoshRemains: boolean;
  seenOwnRemains: boolean;
  readRecyclerNote: boolean;
  // ---------- Story v2 ----------
  /** The player read the last log of Assignment 6 (the lander before yours). */
  readWreck6: boolean;
  /** M2: the player told Bella that the coupler is upside down. */
  toldFault: boolean;
  /** M2: the player said nothing. The torque key comes from Dosh, and Bella trusts the player less. */
  keptQuiet: boolean;
  /** After the remains: the player heard Bella laugh in 2614. */
  heardLaugh: boolean;
  /** The player switched off the beacon in 2914, and the signal went on. */
  beaconSilenced: boolean;
  /** The player cleaned the beacon recording: Bella's 3 sentences to Elias. */
  heardBellaVoice: boolean;
  /** M3: the player set the Rift's symbol on the Lantern, or told Bella that it is lost. */
  gaveSymbol: boolean;
  keptSymbol: boolean;
  /** Bella knows the danger and waits for the Keeper before she sends. */
  bellaHolds: boolean;
  /** The orphan signal: Elias's reply, recorded in 3207 by the tracker. */
  replyRecorded: boolean;
  /** Bella chose to hear the reply, or chose not to. */
  replyHeard: boolean;
  replyRefused: boolean;
  /** The 3207 Anchor records: the truth about home, and the Keeper. */
  readHomeRecord: boolean;
  /** The chair: Dosh and Bella said what they want. Who sits there in the end. */
  chairTalkDosh: boolean;
  chairTalkBella: boolean;
  chairTalkRourke: boolean;
  chair: 'none' | 'dosh' | 'bella' | 'you';
  /** The player saw their own lander in 3207: rusted, and nobody came. */
  sawOldLander: boolean;
  /** Bella's first talk about her Lantern core happened. */
  coreTalked: boolean;
  /** The player asked Rourke for the comm array (she said: safe full power first). */
  askedArray: boolean;
  /** The player put the beacon cell back once (and nobody answered). */
  cellReturned: boolean;
  /** The player read the assignment paper in the lander. */
  readBrief: boolean;
  /** Bella asked for help with the air machine (only after the player saw the blocked workshop door in 2914). */
  fanAsked: boolean;
  /** Rourke told the player about the station beacon (it holds 7 seconds of sound). */
  knowBeacon: boolean;
  /** The player listened to the beacon in 2914. */
  heardBeacon: boolean;
  /** The player made the link: the generator burned out in 2614, and that is why the control room is dark. */
  thoughtGenerator: boolean;
  /** The player read the Rift safety poster in the control room. */
  readRiftPoster: boolean;
  sawEmptyChair: boolean;
  remainsTalk: boolean;
  // How the tracker works: the pieces the player found.
  readSeamBrief: boolean;
  rideTalk: boolean;
  // The garden: the fallen dome in front of the workshop door (present).
  seenFallenDome: boolean;
  sawTreeHold: boolean;
  // The generator procedure: what the player learned.
  knowCouplerRule: boolean;
  knowBackup: boolean;
  /** The player looked into the pit and saw the Seam. */
  sawSeam: boolean;
  /** The tracker picked up the Anchor's signal (the second signal) in 2914. */
  heardSecondSignal: boolean;

  // The end of the mission.
  ending: 'none' | 'restore' | 'preserve';
}

export const DEFAULT_FACTS: Readonly<Facts> = Object.freeze({
  enteredStation: false,
  seenCollapse: false,
  heardSignal: false,
  seenControlDoor: false,
  seenGenerator: false,
  readGeneratorLog: false,
  seenFlood: false,
  seenFire: false,
  readCoolingLog: false,
  heardRecording: false,
  readAnalysis: false,
  visitedFuture: false,

  recyclerFixed: false,
  generatorRepaired: false,
  valveRadiatorOpen: false,
  valveReservoirOpen: true,
  shutterOpen: false,

  metBella: false,
  hasTorqueKey: false,
  askedWork: false,
  talkedGenerator: false,
  talkedCooling: false,
  lantern1: false,
  lantern2: false,
  bellaKnows: false,
  toldTruth: false,

  metDosh: false,
  metRourke: false,
  rourkeApproved: false,
  hasWrench: false,
  wrenchReturned: false,
  hasRelayCore: false,
  commsRepaired: false,
  readLetterBuffer: false,
  letterTalk: false,

  ring2: 1,
  ring3: 3,
  knowTessaly: false,
  knowResonance: false,

  knowGovernor: false,
  hasGovernor: false,
  governorCalibrated: false,
  carriedCell: 'none',
  governorCell: 'none',
  seenGovernorFuture: false,
  hatchOpen: false,
  hasChronometer: false,
  chronoPowered: false,
  pastUnlocked: false,
  futureUnlocked: false,
  seenBellaRemains: false,
  seenDoshRemains: false,
  seenOwnRemains: false,
  readRecyclerNote: false,
  readWreck6: false,
  toldFault: false,
  keptQuiet: false,
  heardLaugh: false,
  beaconSilenced: false,
  heardBellaVoice: false,
  gaveSymbol: false,
  keptSymbol: false,
  bellaHolds: false,
  replyRecorded: false,
  replyHeard: false,
  replyRefused: false,
  readHomeRecord: false,
  chairTalkDosh: false,
  chairTalkBella: false,
  chairTalkRourke: false,
  chair: 'none',
  sawOldLander: false,
  coreTalked: false,
  askedArray: false,
  cellReturned: false,
  readBrief: false,
  fanAsked: false,
  knowBeacon: false,
  heardBeacon: false,
  thoughtGenerator: false,
  readRiftPoster: false,
  sawEmptyChair: false,
  remainsTalk: false,
  readSeamBrief: false,
  rideTalk: false,
  seenFallenDome: false,
  sawTreeHold: false,
  knowCouplerRule: false,
  knowBackup: false,
  sawSeam: false,
  heardSecondSignal: false,

  ending: 'none',
});

export type FactKey = keyof Facts;

export interface HistoryEntry<K extends FactKey = FactKey> {
  fact: K;
  value: Facts[K];
  previous: Facts[K];
  timeline: Timeline;
  at: number;
}

export type FactListener = (entry: HistoryEntry) => void;

export class WorldState {
  private facts: Facts = { ...DEFAULT_FACTS };
  private listeners = new Set<FactListener>();
  private version = 0;
  readonly history: HistoryEntry[] = [];

  get<K extends FactKey>(key: K): Facts[K] {
    return this.facts[key];
  }

  /** A read-only view of all facts. */
  snapshot(): Readonly<Facts> {
    return this.facts;
  }

  /** The version increases each time a fact changes. Use it to cache derived data. */
  getVersion(): number {
    return this.version;
  }

  set<K extends FactKey>(key: K, value: Facts[K], timeline: Timeline = 'present'): boolean {
    const previous = this.facts[key];
    if (previous === value) return false;
    this.facts = { ...this.facts, [key]: value };
    this.version++;
    const entry: HistoryEntry = { fact: key, value, previous, timeline, at: performance.now() };
    this.history.push(entry);
    for (const l of this.listeners) l(entry);
    return true;
  }

  on(listener: FactListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  reset(): void {
    this.facts = { ...DEFAULT_FACTS };
    this.history.length = 0;
    this.version++;
  }

  /** Load saved facts (unknown keys are ignored, missing keys take the default). */
  load(saved: Partial<Facts>, changedHistory: boolean): void {
    const next: Facts = { ...DEFAULT_FACTS };
    for (const k of Object.keys(DEFAULT_FACTS) as FactKey[]) {
      if (k in saved && typeof saved[k] === typeof DEFAULT_FACTS[k]) (next as unknown as Record<string, unknown>)[k] = saved[k];
    }
    this.facts = next;
    this.history.length = 0;
    if (changedHistory) this.history.push({ fact: 'ending', value: 'none', previous: 'none', timeline: 'past', at: 0 });
    this.version++;
  }
}
