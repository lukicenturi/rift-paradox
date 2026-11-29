/**
 * The causal model. It derives the consequences of the history (facts).
 * All scene objects read this model. They do not read the facts directly,
 * so one rule here changes every object that depends on it.
 */
import type { Facts } from './WorldState';
import type { Timeline } from './types';
import { RESONANCE, TESSALY } from './glyphs';

export type FutureLook = 'overgrown' | 'frozen' | 'ash' | 'seam';
export type PresentLook = 'dark' | 'flooded' | 'burned' | 'powered';
export type CoolingStatus = 'idle' | 'overpressure' | 'overheat' | 'stable';

export interface Derived {
  /** The radiator loop carries heat only when its valve and the exterior shutter are both open. */
  radiatorLoopWorks: boolean;
  /** The past: the status of the cooling at the current generator load. */
  coolingStatus: CoolingStatus;
  /** Full load and the reservoir loop open: the reservoir ruptures over the years. */
  flooded: boolean;
  /** Full load and no working loop: the generator room burns. */
  burned: boolean;
  /** Full load and only the radiator loop: the station is stable. */
  coolingRerouted: boolean;
  /** The present: the generator still gives power. */
  presentPowered: boolean;
  presentLook: PresentLook;
  futureLook: FutureLook;
  /** The present control room door opens. */
  controlDoorOpenPresent: boolean;
  /** The future control room door opens (Bella left it unlocked). */
  controlDoorOpenFuture: boolean;
  /** Bella completes the Lantern and sends her message. */
  bellaSentMessage: boolean;
  /** Bella survives the disaster (she leaves on the Wren, the last shuttle). */
  bellaSurvived: boolean;
  /** The Seam (the temporal anomaly) stays open and spreads. */
  seamOpen: boolean;
  /** The garden tree lives (the recycler kept it alive). */
  gardenAlive: boolean;
  /** Present: the roots of the big tree hold back the fallen dome and rocks, so the workshop and control room doors are free. A burned tree cannot. */
  treeHoldsDome: boolean;
  /** The Lantern rings point at Tessaly through the Seam. */
  lanternTuned: boolean;
  /** Bella's father's letter reached her in 2614 (the comm array delivered its buffer). */
  letterDelivered: boolean;
  /** Dosh's governor holds the containment with a long-life cell. */
  governorActive: boolean;
  /** Dosh stayed aboard (the Wren's cell went into the governor, and he stays to start it by hand; the Wren flies on its spare cell). */
  doshStayed: boolean;
  /** The Lantern's core went into the Keeper: the stranger stayed to start it (and gave the tracker's cell). */
  youStayed: boolean;
  /** The Lantern's core is out of the Lantern (carried or in the governor). */
  lanternCoreRemoved: boolean;
}

export function derive(f: Readonly<Facts>): Derived {
  const fullLoad = f.generatorRepaired;
  const radiatorLoopWorks = f.valveRadiatorOpen && f.shutterOpen;

  let coolingStatus: CoolingStatus = 'idle';
  if (fullLoad) {
    if (f.valveReservoirOpen) coolingStatus = 'overpressure';
    else if (!radiatorLoopWorks) coolingStatus = 'overheat';
    else coolingStatus = 'stable';
  }

  const flooded = coolingStatus === 'overpressure';
  const burned = coolingStatus === 'overheat';
  const coolingRerouted = coolingStatus === 'stable';
  const presentPowered = fullLoad && !burned;

  const presentLook: PresentLook = burned ? 'burned' : flooded ? 'flooded' : presentPowered ? 'powered' : 'dark';

  const lanternTuned = f.ring2 === RESONANCE && f.ring3 === TESSALY;
  const governorActive = f.governorCell !== 'none';
  const lanternCoreRemoved = f.governorCell === 'lantern' || f.carriedCell === 'lantern';
  // Bella sends her message when the Lantern has stable full power, is tuned, and still has its core.
  // If she knows the whole danger, she waits until the Keeper can hold it.
  const bellaSentMessage = coolingRerouted && lanternTuned && !lanternCoreRemoved && (!f.bellaHolds || governorActive);
  // The transmission feeds the Seam. Only a person or the governor can hold it after that.
  const seamOpen = bellaSentMessage && !governorActive;
  // Bella survives if she leaves (message sent), or if the Keeper holds and somebody else holds its lever.
  const bellaSurvived = (bellaSentMessage || governorActive) && f.chair !== 'bella';
  const futureLook: FutureLook = seamOpen ? 'seam' : flooded ? 'frozen' : burned ? 'ash' : 'overgrown';

  return {
    radiatorLoopWorks,
    coolingStatus,
    flooded,
    burned,
    coolingRerouted,
    presentPowered,
    presentLook,
    futureLook,
    controlDoorOpenPresent: presentPowered && !flooded,
    controlDoorOpenFuture: seamOpen,
    bellaSentMessage,
    bellaSurvived,
    seamOpen,
    gardenAlive: f.recyclerFixed,
    treeHoldsDome: f.recyclerFixed && !burned,
    lanternTuned,
    letterDelivered: f.commsRepaired,
    governorActive,
    doshStayed: f.chair === 'dosh',
    youStayed: f.chair === 'you',
    lanternCoreRemoved,
  };
}

/** The context that each timeline object uses to select its look. */
export interface WorldContext {
  timeline: Timeline;
  facts: Readonly<Facts>;
  d: Derived;
}

export class CausalModel {
  private cacheVersion = -1;
  private cache!: Derived;

  constructor(private readonly source: { snapshot(): Readonly<Facts>; getVersion(): number }) {}

  get(): Derived {
    const v = this.source.getVersion();
    if (v !== this.cacheVersion) {
      this.cache = derive(this.source.snapshot());
      this.cacheVersion = v;
    }
    return this.cache;
  }

  context(timeline: Timeline): WorldContext {
    return { timeline, facts: this.source.snapshot(), d: this.get() };
  }
}

/**
 * A causal link is a cause and effect that the player can see.
 * When the player sees the effect, the link goes into the journal.
 */
export interface CausalLink {
  id: string;
  cause: string;
  effect: string;
  /** The timeline in which the player sees the effect. */
  observeIn: Timeline;
  /** The effect exists now. */
  holds: (c: WorldContext) => boolean;
  /** Optional: the area where the player must be to see the effect. */
  area?: { x: number; z: number; r: number };
}

/** The time of a cause or an effect, read from its "(Past)" mark, and the text without the mark. */
export function splitTime(text: string): { time: Timeline; text: string } {
  const m = text.match(/\s*\((Past|Present|Future)\)\.?$/);
  const time = (m ? m[1].toLowerCase() : 'past') as Timeline;
  const clean = m ? text.slice(0, m.index) + '.' : text;
  return { time, text: clean };
}

export const CAUSAL_LINKS: CausalLink[] = [
  {
    id: 'garden',
    cause: 'You helped Bella restart the recycler (Past).',
    effect: "Bella's tree survived for 300 years (Present).",
    observeIn: 'present',
    holds: (c) => c.d.gardenAlive,
    area: { x: -0.8, z: 7, r: 6 },
  },
  {
    id: 'tree-dome',
    cause: "You fixed Bella's air machine, and her tree lived (Past).",
    effect: 'The tree grew in the middle of the hall. Its roots hold back the fallen rocks, so you can crouch through to the workshop and the control room (Present).',
    observeIn: 'present',
    holds: (c) => c.d.treeHoldsDome && c.facts.seenFallenDome,
    area: { x: -0.5, z: 0.5, r: 7 },
  },
  {
    id: 'generator',
    cause: 'You turned the coupler of the generator (Past).',
    effect: 'The generator still runs after 300 years (Present).',
    observeIn: 'present',
    holds: (c) => c.d.presentPowered,
    area: { x: -16, z: 8, r: 8 },
  },
  {
    id: 'flood',
    cause: 'Full power sent all heat to the ice tank (Past).',
    effect: "On day 2, the ice tank broke on Bella's shift. Water filled the station. She was never found (Present).",
    observeIn: 'present',
    holds: (c) => c.d.flooded,
  },
  {
    id: 'fire',
    cause: 'Full power ran with no working cooling (Past).',
    effect: "On day 2, the generator room burned on Bella's shift. She was never found (Present).",
    observeIn: 'present',
    holds: (c) => c.d.burned,
  },
  {
    id: 'ice',
    cause: 'The flood water stayed in the station (Present).',
    effect: 'The water froze. The station is a block of ice (Future).',
    observeIn: 'future',
    holds: (c) => c.d.futureLook === 'frozen',
  },
  {
    id: 'shutter',
    cause: 'You opened the radiator shutters (Past).',
    effect: 'The radiator is open and has no ice (Present).',
    observeIn: 'present',
    holds: (c) => c.facts.shutterOpen,
    area: { x: 25, z: 8, r: 7 },
  },
  {
    id: 'dry',
    cause: 'You sent the heat out through the radiator (Past).',
    effect: 'The station is dry and the control room has power (Present).',
    observeIn: 'present',
    holds: (c) => c.d.coolingRerouted,
  },
  {
    id: 'seam',
    cause: 'Bella sent her message through the Rift (Past).',
    effect: 'The Rift opened and grew through the station (Future).',
    observeIn: 'future',
    holds: (c) => c.d.seamOpen,
  },
  {
    id: 'note',
    cause: 'Bella survived and left before the disaster (Past).',
    effect: 'She left the control room unlocked for you (Future).',
    observeIn: 'future',
    holds: (c) => c.d.controlDoorOpenFuture,
    area: { x: 4, z: -9, r: 5 },
  },
  {
    id: 'wrench',
    cause: 'You gave Dosh his wrench back (Past).',
    effect: 'It is no longer on the hangar floor. He took it with him (Present).',
    observeIn: 'present',
    holds: (c) => c.facts.wrenchReturned && !c.d.doshStayed,
    area: { x: 21, z: -16, r: 7 },
  },
  {
    id: 'letter',
    cause: 'You repaired the comm array (Past).',
    effect: "Her father's letter was delivered in 2614, not lost (Present).",
    observeIn: 'present',
    holds: (c) => c.d.letterDelivered,
    area: { x: 25, z: -11, r: 5 },
  },
  {
    id: 'tower',
    cause: 'You installed the relay core (Past).',
    effect: 'The comms tower still points at the sky (Present).',
    observeIn: 'present',
    holds: (c) => c.d.letterDelivered,
    area: { x: 30, z: -14, r: 8 },
  },
  {
    id: 'sealed',
    cause: "Dosh's Keeper held the shield (Past).",
    effect: 'The Rift is sealed, and Bella still left (Future).',
    observeIn: 'future',
    holds: (c) => c.facts.chair !== 'none' && c.d.governorActive,
  },
  {
    id: 'dosh',
    cause: "Dosh held the Keeper's lever (Past).",
    effect: 'Dosh stayed on the station. His bench is still ready for work (Present).',
    observeIn: 'present',
    holds: (c) => c.d.doshStayed,
    area: { x: 14, z: -10, r: 5 },
  },
  {
    id: 'chair',
    cause: 'Bella survived the last night (Past).',
    effect: 'The chair at the shield console is empty (Present).',
    observeIn: 'present',
    holds: (c) => c.facts.chair !== 'none' && c.facts.seenBellaRemains && c.d.bellaSurvived && !c.d.doshStayed && !c.d.youStayed,
    area: { x: 3.2, z: -13.3, r: 5.5 },
  },
  {
    id: 'dosh-chair',
    cause: "Dosh held the Keeper's lever (Past).",
    effect: 'Dosh sits in the chair at the shield console (Present).',
    observeIn: 'present',
    holds: (c) => c.d.doshStayed,
    area: { x: 3.2, z: -13.3, r: 5.5 },
  },
  {
    id: 'you-chair',
    cause: "You held the Keeper's lever (Past).",
    effect: 'You sit in the chair at the shield console. Your tracker is dark on the desk (Present).',
    observeIn: 'present',
    holds: (c) => c.d.youStayed && c.facts.seenOwnRemains,
    area: { x: 3.2, z: -13.3, r: 5.5 },
  },
  {
    id: 'memorial',
    cause: 'In the first history, Bella stayed on the station (Past).',
    effect: 'Somebody put a stone for her outside (Future).',
    observeIn: 'future',
    holds: (c) => !c.d.bellaSurvived,
    area: { x: 8, z: 30, r: 5 },
  },
];
