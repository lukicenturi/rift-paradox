/**
 * Terminals, notes and signs. Their content depends on the world context.
 * Terminals use widgets (blocks): meters, status rows, alerts, event logs, symbol tiles and the station map,
 * so that a console looks and reads like a console, not like a page of text.
 * Keep the English simple: short sentences and common words.
 */
import type { WorldContext } from '../state/Causality';
import { GLYPHS, RESONANCE, TESSALY } from '../state/glyphs';

export type Tone = 'bad' | 'warn' | 'good';

export interface StatusRow {
  label: string;
  value: string;
  tone?: Tone;
  /** A short second line under the value. */
  note?: string;
}

/** The widgets of a console screen. */
export type Block =
  | { kind: 'rows'; rows: StatusRow[] }
  /** A bar from 0 to 1. Above 1 means "over the limit": the bar is full and blinks. mark: a limit line (0..1). */
  | { kind: 'meter'; label: string; value: number; text: string; tone?: Tone; mark?: number; markLabel?: string }
  | { kind: 'alert'; text: string; tone: Tone }
  | { kind: 'log'; entries: { time: string; text: string; tone?: Tone }[] }
  | { kind: 'glyph'; label: string; glyph: string; note?: string }
  | { kind: 'text'; text: string }
  /** Three short pulses and a pause: the signal. */
  | { kind: 'pulse'; label: string }
  /** A seven-segment readout, with an optional LED bar (level and limit on a scale to max). */
  | { kind: 'seg'; label: string; value: string; unit?: string; tone?: Tone; level?: number; limit?: number; max?: number }
  /** Indicator lamps with engraved labels. */
  | { kind: 'lamps'; rows: StatusRow[] }
  /** The station map, with a "you are here" marker at a world position. */
  | { kind: 'map'; you: { x: number; z: number } };

export interface Readable {
  title: string;
  body: string[];
  style?: 'terminal' | 'paper' | 'stone' | 'gauge';
  /** A picture that the game draws (see ui/Illustrations.ts), shown above the text. */
  image?: 'family-photo' | 'drawing';
  /** Console widgets, shown above the text. */
  blocks?: Block[];
}

const rows = (...r: StatusRow[]): Block => ({ kind: 'rows', rows: r });
const pct = (v: number) => `${Math.round(v * 100)}%`;

// ---------- Generator ----------

export function generatorLog(c: WorldContext): Readable {
  if (c.timeline === 'past') {
    const fixed = c.facts.generatorRepaired;
    return {
      title: 'GENERATOR · Maintenance',
      blocks: [
        { kind: 'meter', label: 'Power', value: fixed ? 1 : 0.4, text: fixed ? '100%' : '40%', tone: fixed ? 'good' : 'warn', mark: 1, markLabel: 'design' },
        { kind: 'meter', label: 'Wear', value: fixed ? 0.12 : 0.87, text: fixed ? '12%' : '87%', tone: fixed ? 'good' : 'bad', mark: 0.9, markLabel: 'fails' },
        ...(fixed ? [] : [{ kind: 'alert', text: 'THE GENERATOR RUNS HOT AND SHAKES. CAUSE: UNKNOWN. IT WILL NOT LAST LONG.', tone: 'bad' } as Block]),
        rows(
          { label: 'Coupler', value: fixed ? 'OK' : 'NOT CHECKED', tone: fixed ? 'good' : 'warn' },
          {
            label: 'Ticket 212',
            value: fixed ? 'CLOSED' : 'OPEN',
            tone: fixed ? 'good' : 'warn',
            note: '"It shakes more every week. To open it and look, we must stop it. But the shield cannot lose power." B. Venn (again).',
          },
        ),
      ],
      body: [],
      style: 'terminal',
    };
  }
  if (c.d.burned)
    return {
      title: 'GENERATOR · Emergency log',
      blocks: [
        { kind: 'alert', text: '2614, DAY 2, 03:10: FIRE IN THE GENERATOR ROOM', tone: 'bad' },
        rows(
          { label: 'Pipe A (radiator)', value: 'NO FLOW', tone: 'bad' },
          { label: 'Pipe B (ice tank)', value: 'CLOSED', tone: 'warn' },
          { label: 'Generator', value: 'DESTROYED', tone: 'bad' },
          { label: 'Person on duty', value: 'B. VENN', tone: 'bad', note: 'Not found.' },
        ),
        { kind: 'text', text: 'Full power, and no cooling. The heat had nowhere to go. It happened on the first night of full power (day 2, 03:10).' },
      ],
      body: [],
      style: 'terminal',
    };
  if (c.d.presentPowered)
    return {
      title: 'GENERATOR · Emergency log',
      blocks: [
        { kind: 'meter', label: 'Power since 2614', value: 1, text: 'FULL', tone: 'good' },
        { kind: 'meter', label: 'Emergency cells', value: 0.61, text: '61%', tone: 'warn' },
        rows(
          { label: 'Coupler', value: 'RIGHT WAY UP', tone: 'good', note: 'Last service: 2614.' },
          c.d.flooded ? { label: 'Main power line', value: 'BROKEN', tone: 'bad', note: 'Water in the cables.' } : { label: 'Main power line', value: 'OK', tone: 'good' },
        ),
      ],
      body: [],
      style: 'terminal',
    };
  return {
    title: 'GENERATOR · Emergency log',
    blocks: [
      { kind: 'alert', text: 'COUPLER PUT ON UPSIDE DOWN', tone: 'warn' },
      { kind: 'meter', label: 'Highest power', value: 0.4, text: '40%', tone: 'warn', mark: 1, markLabel: 'design' },
      {
        kind: 'log',
        entries: [
          { time: 'BUILD', text: 'The coupler was put on upside down.', tone: 'warn' },
          { time: '2610', text: 'Ticket 212: the generator shakes. To look inside, it must stop. The shield cannot lose power. Nobody looked.' },
          { time: '2614', text: 'The last night. The generator died during the fall of the station. Main power: none.', tone: 'bad' },
        ],
      },
    ],
    body: [],
    style: 'terminal',
  };
}

// ---------- Cooling ----------

/** Pipe A (to the radiator outside): flow, blocked by the shutters, or valve closed. */
function pipeA(c: WorldContext): StatusRow {
  if (!c.facts.valveRadiatorOpen) return { label: 'Pipe A (radiator)', value: 'VALVE CLOSED', tone: 'warn' };
  if (!c.facts.shutterOpen) return { label: 'Pipe A (radiator)', value: 'NO FLOW', tone: 'bad', note: 'The radiator shutters are closed.' };
  return { label: 'Pipe A (radiator)', value: 'FLOW', tone: 'good' };
}

export function coolingLog(c: WorldContext): Readable {
  if (c.d.flooded)
    return {
      title: 'COOLING · Log',
      blocks: [
        { kind: 'meter', label: 'Power since 2614', value: 1, text: '100%', tone: 'warn' },
        { kind: 'meter', label: 'Ice tank pressure', value: 1.8, text: '180%', tone: 'bad', mark: 0.55, markLabel: 'limit' },
        rows(pipeA(c), { label: 'Pipe B (ice tank)', value: 'ALL HEAT', tone: 'bad', note: 'Pipe B is only for 40% power.' }),
        {
          kind: 'log',
          entries: [
            { time: 'DAY 1', text: 'Full power. All heat goes into the ice tank.', tone: 'warn' },
            { time: 'DAY 2, 03:10', text: 'Too much pressure. The tank broke. Water reached the control room.', tone: 'bad' },
            { time: 'DAY 2, 03:10', text: 'One person on duty: B. Venn. Not found.', tone: 'bad' },
          ],
        },
      ],
      body: [],
      style: 'terminal',
    };
  if (c.d.burned)
    return {
      title: 'COOLING · Log',
      blocks: [
        { kind: 'meter', label: 'Temperature', value: 1.6, text: 'OVERHEAT', tone: 'bad', mark: 0.6, markLabel: 'limit' },
        rows(pipeA(c), { label: 'Pipe B (ice tank)', value: 'CLOSED', tone: 'warn' }),
        {
          kind: 'log',
          entries: [
            { time: 'DAY 2, 03:10', text: 'The heat had nowhere to go. Fire in the generator room.', tone: 'bad' },
            { time: 'DAY 2, 03:10', text: 'One person on duty: B. Venn. Not found.', tone: 'bad' },
          ],
        },
      ],
      body: [],
      style: 'terminal',
    };
  if (c.d.coolingRerouted)
    return {
      title: 'COOLING · Log',
      blocks: [
        { kind: 'meter', label: 'Power', value: 1, text: '100%', tone: 'good' },
        { kind: 'meter', label: 'Temperature', value: 0.45, text: 'NORMAL', tone: 'good', mark: 0.6, markLabel: 'limit' },
        rows(pipeA(c), { label: 'Pipe B (ice tank)', value: 'CLOSED', tone: 'good' }, { label: 'Ice tank', value: 'OK', tone: 'good' }),
        { kind: 'text', text: 'No faults recorded since 2614.' },
      ],
      body: [],
      style: 'terminal',
    };
  return {
    title: 'COOLING · Log',
    blocks: [
      { kind: 'meter', label: 'Power', value: 0.4, text: '40%', tone: 'good' },
      rows({ label: 'Pipe B (ice tank)', value: 'ALL HEAT', tone: 'good', note: 'No problem at 40% power.' }, pipeA(c)),
    ],
    body: [],
    style: 'terminal',
  };
}

/** The cooling gauge in the pump room (past): live readings. */
/** The cooling numbers. The gauge on the wall and the gauge panel show the same values. */
export function coolingReadings(c: WorldContext): { power: number; pressure: number; tempC: number } {
  const s = c.d.coolingStatus;
  return {
    power: s === 'idle' ? 40 : 100,
    pressure: { idle: 30, overpressure: 180, overheat: 10, stable: 30 }[s],
    tempC: { idle: 18, overpressure: 31, overheat: 84, stable: 24 }[s],
  };
}
export const PRESSURE_LIMIT = 100;
export const TEMP_LIMIT = 60;

export function coolingGauge(c: WorldContext): Readable {
  const s = c.d.coolingStatus;
  const r = coolingReadings(c);
  const alert: Block | null =
    s === 'overpressure'
      ? { kind: 'alert', text: 'ICE TANK PRESSURE TOO HIGH. IT WILL BREAK ONE DAY.', tone: 'bad' }
      : s === 'overheat'
        ? { kind: 'alert', text: 'NO COOLING. THE HEAT HAS NOWHERE TO GO.', tone: 'bad' }
        : s === 'stable'
          ? { kind: 'alert', text: 'ALL LIGHTS GREEN', tone: 'good' }
          : null;
  const pipeB: StatusRow = c.facts.valveReservoirOpen
    ? { label: 'Pipe B · ice tank', value: 'OPEN', tone: r.power === 100 ? 'bad' : 'good' }
    : { label: 'Pipe B · ice tank', value: 'CLOSED', tone: 'good' };
  return {
    title: 'COOLING',
    blocks: [
      ...(alert ? [alert] : []),
      { kind: 'seg', label: 'Power', value: String(r.power), unit: '%', tone: r.power === 100 ? 'warn' : 'good', level: r.power, max: 100 },
      { kind: 'seg', label: 'Tank pressure', value: String(r.pressure), unit: '%', tone: r.pressure > PRESSURE_LIMIT ? 'bad' : 'good', level: r.pressure, limit: PRESSURE_LIMIT, max: 200 },
      { kind: 'seg', label: 'Temperature', value: String(r.tempC), unit: '°C', tone: r.tempC > TEMP_LIMIT ? 'bad' : r.tempC > 30 ? 'warn' : 'good', level: r.tempC, limit: TEMP_LIMIT, max: 100 },
      { kind: 'lamps', rows: [{ ...pipeA(c), label: 'Pipe A · radiator' }, pipeB] },
    ],
    body: [],
    style: 'gauge',
  };
}

// ---------- Notes, stones and objects: not consoles, so plain text on paper or stone ----------

export function lockerNote(c: WorldContext): Readable {
  if (c.d.bellaSentMessage) return { title: 'In the locker', image: 'family-photo', body: ['Taped under the photo, a note: "Sent. B."'], style: 'paper' };
  return {
    title: 'In the locker',
    image: 'family-photo',
    body: ['Under the photo, many pages. Each one starts the same way:', '"Elias..." (crossed out)   "Elias, I was wrong..." (crossed out)   "Try 31."'],
    style: 'paper',
  };
}

export function bellaNote(): Readable {
  return {
    title: 'A note on the door',
    body: ['"For the stranger who always comes back.', 'I left it open. Everybody is gone. I leave now too.', 'If this is because of you, thank you. If not, thank you anyway. B."'],
    style: 'paper',
  };
}

export function memorial(c: WorldContext): Readable {
  const early = c.d.flooded || c.d.burned;
  return {
    title: 'A stone',
    body: early
      ? ['BELLA VENN · 2586-2614', 'Engineer. Lost on the first night of full power, at her post.', 'Somebody keeps small lights here.']
      : ['BELLA VENN · 2586-2614', 'Engineer. She held the shield on the last night, alone.', 'Somebody keeps small lights here.'],
    style: 'stone',
  };
}

export function lanternInspect(c: WorldContext): Readable {
  return {
    title: "Bella's transmitter",
    body: c.d.coolingRerouted
      ? ['Three brass rings turn around a warm core. It hums. You feel it in your teeth.', 'A label: "LANTERN. Do not touch. Yes, you, Dosh."']
      : ['Rings and wires around a dark core. A note: "Needs 90% power. We have 40%. Ha."'],
    style: 'paper',
  };
}

export function presentGenerator(c: WorldContext): Readable {
  if (c.d.burned) return { title: 'Generator', body: ['Black and burned. The metal melted.'], style: 'paper' };
  if (c.d.presentPowered) return { title: 'Generator', body: ['It runs. After 300 years, it still runs.'], style: 'paper' };
  return {
    title: 'Generator',
    body: ['Dead. The steel cover of the coupler fell off long ago. Now you can see it: the arrow on the coupler points DOWN, but the label says UP.', 'A terminal stands near the north wall.'],
    style: 'paper',
  };
}

// ---------- Control room ----------

/**
 * The Anchor record. Agent 6 set the Anchor up in 2914. It watches this place, and it shows the future of the
 * history that exists now (3207). It also holds the Office's notes on the Keeper, and a note for agent 7.
 */
export function analysis(c: WorldContext, full = true): Readable {
  const d = c.d;
  const thisHistory: StatusRow = d.governorActive
    ? { label: 'This history', value: 'CLOSED', tone: 'good', note: 'The Keeper holds the shield in the fall. No tear. No echo. Kesh: safe. Somebody must start the Keeper. The record does not say who.' }
    : d.seamOpen
      ? { label: 'This history', value: 'OPEN', tone: 'bad', note: 'A message from the Lantern gave the Rift energy. Everybody left. Nobody held the shield. The Rift opened in 2614.' }
      : d.flooded || d.burned
        ? { label: 'This history', value: 'TORN', tone: 'bad', note: 'The station failed on day 2. The shield went dark, and the Rift tore. Kesh: lost.' }
        : { label: 'This history', value: 'TORN', tone: 'bad', note: 'The same as the first history. Kesh: lost.' };
  const blocks: Block[] = [
    { kind: 'text', text: 'Assignment 6 set up this Anchor in 2914. It watches RIFT-7, and it shows the future of the history that exists now.' },
    rows(
      {
        label: 'First history',
        value: 'TORN',
        tone: 'bad',
        note: 'On the last night, B. Venn held the shield alone. She was 1 second late on the last surge. The shield dropped, the Rift tore, and her last 7 seconds went into it. The echo came out over Kesh in 2911. Kesh: lost in 2914.',
      },
      thisHistory,
    ),
  ];
  if (!full) {
    blocks.push({ kind: 'text', text: 'More records are locked. They open when this history reaches a choice.' });
    return { title: 'Anchor record · Continuity Office', blocks, body: [], style: 'terminal' };
  }
  if (d.seamOpen)
    blocks.push(
      {
        kind: 'log',
        entries: [
          { time: 'DAY 6, 20:12', text: 'A message went into the Rift, to Tessaly. It gave the Rift energy.', tone: 'warn' },
          { time: 'DAY 9, 21:40', text: 'Everybody left. Nobody was at the shield.', tone: 'warn' },
          { time: 'DAY 9, 21:41', text: 'The Rift opened.', tone: 'bad' },
        ],
      },
      { kind: 'meter', label: 'Worlds reached in 200 years', value: 1, text: 'OSTRA · TESSALY · KESH', tone: 'bad' },
    );
  blocks.push(
    {
      kind: 'text',
      text: "OFFICE NOTE: Dosh Okafor's Keeper (2611) is the only design that can close RIFT-7 for good. It needs 3 things: the Rift's symbol, and a strong cell (the Wren's main cell, or the Lantern's core). And one person, who holds its start lever while the station falls. That person cannot get out.",
    },
    { kind: 'alert', text: 'TO AGENT 7: You came from a history where Kesh was dying. You changed the past. That history is no longer here. But you are. You cannot go home to the place you left.', tone: 'warn' },
  );
  return { title: 'Anchor record · Continuity Office', blocks, body: [], style: 'terminal' };
}

export function controlDoor(c: WorldContext): Readable {
  if (c.d.flooded)
    return {
      title: 'Control room door',
      blocks: [rows({ label: 'Power', value: 'YES', tone: 'good' }, { label: 'Cables', value: 'WATER', tone: 'bad' }), { kind: 'alert', text: 'The door cannot open while the station is under water.', tone: 'bad' }],
      body: [],
      style: 'terminal',
    };
  if (c.d.burned) return { title: 'Control room door', blocks: [rows({ label: 'Power', value: 'NONE', tone: 'bad' })], body: ['The generator room smells of old smoke.'], style: 'terminal' };
  return {
    title: 'Control room door',
    blocks: [
      rows({ label: 'Main power', value: 'OFF', tone: 'bad' }),
      { kind: 'pulse', label: 'Behind the door, something pulses' },
      { kind: 'alert', text: 'This door needs power from the generator.', tone: 'warn' },
    ],
    body: [],
    style: 'terminal',
  };
}

/** The survey brief: what the Seam is and why the control room holds it. */
export function seamBrief(c: WorldContext): Readable {
  const shield = c.timeline === 'past' ? (c.d.coolingRerouted ? (c.facts.heardRecording ? 0.82 : 0.55) : 0.31) : -1;
  const now: Block[] =
    shield >= 0
      ? [{ kind: 'meter', label: 'Shield load now', value: shield, text: pct(shield), tone: shield > 0.7 ? 'bad' : shield > 0.45 ? 'warn' : 'good', mark: 0.7, markLabel: 'not safe' }]
      : [];
  if (shield > 0.7) now.push({ kind: 'alert', text: 'UP 12% AFTER A TEST FROM THE WORKSHOP. NOT SAFE.', tone: 'bad' });
  return {
    title: 'About the Rift',
    blocks: [
      ...now,
      { kind: 'text', text: 'WHAT: The Rift is a tear in space (maybe in time too), under the north part of the station. Found in 2609.' },
      { kind: 'text', text: 'WHY WE ARE HERE: A signal that goes into the Rift comes out very far away.' },
      { kind: 'alert', text: 'NOTE: Some signals also come out at another time. Our test pulses came back 3 days before we sent them.', tone: 'warn' },
      { kind: 'alert', text: 'DANGER: Energy makes the Rift grow. If it opens, it does not stop.', tone: 'bad' },
      { kind: 'text', text: 'THE SHIELD: The shield in the control room keeps the Rift small. The Rift surges at random, and the shield must push back at every surge. A machine reacts too late, so a person must sit at the console.' },
      ...(c.timeline === 'past'
        ? [rows({ label: "The Rift's symbol", value: 'SEARCHING', tone: 'warn', note: 'The data of each year is added to the rest. 5 years so far: only noise.' })]
        : []),
    ],
    body: c.timeline === 'past' ? [] : ['The paper is yellow and old. Somebody underlined one sentence two times.'],
    style: 'terminal',
  };
}

export function stationMap(): Readable {
  return { title: 'Station map', blocks: [{ kind: 'map', you: { x: -5.2, z: 16.6 } }], body: [], style: 'terminal' };
}

export function containmentConsolePast(c: WorldContext): Readable {
  const v = c.d.coolingRerouted ? 0.55 : 0.31;
  return {
    title: 'Shield console · the Rift',
    blocks: [
      { kind: 'meter', label: 'Shield load', value: v, text: pct(v), tone: v > 0.45 ? 'warn' : 'good', mark: 0.7, markLabel: 'not safe' },
      rows(
        { label: 'Person on duty', value: 'B. VENN', tone: 'warn', note: 'Circled two times.' },
        { label: 'Backup cells', value: 'READY · 60 s', tone: 'good', note: 'The switch is on the desk. For emergencies only.' },
      ),
      { kind: 'text', text: c.d.governorActive ? 'The Keeper follows the surges by itself. It knows the rhythm of the Rift.' : 'Watch the surge line. When it jumps, push the shield back. You are always a moment late. Stay awake.' },
      { kind: 'alert', text: 'If the shield drops, do NOT leave the console.', tone: 'bad' },
    ],
    body: [],
    style: 'terminal',
  };
}

// ---------- Hangar and comms ----------

export function commsDesk(c: WorldContext): Readable {
  if (c.timeline === 'past') {
    if (!c.facts.commsRepaired)
      return {
        title: 'Comm array · status',
        blocks: [
          { kind: 'alert', text: 'RELAY BROKEN SINCE THE DUST STORM OF 2608', tone: 'bad' },
          { kind: 'meter', label: 'Messages waiting', value: 1, text: '214', tone: 'warn' },
          rows({ label: 'Relay core', value: 'CRACKED', tone: 'bad' }, { label: 'New relay core', value: 'ASK D. OKAFOR', tone: 'warn', note: 'Hangar stores.' }),
        ],
        body: [],
        style: 'terminal',
      };
    return {
      title: 'Comm array · working',
      blocks: [
        rows(
          { label: 'Relay core', value: 'NEW', tone: 'good' },
          { label: 'Old messages', value: '214 DELIVERED', tone: 'good' },
          { label: 'Personal', value: 'DELIVERED', tone: 'good', note: 'To B. Venn, from her father, A. Venn. Written in 2608.' },
        ),
        { kind: 'glyph', label: 'Address of Tessaly', glyph: GLYPHS[TESSALY], note: `Symbol ${TESSALY + 1} of 6.` },
      ],
      body: [],
      style: 'terminal',
    };
  }
  if (c.d.letterDelivered)
    return {
      title: 'Comm archive',
      blocks: [rows({ label: 'Old messages', value: '214 DELIVERED', tone: 'good', note: 'In 2614.' }, { label: 'Personal', value: 'DELIVERED', tone: 'good', note: 'A. Venn to B. Venn (2608). Six years late. But delivered.' })],
      body: [],
      style: 'terminal',
    };
  return {
    title: 'Comm archive · never delivered',
    blocks: [
      { kind: 'alert', text: '214 MESSAGES STUCK SINCE 2608. NEVER DELIVERED.', tone: 'bad' },
      { kind: 'meter', label: 'Personal message, A. Venn to B. Venn: data left', value: 0.12, text: '12%', tone: 'bad' },
      { kind: 'text', text: '"Bella. I chose the treatment. I chose to stay here. You did not make that ch..."' },
    ],
    body: [],
    style: 'terminal',
  };
}

/** The shield archive (control room, 2914): it keeps the shield data, but the Seam's symbol is found elsewhere. */
export function archiveRecord(): Readable {
  return {
    title: 'Shield archive',
    blocks: [
      { kind: 'meter', label: 'Shield data recorded', value: 1, text: '2609-2914', tone: 'good' },
      { kind: 'text', text: "The archive only keeps the shield's numbers. The Rift itself was measured by another machine." },
      rows({ label: 'Rift analysis', value: 'SEE RIFT-7 SURVEY', tone: 'warn', note: 'The survey machine on the wall of the workshop.' }),
    ],
    body: [],
    style: 'terminal',
  };
}

/** Bella's survey machine in the workshop, 300 years later: it never stopped measuring, and it found the symbol. */
export function surveyRecord(): Readable {
  return {
    title: 'RIFT-7 survey · 300 years',
    blocks: [
      { kind: 'meter', label: 'Rift data recorded', value: 1, text: '2609-2914', tone: 'good' },
      { kind: 'text', text: 'Under the noise, the Rift has one steady symbol. It only shows after many years of data.' },
      { kind: 'glyph', label: "The Rift's symbol", glyph: GLYPHS[RESONANCE], note: `Symbol ${RESONANCE + 1} of 6.` },
    ],
    body: ['A label on the side, in Bella\'s hand: "Let it run. Maybe one day."', 'It never stopped measuring. Nobody came to read it.'],
    style: 'terminal',
  };
}

export function governorNote(): Readable {
  return {
    title: 'Rejected ideas',
    blocks: [
      rows(
        { label: 'Idea 2611-04', value: 'THE KEEPER', note: 'By D. Okafor. A machine that holds the shield. No person needed.' },
        { label: 'Status', value: 'REJECTED', tone: 'bad', note: 'Commander Rourke: "No power cell here lasts long enough. And we do not know the Rift\'s symbol."' },
      ),
      { kind: 'text', text: "The Keeper stayed on Okafor's bench in the hangar." },
    ],
    body: [],
    style: 'terminal',
  };
}

// ---------- The lander and the tracker ----------

/** The safety poster in the control room: what the Rift is, and why it is dangerous. */
export function riftPoster(c: WorldContext): Readable {
  return {
    title: 'RIFT-7 · Know the Rift',
    body: [
      ...(c.timeline === 'present' ? ['The poster is yellow and stained. One corner is gone. You can still read it.'] : []),
      'WHAT IT IS: Under this room there is a rift: a tear in space. A signal that goes in here comes out very far away. Some signals come out in another time.',
      'WHY THE STATION IS HERE: Through the Rift, a message reaches another world in minutes, not in years.',
      'WHY IT IS DANGEROUS: Energy makes the Rift grow. A big transmitter or a power spike can open it wide. If it opens, it does not stop. It grows until it reaches other worlds, and everything in its way.',
      'THE SHIELD: The shield in this room keeps the Rift small. But the Rift surges, many times an hour, at random. The shield must push back at every surge, and a machine reacts too late. So a person watches the console and pushes back by hand, all night.',
      'At the bottom, in big letters: "READ IT. THEN READ IT AGAIN."',
    ],
    style: 'paper',
  };
}

/** The paper clipped to the lander wall: why the player is here at all. */
export function missionBrief(): Readable {
  return {
    title: 'Assignment 7',
    body: [
      'CONTINUITY OFFICE · FIELD ASSIGNMENT 7 · THE LAST LANDER',
      'For 3 years, a sound has come out of the sky over Kesh. It is 7 seconds long, and it plays again and again. It is a voice, too broken to understand.',
      'With each sound, a thin line of light in the sky gets bigger. When the line opens, the Rift takes Kesh. We think that this happens in about 30 days. 40 million people live on Kesh. There are not enough ships.',
      'The sound comes from Halden Relay Station, on the planet Ostra. The station closed in 2614. Nobody has lived there for 300 years.',
      'Six landers went before you. The signal pulled each one out of the sky.',
      'YOUR JOB: Find where the signal begins. Stop it.',
      'STANDING RULE OF THE OFFICE: Do not change anything else. At a rift, small changes do not stay small.',
    ],
    style: 'paper',
  };
}

/** The beacon recording of the first history, cleaned by the tracker: Bella's 3 sentences to Elias. */
export function cleanedBeacon(): Readable {
  return {
    title: 'The beacon · cleaned',
    body: [
      'Your tracker takes away the noise, piece by piece. A woman\'s voice. Bella. She speaks fast, over a loud hum.',
      '"Elias. I was wrong about Dad, and I am sorry you carried it alone. Come home when you are ready. I will keep a light on."',
      'Then a crack, very loud. Then nothing. Then the 7 seconds start again.',
    ],
    style: 'paper',
  };
}

/** The child's drawing, taped behind the seat in the lander. */
export function drawing(): Readable {
  return {
    title: 'A drawing',
    image: 'drawing',
    body: ['Wax crayon on paper, a little creased. You know every line of it.', 'You promised to be back for dinner.'],
    style: 'paper',
  };
}

/** The log of Assignment 6, the lander before yours. */
export function wreck6Log(): Readable {
  return {
    title: 'Assignment 6 · last log',
    blocks: [
      { kind: 'alert', text: 'CRASH LANDING. NO RESCUE.', tone: 'bad' },
      {
        kind: 'log',
        entries: [
          { time: 'DAY 1', text: 'I am down. The signal pulled me out of the sky, like the others.' },
          { time: 'DAY 3', text: 'I reached the station. The signal does not come from the beacon. It comes from the shield room.', tone: 'warn' },
          { time: 'DAY 4', text: 'I set up the Anchor in the shield room. If I fail, 7, it is yours.' },
          { time: 'DAY 4', text: 'The tracker is getting hot. The signal is very loud now. If it carries me, I will try to', tone: 'bad' },
        ],
      },
      { kind: 'text', text: 'The log stops there.' },
    ],
    body: [],
    style: 'terminal',
  };
}

export function landerStatus(c: WorldContext): Readable {
  const powered = c.facts.chronoPowered;
  const blocks: Block[] = [];
  if (!powered) blocks.push({ kind: 'alert', text: 'CRASH LANDING. EMERGENCY BEACON ON.', tone: 'bad' });
  blocks.push(
    { kind: 'meter', label: 'Hull', value: 0.18, text: '18%', tone: 'bad' },
    { kind: 'meter', label: 'Beacon power', value: powered ? 0 : 0.92, text: powered ? 'NO POWER' : '92%', tone: powered ? 'bad' : 'good' },
    rows(
      { label: 'Engine', value: 'DEAD', tone: 'bad' },
      { label: 'Navigation', value: 'NO SIGNAL', tone: 'warn' },
      { label: 'Cause of crash', value: 'STRONG SIGNAL', tone: 'warn', note: 'From the station below. It pulled the lander down.' },
      c.facts.hasChronometer ? { label: 'Signal tracker', value: 'FOUND', tone: 'good' } : { label: 'Signal tracker', value: 'NOT FOUND', tone: 'warn', note: 'Thrown out in the crash.' },
    ),
  );
  return {
    title: 'Lander · status',
    blocks,
    body: powered ? ['The rescue beacon is dark. Nobody can find this lander now.'] : ['Rescue beacon: ON. Without it, nobody can find you. Do not remove its cell.'],
    style: 'terminal',
  };
}

export function trackerLabel(): Readable {
  return {
    title: 'Your signal tracker',
    blocks: [
      { kind: 'meter', label: 'Power', value: 0, text: 'NO CELL', tone: 'bad' },
      rows({ label: 'Glass', value: 'CRACKED', tone: 'warn' }, { label: 'Model', value: 'FIELD TRACKER MK II', note: 'Continuity Office. Listens for signals that cross the Rift.' }),
      { kind: 'alert', text: 'WARNING: If a signal gets very loud and holds steady, let go of the tracker.', tone: 'bad' },
    ],
    body: ['In 6 years of work, no signal ever got that loud. Nobody ever told you what happens if one does.'],
    style: 'terminal',
  };
}
