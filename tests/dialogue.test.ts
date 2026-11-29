import { describe, it, expect } from 'vitest';
import { derive } from '../src/state/Causality';
import { DEFAULT_FACTS, type Facts } from '../src/state/WorldState';
import { DialogueRunner, type Line, type Step } from '../src/dialogue/Dialogue';
import { BELLA_CONVERSATIONS, pickConversation } from '../src/dialogue/bellaLines';
import { DOSH_CONVERSATIONS, ROURKE_CONVERSATIONS, pickFrom } from '../src/dialogue/crewLines';

const f = (p: Partial<Facts>): Facts => ({ ...DEFAULT_FACTS, ...p });

/** Run a conversation and collect what the player sees: lines, and the options of the first choice. */
function play(steps: Step[], facts: Facts, pick = 0): { lines: string[]; options: string[][] } {
  const lines: string[] = [];
  const options: string[][] = [];
  const r = new DialogueRunner({
    showLine: (l: Line) => lines.push(l.text),
    showChoices: (o) => options.push(o),
    hide: () => {},
  });
  let state = facts;
  r.state = () => ({ f: state, d: derive(state) });
  r.onSet = (p) => (state = { ...state, ...p });
  r.start(steps);
  for (let i = 0; i < 200 && r.active; i++) {
    if (r.choices) r.choose(pick);
    else {
      r.lineTime = 999;
      r.advance();
    }
  }
  return { lines, options };
}

const all = (list: { steps: Step[] }[]): string => JSON.stringify(list.map((c) => c.steps));

describe('dialogue continuity', () => {
  it('Rourke at the very start: no option about things the player does not know', () => {
    const facts = f({ pastUnlocked: true });
    const conv = pickFrom(ROURKE_CONVERSATIONS, facts, derive(facts), new Set());
    expect(conv.id).toBe('rourke-meet');
    const { options } = play(conv.steps, facts);
    const shown = options.flat().join(' | ');
    expect(shown).not.toMatch(/comm array|shield|Keeper|Seam|Wormhole|Rift/i);
  });

  it('Rourke: the comm array option shows once Bella asked for it', () => {
    const facts = f({ pastUnlocked: true, lantern1: true });
    const { options } = play(pickFrom(ROURKE_CONVERSATIONS, facts, derive(facts), new Set()).steps, facts);
    expect(options[0]).toContain('I need the code for the comm array cabinet.');
  });

  it('Rourke: the first talk after the cooling fix still introduces her', () => {
    const facts = f({ generatorRepaired: true, valveRadiatorOpen: true, shutterOpen: true, valveReservoirOpen: false });
    const conv = pickFrom(ROURKE_CONVERSATIONS, facts, derive(facts), new Set());
    expect(conv.id).toBe('rourke-approve-meet');
    expect(play(conv.steps, facts).lines[0]).toMatch(/Commander Ilse Rourke/);
  });

  it('Dosh at the start: no comm array option', () => {
    const facts = f({ pastUnlocked: true });
    const { options } = play(pickFrom(DOSH_CONVERSATIONS, facts, derive(facts), new Set()).steps, facts);
    expect(options.flat().join(' | ')).not.toMatch(/comm array/i);
  });

  it('Dosh: the wrench before the first meeting still introduces him', () => {
    const facts = f({ hasWrench: true });
    const conv = pickFrom(DOSH_CONVERSATIONS, facts, derive(facts), new Set());
    expect(conv.id).toBe('dosh-wrench');
    expect(play(conv.steps, facts).lines.join(' ')).toMatch(/Dosh Okafor/);
  });

  it('after Bella tells the player about the Keeper, Dosh talks about it', () => {
    const facts = f({ heardRecording: true, readAnalysis: true, metDosh: true });
    const conv = pickConversation(facts, derive(facts), new Set());
    expect(conv.id).toBe('confront');
    let after = facts;
    const r = new DialogueRunner({ showLine: () => {}, showChoices: () => {}, hide: () => {} });
    r.onSet = (p) => (after = { ...after, ...p });
    r.start(conv.steps);
    for (let i = 0; i < 100 && r.active; i++) r.choices ? r.choose(0) : ((r.lineTime = 999), r.advance());
    expect(pickFrom(DOSH_CONVERSATIONS, after, derive(after), new Set()).id).toBe('dosh-governor');
  });

  it('nobody in 2614 knows the Anchor or the year 2914', () => {
    const text = all(BELLA_CONVERSATIONS) + all(DOSH_CONVERSATIONS) + all(ROURKE_CONVERSATIONS);
    // Only the player's own thoughts (in brackets) may name 2914.
    const npc = text.replace(/\(Tonight[^)]*\)/g, '');
    expect(npc).not.toMatch(/Anchor/);
    expect(npc).not.toMatch(/2914|3207/);
  });
});

describe('the air machine comes after the blocked door', () => {
  it('Bella does not ask for the fan at the first meeting, and does not trust a stranger with her key', () => {
    const facts = f({ pastUnlocked: true, enteredStation: true });
    const conv = pickConversation(facts, derive(facts), new Set());
    expect(conv.id).toBe('meet');
    const { lines } = play(conv.steps, facts);
    expect(lines.join(' ')).not.toMatch(/red handle/);
    expect(lines.join(' ')).not.toMatch(/torque key/);
  });

  it('the key comes from Bella if the player tells her the fault, or from Dosh if the player says nothing', () => {
    const facts = f({ pastUnlocked: true, enteredStation: true, metBella: true, readGeneratorLog: true });
    const conv = pickConversation(facts, derive(facts), new Set(['meet']));
    expect(conv.id).toBe('fault');
    expect(play(conv.steps, facts, 0).lines.join(' ')).toMatch(/torque key/);
    expect(play(conv.steps, facts, 1).lines.join(' ')).not.toMatch(/torque key/);
    const quiet = f({ ...facts, keptQuiet: true });
    expect(pickFrom(DOSH_CONVERSATIONS, quiet, derive(quiet), new Set()).id).toBe('dosh-key');
  });

  it('she asks only after the player saw the blocked workshop door in 2914', () => {
    const before = f({ metBella: true, hasTorqueKey: true, askedWork: true });
    expect(pickConversation(before, derive(before), new Set(['meet'])).id).not.toBe('fan-ask');
    const after = f({ metBella: true, hasTorqueKey: true, askedWork: true, seenFallenDome: true });
    expect(pickConversation(after, derive(after), new Set(['meet'])).id).toBe('fan-ask');
  });
});

describe('rewinding a conversation', () => {
  it('Q goes back through the lines, E comes forward again, and nothing runs twice', () => {
    const shown: string[] = [];
    let choicesShown = 0;
    let sets = 0;
    const r = new DialogueRunner({
      showLine: (l, v) => shown.push((v?.review ? 'earlier:' : '') + l.text),
      showChoices: () => choicesShown++,
      hide: () => {},
    });
    r.onSet = () => sets++;
    r.start([
      { who: 'bella', text: 'A' },
      { set: { metBella: true } },
      { who: 'bella', text: 'B' },
      { choice: [{ text: 'Yes', then: [{ who: 'bella', text: 'C' }] }] },
    ]);
    r.lineTime = 999;
    r.advance(); // B
    r.lineTime = 999;
    r.advance(); // the choice
    expect(choicesShown).toBe(1);
    r.back(); // B again
    r.back(); // A again
    expect(shown.slice(-2)).toEqual(['earlier:B', 'earlier:A']);
    r.choose(0); // Ignored while rewinding.
    r.advance(); // B
    r.advance(); // Back to the choice.
    expect(choicesShown).toBe(2);
    expect(sets).toBe(1);
    r.choose(0);
    expect(shown.at(-1)).toBe('Yes'); // Your spoken answer is a line of its own.
    r.lineTime = 999;
    r.advance();
    expect(shown.at(-1)).toBe('C');
    expect(r.seen.map((l) => l.text)).toEqual(['A', 'B', 'Yes', 'C']);
  });
});

describe('the station beacon', () => {
  it('Rourke tells the player that the beacon holds 7 seconds, on either first answer', () => {
    for (const pick of [0, 1]) {
      const facts = f({ pastUnlocked: true });
      let after = facts;
      const r = new DialogueRunner({ showLine: () => {}, showChoices: () => {}, hide: () => {} });
      r.state = () => ({ f: after, d: derive(after) });
      r.onSet = (p) => (after = { ...after, ...p });
      r.start(pickFrom(ROURKE_CONVERSATIONS, facts, derive(facts), new Set()).steps);
      for (let i = 0; i < 50 && r.active; i++) r.choices ? r.choose(pick) : ((r.lineTime = 999), r.advance());
      expect(after.knowBeacon).toBe(true);
    }
  });

  it('a player who met her earlier hears it in a short talk', () => {
    const facts = f({ metRourke: true });
    expect(pickFrom(ROURKE_CONVERSATIONS, facts, derive(facts), new Set(['rourke-meet'])).id).toBe('rourke-beacon');
  });
});

describe('Bella does not contradict what she already said', () => {
  it('a late first "ask-work" talk does not send the player to a fixed generator', () => {
    const facts = f({ metBella: true, hasTorqueKey: true, generatorRepaired: true, talkedGenerator: true, valveReservoirOpen: false });
    const conv = pickConversation(facts, derive(facts), new Set(['meet', 'generator', 'ride']));
    expect(conv.id).toBe('ask-work');
    expect(play(conv.steps, facts).lines.join(' ')).not.toMatch(/Now, the generator/);
  });

  it('she does not ask how the player knew the breaker or the coupler: she told them', () => {
    const fan = f({ metBella: true, hasTorqueKey: true, fanAsked: true, recyclerFixed: true });
    expect(play(pickConversation(fan, derive(fan), new Set(['meet', 'fan-ask'])).steps, fan).lines.join(' ')).not.toMatch(/which breaker|how did you know/i);
    const gen = f({ metBella: true, hasTorqueKey: true, generatorRepaired: true, valveReservoirOpen: false });
    const conv = pickConversation(gen, derive(gen), new Set(['meet']));
    expect(conv.id).toBe('generator');
    expect(play(conv.steps, gen).lines.join(' ')).not.toMatch(/so sure it was the coupler/i);
  });

  it('her first talk names the generator room, but not the fault: she does not know it', () => {
    const facts = f({ pastUnlocked: true, enteredStation: true });
    const text = play(pickConversation(facts, derive(facts), new Set()).steps, facts).lines.join(' ');
    expect(text).toMatch(/West door/);
    expect(text).not.toMatch(/coupler/);
  });

  it('when the player tells her the fault, she names the coupler, the backup switch and the generator room', () => {
    const facts = f({ metBella: true, readGeneratorLog: true });
    const text = play(pickConversation(facts, derive(facts), new Set(['meet'])).steps, facts).lines.join(' ');
    expect(text).toMatch(/coupler/);
    expect(text).toMatch(/shield console/);
    expect(text).toMatch(/West door/);
  });
});

describe('Dosh and Rourke follow the order of play', () => {
  it('a player with the relay core but no word from Bella can still ask Rourke for the code', () => {
    const facts = f({ metRourke: true, knowBeacon: true, metDosh: true, wrenchReturned: true, hasRelayCore: true });
    const conv = pickFrom(ROURKE_CONVERSATIONS, facts, derive(facts), new Set(['rourke-meet']));
    expect(conv.id).toBe('rourke-array');
    const { lines } = play(conv.steps, facts);
    expect(lines[0]).toMatch(/relay core/);
    expect(lines.join(' ')).not.toMatch(/Bella needs/);
  });

  it('Dosh does not tell why Bella wants the array: that is her story to tell', () => {
    const facts = f({ hasWrench: true });
    const text = play(pickFrom(DOSH_CONVERSATIONS, facts, derive(facts), new Set()).steps, facts).lines.join(' ');
    expect(text).not.toMatch(/call home|brother|Elias/);
  });
});
