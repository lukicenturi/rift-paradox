/**
 * The knowledge log. Each card is a place, a person or a thing.
 * A card fact unlocks when the player learns it, and it stays learned (even when history changes later).
 * A question is an open lead. It shows what the player does not know yet, but it does not give the answer.
 * The player reads the log and decides the next step. The hint key (H) gives the exact objective.
 *
 * Keep the English simple: short sentences and common words.
 */
import type { Facts } from '../state/WorldState';
import type { Derived } from '../state/Causality';
import { GLYPHS, RESONANCE, TESSALY } from '../state/glyphs';

type Test = (f: Readonly<Facts>, d: Derived) => boolean;

export interface LogFact {
  id: string;
  text: string;
  when: Test;
}

export interface LogQuestion {
  id: string;
  text: string;
  /** The question appears when this is true. */
  when: Test;
  /** The question is answered when this is true. */
  solved: Test;
}

export interface LogCard {
  id: string;
  title: string;
  /** The position on the log map (view box 1000 × 580). */
  x: number;
  y: number;
  facts: LogFact[];
  questions: LogQuestion[];
}

export const LOG_CARDS: LogCard[] = [
  {
    id: 'lander',
    title: 'My lander',
    x: -150,
    y: 60,
    facts: [
      { id: 'w0', text: 'My assignment: find the source of a signal from Halden Station. For 3 years it has played in the sky over Kesh. The rule: change nothing.', when: (f) => f.readBrief },
      { id: 'w1', text: 'I crashed near Halden. The signal from the station pulled my lander out of the sky.', when: () => true },
      { id: 'w2', text: 'The radio said: keep the emergency beacon on. It is the only way that they can find me.', when: () => true },
      { id: 'w3', text: 'I took the beacon cell for my tracker. The beacon is dark. Nobody will come for me.', when: (f) => f.chronoPowered },
      { id: 'w4', text: 'I put the cell back once. The beacon called again. Nobody answered. The cell does more good in my tracker.', when: (f) => f.cellReturned },
    ],
    questions: [{ id: 'wq1', text: 'The hatch is jammed. How do I get out?', when: () => true, solved: (f) => f.hatchOpen }],
  },
  {
    id: 'chronometer',
    title: 'The tracker',
    x: -150,
    y: 205,
    facts: [
      { id: 'h1', text: 'My signal tracker. I use it to find signals. The crash threw it out of the lander.', when: (f) => f.hatchOpen },
      { id: 'h2', text: 'I found it. The glass is cracked and its cell is broken. It has no power.', when: (f) => f.hasChronometer },
      { id: 'h3', text: "It runs on the beacon's cell now. When I hold it up (F) and aim at a signal, it gets loud, and the screen shows how far I must go, in meters.", when: (f) => f.chronoPowered },
      { id: 'h4', text: 'It is not only a tracker. At the entrance it locked on to the signal and threw me 300 years back, to 2614. Key 1: 2614. Key 2: my time, 2914.', when: (f) => f.pastUnlocked },
      { id: 'h8', text: 'The label on the back: "Listens for signals that cross the Rift. WARNING: If a signal gets very loud and holds steady, let go."', when: (f) => f.hasChronometer },
      { id: 'h9', text: 'The 2614 survey: some signals come out of the Rift at another time. Test pulses came back 3 days before they were sent.', when: (f) => f.readSeamBrief || f.rideTalk },
      { id: 'h10', text: 'Bella thinks I ride the signal through the Rift, like a message. The Rift joins years, not places, so I always arrive here.', when: (f) => f.rideTalk },
      { id: 'h7', text: 'It locks on to a strong signal from another year. The beacon in the control room sends one from 2614.', when: (f) => f.pastUnlocked },
      { id: 'h11', text: 'Once the control room had power, my tracker heard a second signal. Faint, but steady.', when: (f) => f.heardSecondSignal },
      { id: 'h5', text: 'The signal came from the Anchor, a machine in the control room. It sends from 3207. My tracker locked on to it. Key 3: the future.', when: (f) => f.futureUnlocked },
    ],
    questions: [
      { id: 'hq1', text: 'Where did my tracker fall?', when: (f) => f.hatchOpen, solved: (f) => f.hasChronometer },
      { id: 'hq2', text: 'What near me has a power cell?', when: (f) => f.hasChronometer, solved: (f) => f.chronoPowered },
      { id: 'hq5', text: 'Why did the tracker move me in time?', when: (f) => f.pastUnlocked, solved: (f) => f.rideTalk },
      { id: 'hq3', text: 'Where is the signal strongest?', when: (f) => f.chronoPowered, solved: (f) => f.pastUnlocked },
      { id: 'hq4', text: 'Where does the second signal come from? Turn until it is loudest.', when: (f) => f.heardSecondSignal, solved: (f) => f.futureUnlocked },
    ],
  },
  {
    id: 'entrance',
    title: 'The entrance',
    x: 120,
    y: 60,
    facts: [
      { id: 'e1', text: 'In my time (the present), the entrance tunnel is closed. The roof fell down long ago.', when: (f) => f.seenCollapse },
      { id: 'e2', text: 'In the past (2614), the tunnel was still open. I can walk in there, then come back to my time.', when: (f) => f.enteredStation },
      { id: 'e3', text: 'At the blocked entrance, as close as I could get to the beacon, the signal locked on. It threw me into the past.', when: (f) => f.pastUnlocked },
    ],
    questions: [{ id: 'eq1', text: 'Was the tunnel always closed?', when: (f) => f.seenCollapse, solved: (f) => f.enteredStation }],
  },
  {
    id: 'signal',
    title: 'The signal',
    x: 370,
    y: 60,
    facts: [
      { id: 's1', text: 'A signal comes from the control room of Halden. It repeats, again and again, for 300 years.', when: () => true },
      { id: 's2', text: 'The control room door has no power. It needs the generator.', when: (f) => f.seenControlDoor },
      { id: 's3', text: 'The signal is the station beacon, in the control room. It plays a recording of 7 seconds, again and again.', when: (f, d) => f.heardSignal && d.controlDoorOpenPresent },
      { id: 's4', text: 'Somebody recorded it on the last night of 2614. The beacon stands over the Rift, and the Rift carries it very far, and through time. That is why it is so strong.', when: (f) => f.heardBeacon },
      { id: 's5', text: 'Rourke (2614): the beacon holds 7 seconds of sound. When the crew leaves, it plays their "station closed" message.', when: (f) => f.knowBeacon },
    ],
    questions: [
      { id: 'sq1', text: 'Where does the signal come from?', when: () => true, solved: (f) => f.seenControlDoor || f.metBella },
      { id: 'sq2', text: 'How can I give power to the control room door?', when: (f) => f.seenControlDoor, solved: (_f, d) => d.controlDoorOpenPresent },
    ],
  },
  {
    id: 'seam',
    title: 'The Rift',
    x: 860,
    y: 60,
    facts: [
      { id: 'm0', text: 'I saw it: under the control room, behind the beacon, a tear of light in the rock. In 2614, three rings of the shield hold it.', when: (f) => f.sawSeam },
      { id: 'm1', text: 'The Rift: a tear in space, under the station. A signal goes in here and comes out very far away.', when: (f) => f.askedWork || f.metRourke || f.readAnalysis || f.readRiftPoster },
      { id: 'm2', text: 'Energy makes the Rift grow. A shield keeps it small. But the Rift surges at random, and a machine reacts too late: a person must push the shield back at every surge, all night.', when: (f) => f.askedWork || f.metRourke || f.readRiftPoster },
      { id: 'm2b', text: 'The poster in the control room: if the Rift opens, it does not stop. It grows until it reaches other worlds.', when: (f) => f.readRiftPoster },
      { id: 'm3', text: "Bella's message gives the Rift a lot of energy. The Rift opens and grows. It reaches 3 worlds.", when: (f) => f.readAnalysis && f.gaveSymbol },
      { id: 'm4', text: 'In the first history, Bella was 1 second late on the last surge. The Rift tore, and her last 7 seconds went in. That is the sound over Kesh.', when: (f) => f.readAnalysis },
    ],
    questions: [{ id: 'mq1', text: 'Can the Rift be closed for good, with no tear?', when: (f) => f.readAnalysis, solved: (f) => f.knowGovernor && f.hasGovernor }],
  },
  {
    id: 'console',
    title: 'Someone at the console',
    x: 620,
    y: 60,
    facts: [
      { id: 'r1', text: 'In the control room of my time, somebody still sits at the shield console. Dead for 300 years. One hand on the controls.', when: (f) => f.seenBellaRemains },
      { id: 'r2', text: 'The badge says B. VENN. It is Bella. In this history, she held the shield until the station fell.', when: (f) => f.seenBellaRemains },
      { id: 'r3', text: 'The beacon, the source of the signal, is right next to her chair.', when: (f) => f.seenBellaRemains },
      { id: 'r3b', text: 'I switched the beacon off. The signal did not stop. It lives inside the Rift, since the last night of 2614. Only a change in 2614 can stop it.', when: (f) => f.beaconSilenced },
      { id: 'r3c', text: "The voice in the signal is Bella's: her last 7 seconds, 3 sentences to Elias. That is the sound in the sky over Kesh.", when: (f) => f.heardBellaVoice },
      { id: 'r4', text: 'After I changed the past, the chair is empty. She is not there any more.', when: (f) => f.sawEmptyChair },
      { id: 'r5', text: 'Now Dosh sits in the chair. He stayed, so that Bella could leave.', when: (f) => f.seenDoshRemains },
      { id: 'r6', text: 'Now I sit in the chair. My suit, my radio cap. My tracker on the desk, dark. In this history, I never went home.', when: (f) => f.seenOwnRemains },
    ],
    questions: [{ id: 'rq1', text: 'Can I change what happened to her?', when: (f) => f.seenBellaRemains, solved: (f) => f.sawEmptyChair }],
  },
  {
    id: 'garden',
    title: "Bella's tree",
    x: 120,
    y: 350,
    facts: [
      { id: 'q1', text: "Bella's tree, in the middle of the main hall, grows from a seed that her father brought from Tessaly. The air machine keeps it alive.", when: (f) => f.metBella },
      { id: 'q2', text: 'In my time, a piece of the dome fell on the north wall of the hall. It blocks the control room door and the workshop door.', when: (f) => f.seenFallenDome },
      { id: 'q5', text: 'The air machine needs two people: one holds the rotor free, one pulls the breaker. Bella was alone. Dosh never came.', when: (f) => f.metBella },
      { id: 'q6', text: 'In my time, a note on the dead machine says: "Needs two people. Nobody had time." In the first history, nobody came, and the tree died.', when: (f) => f.readRecyclerNote },
      { id: 'q3', text: 'I fixed the air machine in 2614. Her tree lived, and it grew huge.', when: (f) => f.recyclerFixed && (f.seenFallenDome || f.sawTreeHold) },
      { id: 'q4', text: 'The tree grew in the middle of the hall. In my time, its roots hold the fallen rocks back from the two doors. I can crouch through (C).', when: (f) => f.sawTreeHold },
    ],
    questions: [{ id: 'qq1', text: 'How do I get past the fallen dome? It is far too heavy to move.', when: (f) => f.seenFallenDome, solved: (_f, d) => d.treeHoldsDome }],
  },
  {
    id: 'bella',
    title: 'Bella Venn',
    x: 120,
    y: 205,
    facts: [
      { id: 'v1', text: 'The engineer of Halden, in 2614. She fixes everything. She lives only in the past.', when: (f) => f.metBella },
      { id: 'v2', text: 'I got a torque key for the coupler. It opens tight bolts.', when: (f) => f.hasTorqueKey },
      { id: 'v3', text: 'Her brother Elias lives on Tessaly. They have not talked for 6 years, since their father died.', when: (f) => f.lantern1 },
      { id: 'v4', text: 'Her father wrote: "I chose." It was not her fault. She knows it now.', when: (f) => f.letterTalk },
      { id: 'v5', text: 'In the future there is a stone for her. She died at the station in 2614.', when: (f, d) => f.visitedFuture && !d.bellaSurvived },
      { id: 'v6', text: 'I told her where I am from.', when: (f) => f.bellaKnows },
      { id: 'v7', text: 'She heard Elias\'s reply: "Bella. I got it. Come home."', when: (f) => f.replyHeard },
      { id: 'v8', text: 'She did not want to hear his reply from me. "If he says it, I want to hear it from him."', when: (f) => f.replyRefused },
    ],
    questions: [
      { id: 'vq1', text: 'Bella needs help with the air machine. What did she ask?', when: (f) => f.fanAsked, solved: (f) => f.recyclerFixed },
      { id: 'vq2', text: 'Bella must know what her message does. Who will tell her?', when: (f) => f.readAnalysis, solved: (f) => f.bellaKnows },
    ],
  },
  {
    id: 'generator',
    title: 'The generator',
    x: 370,
    y: 205,
    facts: [
      { id: 'g1', text: 'In the generator room (west door of the main hall). In my time it is dead. In 2614 it gives only 40% power.', when: (f) => f.seenGenerator || f.readGeneratorLog || f.metBella },
      { id: 'g1b', text: 'At 40% the generator is wearing itself out: the coupler is upside down. In the first history it dies on the last night, during the fall. The shield gets weak.', when: (f) => f.readGeneratorLog || f.hasTorqueKey },
      { id: 'g2', text: 'In my time the cover is off, and I can see it: the coupler is upside down. In 2614 the cover hides it. Bella cannot see it.', when: (f) => f.readGeneratorLog },
      { id: 'g6', text: 'The coupler only turns while the generator is stopped. But the generator powers the Rift shield. That is why nobody fixed it.', when: (f) => f.knowCouplerRule || (f.hasTorqueKey && f.metBella) },
      { id: 'g7', text: 'The shield has backup cells in the control room. They last 60 seconds.', when: (f) => f.knowBackup || f.hasTorqueKey },
      { id: 'g3', text: 'I put the shield on backup, stopped the generator, turned the coupler and started it again. Full power now.', when: (f) => f.generatorRepaired },
      { id: 'g4', text: 'Full power makes a lot of heat. The cooling was never built for it.', when: (f) => f.talkedGenerator || f.seenFlood || f.seenFire },
    ],
    questions: [
      { id: 'gq1', text: 'Why is the generator weak?', when: (f) => f.seenGenerator || f.metBella, solved: (f) => f.readGeneratorLog },
      { id: 'gq2', text: 'The coupler bolts are very tight. Who has a tool for them?', when: (f) => f.readGeneratorLog || f.seenGenerator, solved: (f) => f.hasTorqueKey },
      { id: 'gq3', text: 'Can I stop the generator, turn the coupler and start it again in 60 seconds?', when: (f) => f.readGeneratorLog || f.hasTorqueKey, solved: (f) => f.generatorRepaired },
      { id: 'gq4', text: 'What does full power change, 300 years later?', when: (f) => f.generatorRepaired, solved: (f, d) => f.seenFlood || f.seenFire || d.coolingRerouted },
    ],
  },
  {
    id: 'cooling',
    title: 'The cooling',
    x: 620,
    y: 205,
    facts: [
      { id: 'c1', text: "With full power, the ice tank breaks on day 2, at 03:10, on Bella's shift. She is never found. In 2614 it is still day 1.", when: (f) => f.seenFlood },
      { id: 'c2', text: "With full power and no cooling, the generator room burns on day 2, on Bella's shift. She is never found. In 2614 it is still day 1.", when: (f) => f.seenFire },
      { id: 'c3', text: 'Pump room (east door). Pipe B sends the heat to the ice tank. It is too small for full power.', when: (f) => f.readCoolingLog || f.talkedCooling },
      { id: 'c4', text: 'Pipe A sends the heat outside, to the radiator. Valves A and B are in the pump room.', when: (f) => f.readCoolingLog || f.talkedCooling },
      { id: 'c5', text: 'The dust storm closed the radiator shutters. They are outside, on the wall of the pump room.', when: (f) => f.talkedCooling || f.shutterOpen },
      { id: 'c6', text: 'The heat goes out through the radiator now. The station stays dry, with full power.', when: (_f, d) => d.coolingRerouted },
    ],
    questions: [
      { id: 'cq1', text: 'Why did the cooling fail?', when: (f) => f.seenFlood || f.seenFire, solved: (f) => f.readCoolingLog || f.talkedCooling },
      { id: 'cq2', text: 'Can the heat go another way?', when: (f) => f.readCoolingLog || f.talkedCooling, solved: (_f, d) => d.coolingRerouted },
      { id: 'cq3', text: 'Pipe A has no flow. What blocks the radiator?', when: (f) => f.valveRadiatorOpen && !f.shutterOpen && (f.readCoolingLog || f.talkedCooling), solved: (f) => f.shutterOpen },
    ],
  },
  {
    id: 'lantern',
    title: 'The Lantern',
    x: 370,
    y: 350,
    facts: [
      { id: 'l1', text: "Bella's transmitter, in the workshop. She wants to send 3 sentences to her brother.", when: (f) => f.lantern1 },
      { id: 'l2', text: 'It has 3 rings. Each ring needs the right symbol. Ring 1 is set.', when: (f) => f.lantern1 },
      { id: 'l3', text: `Ring 3 needs Tessaly's address: ${GLYPHS[TESSALY]}`, when: (f) => f.knowTessaly },
      { id: 'l3b', text: "Bella's survey machine (workshop wall) adds up the Rift's noise, year after year, to find its one steady symbol. In 2614 it has 5 years: only noise. Nobody knows how many years it needs.", when: (f) => f.lantern1 },
      { id: 'l3c', text: 'Bella will leave it on when everybody goes. In my time, it may have listened for 300 years.', when: (f) => f.lantern1 },
      { id: 'l4', text: `Ring 2 needs the Rift's own symbol: ${GLYPHS[RESONANCE]}. 300 years of data found it.`, when: (f) => f.knowResonance },
      { id: 'l5', text: 'The rings are set. The Lantern can reach Tessaly. Bella will send her message tonight.', when: (f) => f.lantern2 },
    ],
    questions: [
      { id: 'lq1', text: "Where is Tessaly's address? (Ring 3)", when: (f) => f.lantern1, solved: (f) => f.knowTessaly },
      { id: 'lq2', text: "Nobody in 2614 knows the Rift's symbol. Who measured it for longer? (Ring 2)", when: (f) => f.lantern1, solved: (f) => f.knowResonance },
      { id: 'lq3', text: 'I know both symbols. Can I set the rings?', when: (f) => f.knowTessaly && f.knowResonance, solved: (_f, d) => d.lanternTuned || d.lanternCoreRemoved },
      { id: 'lq4', text: 'What will her message change?', when: (f) => f.lantern2, solved: (f) => f.readAnalysis },
    ],
  },
  {
    id: 'comms',
    title: 'The comm array',
    x: 620,
    y: 350,
    facts: [
      { id: 'a1', text: 'Broken since a dust storm in 2608. Six years of messages are stuck inside.', when: (f) => f.lantern1 || f.metDosh },
      { id: 'a2', text: "In my time, one stuck message is from Bella's father to Bella. Nobody ever read it.", when: (f) => f.readLetterBuffer },
      { id: 'a3', text: 'Commander Rourke has the code for the relay cabinet. She wants stable full power first.', when: (f) => f.metRourke },
      { id: 'a4', text: 'Rourke gave me the cabinet code: 4-1-1-2. The cabinet is at the foot of the tower, outside the hangar.', when: (f) => f.rourkeApproved },
      { id: 'a6', text: 'On the last night, one person holds the shield while the station falls. Nobody can get out after that. Bella asked for it. Rourke said yes.', when: (f) => f.rourkeApproved },
      { id: 'a5', text: 'I put in the new relay core. The array works again. The old messages arrived.', when: (f) => f.commsRepaired },
    ],
    questions: [
      { id: 'aq1', text: 'Who can fix the comm array?', when: (f) => f.lantern1, solved: (f) => f.metDosh },
      { id: 'aq2', text: 'The cabinet is locked. Who has the code?', when: (f) => f.hasRelayCore, solved: (f) => f.rourkeApproved },
      { id: 'aq3', text: 'Where is the relay cabinet?', when: (f) => f.rourkeApproved, solved: (f) => f.commsRepaired },
    ],
  },
  {
    id: 'dosh',
    title: 'Dosh Okafor',
    x: 860,
    y: 350,
    facts: [
      { id: 'd1', text: 'The old mechanic, in the hangar (outside, north-east). He keeps the Wren shuttle flying.', when: (f) => f.metDosh },
      { id: 'd2', text: 'He has a new relay core for the comm array. But first he wants his lost wrench. It has "D.O." on it.', when: (f) => f.metDosh },
      { id: 'd3', text: 'I found his wrench in my time, 300 years old, and gave it back. He gave me the relay core.', when: (f) => f.wrenchReturned },
      { id: 'd4', text: 'His brother Femi waits on Oro Station. They want to fix their mother\'s old house. He hums when he worries.', when: (f) => f.wrenchReturned },
    ],
    questions: [{ id: 'dq1', text: 'Where is the wrench? Maybe nobody found it... for a long time.', when: (f) => f.metDosh, solved: (f) => f.hasWrench || f.wrenchReturned }],
  },
  {
    id: 'future',
    title: 'The future',
    x: 120,
    y: 495,
    facts: [
      { id: 'f1', text: 'The year 3207. Nobody lives here.', when: (f) => f.visitedFuture },
      { id: 'f2', text: 'Bella lived! She left a recording for me in the control room.', when: (f) => f.heardRecording },
      { id: 'f3', text: 'But something went wrong. The Rift grew much too early.', when: (f, d) => f.heardRecording && (d.seamOpen || f.readAnalysis) },
      { id: 'f4', text: 'The Anchor record explains it: her message opened the Rift. It reaches 3 worlds: Ostra, Tessaly, and Kesh.', when: (f, d) => f.readAnalysis && d.seamOpen },
      { id: 'f5', text: 'My lander in 3207: rust and moss, its beacon dark. Nobody came. I cannot go home to the Kesh I left.', when: (f) => f.sawOldLander },
      { id: 'f6', text: 'In the open Rift, my tracker found an answer from Elias: "Bella. I got it. Come home." Only I have it.', when: (f) => f.replyRecorded },
    ],
    questions: [{ id: 'fq1', text: 'Why did the Rift open so early?', when: (f) => f.heardRecording, solved: (f) => f.readAnalysis }],
  },
  {
    id: 'anchor',
    title: 'The Anchor',
    x: 370,
    y: 495,
    facts: [
      { id: 'n0', text: 'A tall, clean machine next to the shield console. Its plate says: ANCHOR · 2914 · BROUGHT BY ASSIGNMENT 6.', when: (f) => f.futureUnlocked },
      { id: 'n00', text: 'Agent 6 set it up before the signal carried them away. "If I fail, 7, it is yours."', when: (f) => f.futureUnlocked },
      { id: 'n000', text: 'It shows the future of the history that exists now. And it can lock one history forever.', when: (f) => f.futureUnlocked },
      { id: 'n1', text: 'It can lock one history forever.', when: (f) => f.readAnalysis },
      { id: 'n2', text: 'At the Anchor I can restore the first history, as my office asked. Or, if her message goes out with no Keeper, lock the open sky.', when: (f) => f.bellaKnows },
    ],
    questions: [{ id: 'nq1', text: 'Which history do I keep?', when: (f) => f.bellaKnows, solved: (f) => f.ending !== 'none' }],
  },
  {
    id: 'keeper',
    title: "Dosh's Keeper",
    x: 860,
    y: 495,
    facts: [
      { id: 'k1', text: 'Dosh built a machine that holds the shield and is never late. Rourke said no. It is in the hangar.', when: (f) => f.knowGovernor },
      { id: 'k2', text: "It needs the Rift's symbol on its dial, a strong cell, and one person who holds its lever while the station falls. That person cannot get out.", when: (f) => f.hasGovernor },
      { id: 'k3', text: "The Wren's main cell (then the Wren reaches only Oro), or the Lantern's core (then Bella's message is never sent).", when: (f) => f.hasGovernor },
      { id: 'k4', text: "I set the dial to the Rift's symbol.", when: (f) => f.governorCalibrated },
      { id: 'k5', text: 'The Keeper is on the console in the control room (2614). It holds the Rift.', when: (_f, d) => d.governorActive },
      { id: 'k6', text: 'Dosh wants to hold the lever: he built the Keeper. Bella says it was always her chair. Or I take it.', when: (f) => (f.chairTalkDosh || f.chairTalkBella) && !f.replyHeard },
      { id: 'k6b', text: 'Dosh wants to hold the lever. Bella wants to go home, but she will sit there if nobody else does. Or I take it.', when: (f) => (f.chairTalkDosh || f.chairTalkBella) && f.replyHeard },
    ],
    questions: [
      { id: 'kq1', text: 'Will Dosh give me his Keeper?', when: (f) => f.knowGovernor, solved: (f) => f.hasGovernor },
      { id: 'kq2', text: 'Can I set the dial?', when: (f) => f.hasGovernor, solved: (f) => f.governorCalibrated },
      { id: 'kq3', text: 'Whose cell do I take? Each choice costs something.', when: (f) => f.governorCalibrated, solved: (f) => f.carriedCell !== 'none' || f.governorCell !== 'none' },
      { id: 'kq4', text: 'Where does the Keeper go?', when: (f) => f.carriedCell !== 'none', solved: (f) => f.governorCell !== 'none' },
    ],
  },
];

/** The connections on the map. A line shows only when the player knows both cards. */
export const LOG_LINKS: [string, string][] = [
  ['garden', 'bella'],
  ['signal', 'console'],
  ['console', 'bella'],
  ['console', 'seam'],
  ['console', 'dosh'],
  ['console', 'anchor'],
  ['chronometer', 'anchor'],
  ['lander', 'chronometer'],
  ['chronometer', 'entrance'],
  ['lander', 'entrance'],
  ['entrance', 'signal'],
  ['signal', 'generator'],
  ['signal', 'seam'],
  ['bella', 'generator'],
  ['generator', 'cooling'],
  ['bella', 'lantern'],
  ['lantern', 'comms'],
  ['comms', 'dosh'],
  ['cooling', 'comms'],
  ['lantern', 'seam'],
  ['bella', 'future'],
  ['lantern', 'future'],
  ['future', 'anchor'],
  ['seam', 'keeper'],
  ['dosh', 'keeper'],
  ['anchor', 'keeper'],
];

/** The ids of all facts and questions that the player can see now. */
export function visibleNow(f: Readonly<Facts>, d: Derived): string[] {
  const ids: string[] = [];
  for (const c of LOG_CARDS) {
    for (const x of c.facts) if (x.when(f, d)) ids.push(x.id);
    for (const q of c.questions) if (q.when(f, d)) ids.push(q.id);
  }
  return ids;
}

export interface CardView {
  card: LogCard;
  facts: string[];
  open: string[];
  solved: string[];
  /** The card has an entry that the player did not look at yet. */
  fresh: boolean;
  /** The card has only questions, no facts yet (a rumour). */
  rumour: boolean;
}

/**
 * Build the view of the log from the known ids. `known` holds every id that the player saw once.
 * Facts stay once learned. Questions show as open or answered.
 */
export function logView(known: ReadonlySet<string>, seen: ReadonlySet<string>, f: Readonly<Facts>, d: Derived): CardView[] {
  const out: CardView[] = [];
  for (const card of LOG_CARDS) {
    const facts = card.facts.filter((x) => known.has(x.id)).map((x) => x.text);
    const qs = card.questions.filter((q) => known.has(q.id));
    const open = qs.filter((q) => !q.solved(f, d)).map((q) => q.text);
    const solved = qs.filter((q) => q.solved(f, d)).map((q) => q.text);
    if (!facts.length && !qs.length) continue;
    const ids = [...card.facts.map((x) => x.id), ...card.questions.map((q) => q.id)].filter((id) => known.has(id));
    out.push({ card, facts, open, solved, fresh: ids.some((id) => !seen.has(id)), rumour: facts.length === 0 });
  }
  return out;
}

/** The ids that belong to a card (to mark it as seen). */
export function cardIds(cardId: string): string[] {
  const c = LOG_CARDS.find((x) => x.id === cardId);
  return c ? [...c.facts.map((x) => x.id), ...c.questions.map((q) => q.id)] : [];
}

export function cardTitle(factOrQuestionId: string): string {
  for (const c of LOG_CARDS) if (c.facts.some((x) => x.id === factOrQuestionId) || c.questions.some((q) => q.id === factOrQuestionId)) return c.title;
  return '';
}
