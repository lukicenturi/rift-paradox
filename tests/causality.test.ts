import { describe, it, expect } from 'vitest';
import { derive, CausalModel } from '../src/state/Causality';
import { DEFAULT_FACTS, WorldState, type Facts } from '../src/state/WorldState';
import { bellaState } from '../src/state/CharacterState';
import { currentObjective } from '../src/mission/Mission';
import { RESONANCE, TESSALY } from '../src/state/glyphs';
import { TimelineManager } from '../src/core/TimelineManager';
import { CollisionWorld } from '../src/world/Colliders';

const f = (p: Partial<Facts>): Facts => ({ ...DEFAULT_FACTS, ...p });

describe('causal model', () => {
  it('the original history: dark present, overgrown future, Bella does not survive', () => {
    const d = derive(f({}));
    expect(d.presentLook).toBe('dark');
    expect(d.futureLook).toBe('overgrown');
    expect(d.bellaSurvived).toBe(false);
    expect(d.controlDoorOpenPresent).toBe(false);
  });

  it('a repaired generator with the reservoir loop floods the station', () => {
    const d = derive(f({ generatorRepaired: true }));
    expect(d.flooded).toBe(true);
    expect(d.presentLook).toBe('flooded');
    expect(d.futureLook).toBe('frozen');
    expect(d.controlDoorOpenPresent).toBe(false);
  });

  it('full load with no working heat path burns the generator room', () => {
    const d = derive(f({ generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: false }));
    expect(d.burned).toBe(true);
    expect(d.presentPowered).toBe(false);
    expect(d.futureLook).toBe('ash');
  });

  it('stable power alone does not send the message: the Lantern must be tuned', () => {
    const d = derive(f({ generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: true }));
    expect(d.coolingRerouted).toBe(true);
    expect(d.bellaSentMessage).toBe(false);
    expect(d.seamOpen).toBe(false);
    expect(d.futureLook).toBe('overgrown');
  });

  it('the radiator loop and a tuned Lantern: Bella sends her message and the Seam opens', () => {
    const d = derive(f({ generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: true, ring2: RESONANCE, ring3: TESSALY }));
    expect(d.coolingRerouted).toBe(true);
    expect(d.controlDoorOpenPresent).toBe(true);
    expect(d.bellaSentMessage).toBe(true);
    expect(d.bellaSurvived).toBe(true);
    expect(d.seamOpen).toBe(true);
    expect(d.futureLook).toBe('seam');
  });

  it('valves have no effect at 40% load', () => {
    const d = derive(f({ valveReservoirOpen: false }));
    expect(d.coolingStatus).toBe('idle');
    expect(d.flooded || d.burned).toBe(false);
  });

  it('the causal model cache follows the world state version', () => {
    const w = new WorldState();
    const m = new CausalModel(w);
    expect(m.get().flooded).toBe(false);
    w.set('generatorRepaired', true, 'past');
    expect(m.get().flooded).toBe(true);
    w.reset();
    expect(m.get().flooded).toBe(false);
  });
});

describe('the governor (act 4)', () => {
  const base = { generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: true, ring2: RESONANCE, ring3: TESSALY } as const;
  it("with the Wren's cell and Dosh at the lever: the message goes, the Seam is sealed, Dosh stays", () => {
    const d = derive(f({ ...base, governorCell: 'wren', chair: 'dosh' }));
    expect(d.bellaSentMessage).toBe(true);
    expect(d.seamOpen).toBe(false);
    expect(d.bellaSurvived).toBe(true);
    expect(d.doshStayed).toBe(true);
    expect(d.futureLook).toBe('overgrown');
  });
  it("with the Lantern's core: no message, the Seam is sealed, everyone lives", () => {
    const d = derive(f({ ...base, governorCell: 'lantern' }));
    expect(d.bellaSentMessage).toBe(false);
    expect(d.seamOpen).toBe(false);
    expect(d.bellaSurvived).toBe(true);
    expect(d.doshStayed).toBe(false);
  });
  it('a Bella who knows the whole danger waits for the Keeper', () => {
    expect(derive(f({ ...base, bellaHolds: true })).bellaSentMessage).toBe(false);
    expect(derive(f({ ...base, bellaHolds: true, governorCell: 'wren' })).bellaSentMessage).toBe(true);
  });
  it('a carried Lantern core already stops the message', () => {
    const d = derive(f({ ...base, carriedCell: 'lantern' }));
    expect(d.bellaSentMessage).toBe(false);
    expect(d.bellaSurvived).toBe(false);
  });
});

describe('character state', () => {
  it('Bella is alive only in the past, and a hologram in the future only if she survived', () => {
    const facts = f({ generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: true, metBella: true, recyclerFixed: true, ring2: RESONANCE, ring3: TESSALY });
    const d = derive(facts);
    expect(bellaState({ timeline: 'past', facts, d }).form).toBe('alive');
    expect(bellaState({ timeline: 'past', facts, d }).spot).toBe('lantern');
    expect(bellaState({ timeline: 'present', facts, d }).form).toBe('absent');
    expect(bellaState({ timeline: 'future', facts, d }).form).toBe('hologram');
    const orig = f({});
    expect(bellaState({ timeline: 'future', facts: orig, d: derive(orig) }).form).toBe('absent');
  });
});

describe('mission objectives', () => {
  it('follow what Bella asks: the generator first, then the tree when the workshop is needed', () => {
    const base = { hatchOpen: true, hasChronometer: true, chronoPowered: true, pastUnlocked: true, enteredStation: true, metBella: true, hasTorqueKey: true } as const;
    const met = f({ ...base, seenFallenDome: true });
    expect(currentObjective(met, derive(met)).text).toMatch(/generator/i);
    const act3 = { ...base, readGeneratorLog: true, generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: true, lantern1: true, commsRepaired: true, letterTalk: true, knowTessaly: true, seenFallenDome: true } as const;
    const blocked = f(act3);
    expect(currentObjective(blocked, derive(blocked)).text).toMatch(/Talk to Bella/);
    const asked = f({ ...act3, fanAsked: true });
    expect(currentObjective(asked, derive(asked)).text).toMatch(/air machine/);
    const grown = f({ ...act3, fanAsked: true, recyclerFixed: true });
    expect(derive(grown).treeHoldsDome).toBe(true);
    expect(currentObjective(grown, derive(grown)).text).toMatch(/Crouch \(C\).*workshop/);
  });

  it('follow the world state', () => {
    expect(currentObjective(f({}), derive(f({}))).act).toBe(0);
    expect(currentObjective(f({}), derive(f({}))).text).toMatch(/hatch/);
    const pro = { hatchOpen: true, hasChronometer: true, chronoPowered: true, pastUnlocked: true } as const;
    expect(currentObjective(f(pro), derive(f(pro))).act).toBe(1);
    const flooded = f({ ...pro, enteredStation: true, metBella: true, recyclerFixed: true, hasTorqueKey: true, readGeneratorLog: true, generatorRepaired: true, seenFlood: true });
    expect(currentObjective(flooded, derive(flooded)).text).toMatch(/present/);
    const end = f({
      ...pro,
      enteredStation: true,
      metBella: true,
      recyclerFixed: true,
      hasTorqueKey: true,
      readGeneratorLog: true,
      generatorRepaired: true,
      valveReservoirOpen: false,
      valveRadiatorOpen: true,
      shutterOpen: true,
      lantern1: true,
      lantern2: true,
      heardRecording: true,
      readAnalysis: true,
      sawOldLander: true,
      replyRecorded: true,
      replyHeard: true,
      bellaKnows: true,
      commsRepaired: true,
      letterTalk: true,
      ring2: RESONANCE,
      ring3: TESSALY,
    });
    expect(currentObjective(end, derive(end)).act).toBe(4);
    expect(currentObjective(end, derive(end)).text).toMatch(/Keeper/);
  });
});

describe('timeline manager', () => {
  it('runs a transition and can reverse it', () => {
    const tm = new TimelineManager();
    expect(tm.request('past')).toBe(true);
    tm.update(0.5);
    expect(tm.active).toBe(true);
    expect(tm.request('present')).toBe(true); // reverse
    tm.update(2);
    expect(tm.active).toBe(false);
    expect(tm.current).toBe('present');
    tm.request('future');
    tm.update(2);
    expect(tm.current).toBe('future');
  });

  it('the wave reaches near objects first', () => {
    const tm = new TimelineManager();
    tm.request('past');
    tm.update(0.3);
    expect(tm.timelineAt(1)).toBe('past');
    expect(tm.timelineAt(50)).toBe('present');
  });
});

describe('collisions', () => {
  it('colliders can depend on the timeline', () => {
    const col = new CollisionWorld();
    col.box(0, 0, 2, 2, (c) => c.timeline === 'present');
    const facts = f({});
    const d = derive(facts);
    expect(col.overlaps(0, 0, 0.3, { timeline: 'present', facts, d })).toBe(true);
    expect(col.overlaps(0, 0, 0.3, { timeline: 'past', facts, d })).toBe(false);
    const r = col.resolve(1.1, 0, 0.3, { timeline: 'present', facts, d });
    expect(r.x).toBeGreaterThanOrEqual(1.3 - 1e-6);
  });
});

describe('field log', () => {
  it('unlocks facts and questions, and marks questions as answered', async () => {
    const { visibleNow, logView } = await import('../src/mission/Knowledge');
    const a = f({ seenGenerator: true, readGeneratorLog: true });
    const known = new Set(visibleNow(a, derive(a)));
    const gen = logView(known, new Set(), a, derive(a)).find((v) => v.card.id === 'generator')!;
    expect(gen.open.some((q) => /tool/.test(q))).toBe(true);
    const b = f({ seenGenerator: true, readGeneratorLog: true, hasTorqueKey: true });
    const gen2 = logView(known, new Set(), b, derive(b)).find((v) => v.card.id === 'generator')!;
    expect(gen2.solved.some((q) => /tool/.test(q))).toBe(true);
    expect(gen2.fresh).toBe(true);
  });
});

describe('the chair at the shield console', () => {
  it('holds Bella, Dosh, you or nobody, by history', async () => {
    const { remainsOf } = await import('../src/world/Remains');
    const base = { generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: true } as const;
    const at = (p: Partial<Facts>) => {
      const facts = f(p);
      return remainsOf({ timeline: 'present', facts, d: derive(facts) });
    };
    expect(at({})).toBe('bella');
    expect(at({ ...base, ring2: RESONANCE, ring3: TESSALY })).toBe('none');
    expect(at({ ...base, ring2: RESONANCE, ring3: TESSALY, governorCell: 'wren' })).toBe('none');
    expect(at({ ...base, ring2: RESONANCE, ring3: TESSALY, governorCell: 'wren', chair: 'dosh' })).toBe('dosh');
    expect(at({ ...base, ring2: RESONANCE, ring3: TESSALY, governorCell: 'lantern', chair: 'you' })).toBe('you');
    expect(at({ ...base, ring2: RESONANCE, ring3: TESSALY, governorCell: 'lantern', chair: 'bella' })).toBe('bella');
    const past = f({});
    expect(remainsOf({ timeline: 'past', facts: past, d: derive(past) })).toBe('none');
  });
});

describe('the garden and the fallen dome', () => {
  it('the tree holds the dome (and frees the workshop door) only if the garden lived and nothing burned', () => {
    expect(derive(f({})).treeHoldsDome).toBe(false);
    expect(derive(f({ recyclerFixed: true })).treeHoldsDome).toBe(true);
    const burned = { recyclerFixed: true, generatorRepaired: true, valveReservoirOpen: false, valveRadiatorOpen: true, shutterOpen: false };
    expect(derive(f(burned)).burned).toBe(true);
    expect(derive(f(burned)).treeHoldsDome).toBe(false);
  });
});
