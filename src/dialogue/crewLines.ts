/**
 * Conversations with the crew: Dosh Okafor (mechanic, the hangar) and Commander Ilse Rourke (the control room).
 * The first conversation whose condition is true plays.
 * Keep the English simple: short sentences and common words.
 */
import type { Conversation, Step } from './Dialogue';
import type { Facts } from '../state/WorldState';
import type { Derived } from '../state/Causality';

export const DOSH_CONVERSATIONS: Conversation[] = [
  {
    // M2, the quiet way: the player did not tell Bella the fault. She found it herself at dawn, too late to fix it.
    id: 'dosh-key',
    when: (f) => f.keptQuiet && !f.hasTorqueKey && !f.generatorRepaired,
    steps: [
      { who: 'dosh', text: 'You are the stranger Bella talks about. Good. I need to talk to you.', emo: 'neutral', pose: 'hips' },
      { who: 'dosh', text: 'Bella was just here. She thinks she found the fault: the coupler is upside down. Upside down! For years!', emo: 'surprise', pose: 'gesture' },
      { who: 'dosh', text: 'But she is too tired from her night shifts. And Rourke says nobody stops that generator. Not with the shield on it.', emo: 'frown', pose: 'arms' },
      { who: 'dosh', text: 'You looked at it too, she says. You did not look surprised. Hm.', emo: 'raise', pose: 'arms' },
      { who: 'dosh', text: 'Here. My spare torque key. Switch the shield to its backup cells in the control room. Then you have one minute to stop it, turn the coupler, and start it again.', emo: 'neutral', pose: 'point' },
      { who: 'dosh', text: 'If you break my generator, I break you. Go.', emo: 'smirk', pose: 'point' },
      { set: { hasTorqueKey: true } },
    ],
  },
  {
    id: 'dosh-governor',
    when: (f) => f.knowGovernor && !f.hasGovernor,
    steps: [
      { who: 'dosh', text: 'The Keeper? Bella sent you? Rourke buried that idea four years ago.', emo: 'surprise', pose: 'hips' },
      { who: 'dosh', text: 'It holds the shield all night, every night. With no person. Nobody has to sit alone in the dark.', emo: 'neutral', pose: 'gesture' },
      { who: 'dosh', text: "A person is always a moment late. A machine that knows the Rift's own symbol knows its rhythm. It is never late.", emo: 'smirk', pose: 'gesture' },
      { who: 'dosh', text: "It needs three things. The Rift's symbol on its dial. A strong cell: the Wren's main cell, or the core of Bella's Lantern.", emo: 'neutral', pose: 'point' },
      { who: 'dosh', text: 'And one person. Somebody holds its start lever while the station falls, until the Keeper takes the shield. Nobody gets out after that.', emo: 'sad', pose: 'arms' },
      { who: 'dosh', text: 'Take it. Set its dial on my bench. And when you take a cell, look its owner in the eye.', emo: 'sad', pose: 'idle' },
      { set: { hasGovernor: true } },
    ],
  },
  {
    // The Wren's main cell. If he gives it, the Wren reaches Oro Station only: nobody goes to Tessaly for years.
    id: 'dosh-cell',
    repeat: true,
    when: (f) => f.hasGovernor && f.governorCalibrated && f.governorCell === 'none' && f.carriedCell === 'none',
    steps: [
      { who: 'dosh', text: 'You want my cell. I can see it on your face.', emo: 'smirk', pose: 'arms' },
      { who: 'dosh', text: 'Without it, the Wren flies on her small spare cell. She still takes everybody, but only to Oro Station. Nobody goes to Tessaly for years.', emo: 'neutral', pose: 'gesture' },
      { if: (f) => f.gaveSymbol && !f.keptSymbol, who: 'dosh', text: 'But Bella keeps her Lantern. With the Keeper on the shield, her message can go out safely.', emo: 'neutral', pose: 'gesture' },
      {
        choice: [
          {
            text: "(Ask for the Wren's cell.)",
            then: [
              { who: 'dosh', text: 'Hm hm hmm... Take it. Careful, it bites.', emo: 'neutral', pose: 'point' },
              { set: { carriedCell: 'wren' } },
              { who: 'dosh', text: 'The Keeper goes on the shield console, in the control room.', emo: 'neutral', pose: 'point' },
            ],
          },
          { text: '(Not now.)', then: [{ who: 'dosh', text: 'Good. Think about it. Think about it two times.', emo: 'neutral', pose: 'work' }] },
        ],
      },
    ],
  },
  {
    // The chair: Dosh offers to hold the lever. He has a life to go back to, and he chooses anyway.
    id: 'chair-dosh',
    when: (f) => f.governorCell !== 'none' && !f.chairTalkDosh,
    steps: [
      { who: 'dosh', text: 'So the Keeper is on the console. Good. Now the last part.', emo: 'neutral', pose: 'arms' },
      { who: 'dosh', text: 'I built it. I start it. I hold the lever in the fall. That is all.', emo: 'neutral', pose: 'arms' },
      {
        choice: [
          {
            text: 'What about Femi?',
            then: [
              { who: 'dosh', text: 'Femi waited thirty years. He can wait for me somewhere else.', emo: 'sad', pose: 'idle' },
              { who: 'dosh', text: 'Tell him... no. Do not tell him anything. Bella can tell him. She likes speeches.', emo: 'smirk', pose: 'arms' },
            ],
          },
          { text: '(Say nothing.)', then: [{ who: 'dosh', text: 'Good. No speeches.', emo: 'neutral', pose: 'work' }] },
        ],
      },
      { who: 'dosh', text: 'You have somebody too. I can see it. You look at nothing, like I do when I think of Femi.', emo: 'neutral', pose: 'arms' },
      { who: 'dosh', text: 'We decide at the chair. Hm hm hmm.', emo: 'neutral', pose: 'work' },
      { set: { chairTalkDosh: true } },
    ],
  },
  {
    // Found the wrench (in 2914) before meeting him: he introduces himself first.
    id: 'dosh-wrench',
    when: (f) => f.hasWrench && !f.wrenchReturned,
    steps: [
      { who: 'you', text: 'Is this yours?' },
      { who: 'dosh', text: 'My wrench! D.O. That is my wrench!', emo: 'surprise', pose: 'gesture' },
      { if: (f) => !f.metDosh, who: 'dosh', text: 'Dosh Okafor. Mechanic. D.O. ...You see? It is mine.', emo: 'smile', pose: 'hips' },
      { who: 'dosh', text: 'But why is it so old? I lost it at lunch. It was new at lunch.', emo: 'raise', pose: 'hips' },
      { who: 'dosh', text: 'No. Do not tell me. I am too old for that answer.', emo: 'frown', pose: 'arms' },
      { who: 'dosh', text: 'I owe you. Here: the new relay core for the comm array. Bella wants that array working. Do not ask me why. Ask her.', emo: 'neutral', pose: 'point' },
      { who: 'dosh', text: 'It goes in the cabinet at the foot of the tower, outside. The cabinet is locked. Commander Rourke has the code. She is in the control room.', emo: 'neutral', pose: 'point' },
      { set: { wrenchReturned: true, hasWrench: false, hasRelayCore: true, metDosh: true } },
    ],
  },
  {
    id: 'dosh-meet',
    when: (f) => !f.metDosh,
    steps: [
      { who: 'dosh', text: 'Hm hm hmm... If the commander sent you, I am busy.', emo: 'frown', pose: 'work' },
      { who: 'dosh', text: 'Dosh Okafor. Mechanic. I keep the Wren shuttle flying, and everything else almost working.', emo: 'neutral', pose: 'hips' },
      {
        choice: [
          {
            if: (f) => f.lantern1,
            text: 'Bella needs the comm array.',
            then: [
              { who: 'dosh', text: 'Bella sent you? Did she say please? ...She did not say please.', emo: 'raise', pose: 'arms' },
              { who: 'dosh', text: 'A dust storm broke the relay core in 2608. Six years of messages are stuck inside. I have a new core.', emo: 'neutral', pose: 'gesture' },
            ],
          },
          {
            text: 'What is the Wren?',
            then: [
              { who: 'dosh', text: 'That ship. My ship. In nine days she carries the last of us away from this rock.', emo: 'smile', pose: 'point' },
              { who: 'dosh', text: 'She is old, but she is honest. Unlike the comm array. A dust storm broke it in 2608.', emo: 'neutral', pose: 'gesture' },
            ],
          },
          {
            text: 'Can I help?',
            then: [{ who: 'dosh', text: 'Help. Everybody wants to help. Nobody wants to carry things.', emo: 'smirk', pose: 'arms' }],
          },
        ],
      },
      { who: 'dosh', text: 'But somebody took my good wrench. My initials are on it: D.O. I lost it here, in the hangar.', emo: 'frown', pose: 'arms' },
      { who: 'dosh', text: 'Find my wrench, and I owe you one.', emo: 'frown', pose: 'arms' },
      { set: { metDosh: true } },
    ],
  },
  {
    // After the wrench: he talks a little. His brother on Oro, and the brass box on his bench (the Keeper, set up early).
    id: 'dosh-femi',
    when: (f) => f.wrenchReturned && !f.knowGovernor,
    steps: [
      { who: 'dosh', text: 'Hm hm hmm... You are still here. Sit, if you want. Do not touch anything.', emo: 'neutral', pose: 'work' },
      { who: 'dosh', text: 'In nine days the Wren takes us to Oro Station. My brother Femi lives there. We will fix our mother\'s old house. A roof, two windows, a door that closes.', emo: 'smile', pose: 'hips' },
      { who: 'dosh', text: 'Thirty years he waits for me. Thirty years I say "next year". This time is the real next year.', emo: 'smirk', pose: 'arms' },
      {
        choice: [
          {
            text: 'What is the brass box on your bench?',
            then: [
              { who: 'dosh', text: 'My Keeper. Idea 2611-04. Rejected. It can hold the shield by itself. No person at the console all night.', emo: 'neutral', pose: 'point' },
              { who: 'dosh', text: 'But it needs someone to start it, by hand, at the console. I never found a safe way to do that. And Rourke said no anyway.', emo: 'frown', pose: 'arms' },
            ],
          },
          { text: 'Why do you hum?', then: [{ who: 'dosh', text: 'When I worry, I hum. When I lie, I hum. Today? Both.', emo: 'smirk', pose: 'arms' }] },
        ],
      },
    ],
  },
  {
    id: 'dosh-idle-wrench',
    repeat: true,
    when: (f) => f.metDosh && !f.wrenchReturned,
    steps: [{ who: 'dosh', text: 'My wrench. D.O. on the handle. I had it here, on this floor. Somebody will find it one day.', emo: 'frown', pose: 'work' }],
  },
  {
    id: 'dosh-idle-cabinet',
    repeat: true,
    when: (f) => f.hasRelayCore && !f.commsRepaired,
    steps: [{ who: 'dosh', text: 'The cabinet is at the foot of the tower. Rourke has the code. She is in the control room.', emo: 'smirk', pose: 'work' }],
  },
  {
    id: 'dosh-idle-calibrate',
    repeat: true,
    when: (f) => f.hasGovernor && !f.governorCalibrated,
    steps: [{ who: 'dosh', text: "Set the Keeper's dial to the Rift's symbol. Here, on my bench.", emo: 'neutral', pose: 'point' }],
  },
  {
    id: 'dosh-idle-lantern',
    repeat: true,
    when: (f) => f.governorCell === 'lantern' || f.carriedCell === 'lantern',
    steps: [{ who: 'dosh', text: 'Bella gave you her core? Then the Wren keeps her big cell. Tessaly, two years. Good.', emo: 'neutral', pose: 'work' }],
  },
  {
    id: 'dosh-idle-wren',
    repeat: true,
    when: (f) => f.governorCell === 'wren' || f.carriedCell === 'wren',
    steps: [{ who: 'dosh', text: 'Do not look at me like that. Look at the Wren. She is a good ship. Even on a spare cell.', emo: 'smile', pose: 'work' }],
  },
  {
    id: 'dosh-idle',
    repeat: true,
    when: () => true,
    steps: [{ who: 'dosh', text: 'Hm hm hmm... Nine days. Then the Wren flies, and I go to Oro. Femi waits there. Good.', emo: 'neutral', pose: 'work' }],
  },
];

const ROURKE_INTRO: Step = { who: 'rourke', text: 'I am Commander Ilse Rourke. This is my station for nine more days. And you are not on it.', emo: 'frown', pose: 'arms' };

/** Rourke gives the code. She says why: Bella wants the array (so the player does not need to know it already). */
const ROURKE_APPROVE: Step[] = [
  { who: 'rourke', text: 'Full power, good cooling, nothing on fire. I hear that is because of you.', emo: 'raise', pose: 'arms' },
  { who: 'rourke', text: 'You are not on my crew list. You are not on any list. I checked three.', emo: 'frown', pose: 'arms' },
  { who: 'rourke', text: 'Bella wants the comm array on. With safe full power, I can say yes. The cabinet code is 4-1-1-2.', emo: 'neutral', pose: 'gesture' },
  { who: 'rourke', text: 'The cabinet is at the foot of the comms tower, outside the hangar.', emo: 'neutral', pose: 'gesture' },
  { who: 'rourke', text: 'And if you are what I think you are... I do not want to know.', emo: 'sad', pose: 'arms' },
  { who: 'rourke', text: 'On the last night, somebody holds the shield while the station comes down. Nobody can get out after that. Bella asked for it.', emo: 'sad', pose: 'arms' },
  { who: 'rourke', text: 'I said yes. I did not ask her why. I should have.', emo: 'sad', pose: 'idle' },
  { set: { rourkeApproved: true, metRourke: true } },
];

export const ROURKE_CONVERSATIONS: Conversation[] = [
  {
    // The night before the fall: she will not decide for anybody again.
    id: 'rourke-chair',
    when: (f) => f.governorCell !== 'none' && !f.chairTalkRourke,
    steps: [
      { who: 'rourke', text: "Okafor's Keeper, on my console. I said no to it four years ago. I am glad somebody did not listen.", emo: 'sad', pose: 'arms' },
      { who: 'rourke', text: 'I let Bella decide once. I did not ask why. I will not decide for her again. Not for anybody.', emo: 'sad', pose: 'arms' },
      { who: 'rourke', text: 'Nobody decides for anybody tonight. When you are all ready, go to the chair. I get the rest of my crew onto the Wren.', emo: 'neutral', pose: 'point' },
      { set: { chairTalkRourke: true } },
    ],
  },
  {
    // The first talk comes after the cooling fix: she introduces herself first.
    id: 'rourke-approve-meet',
    when: (f, d) => d.coolingRerouted && !f.rourkeApproved && !f.metRourke,
    steps: [ROURKE_INTRO, ...ROURKE_APPROVE],
  },
  {
    id: 'rourke-approve',
    when: (f, d) => d.coolingRerouted && !f.rourkeApproved,
    steps: ROURKE_APPROVE,
  },
  {
    id: 'rourke-meet',
    when: (f) => !f.metRourke,
    steps: [
      ROURKE_INTRO,
      {
        choice: [
          {
            text: 'I am only passing through.',
            then: [
              { who: 'rourke', text: 'Nobody passes through Halden. It is very far from everything.', emo: 'raise', pose: 'arms' },
              { who: 'rourke', text: 'Fine. Do not touch my console, and do not get in the way of my crew.', emo: 'frown', pose: 'arms' },
              { who: 'rourke', text: 'And do not touch the beacon either. When we leave, it plays our "station closed" message. Seven seconds. That is all it holds.', emo: 'neutral', pose: 'gesture' },
              { set: { knowBeacon: true } },
            ],
          },
          {
            text: 'What is this room?',
            then: [
              { who: 'rourke', text: 'The control room. That console holds a shield over the Rift, the tear in space under this station.', emo: 'neutral', pose: 'gesture' },
              { who: 'rourke', text: 'The Rift surges, many times an hour, never in a pattern we can see. The shield must push back at every surge.', emo: 'neutral', pose: 'gesture' },
              { who: 'rourke', text: 'A machine reacts too late. A person watches the screen and pushes back by hand. All night. If nobody does, the Rift grows.', emo: 'neutral', pose: 'gesture' },
              { who: 'rourke', text: 'Bella takes every night. I stopped asking why.', emo: 'sad', pose: 'idle' },
              { who: 'rourke', text: 'That box next to the console is the station beacon. When we leave, it plays our "station closed" message. Seven seconds. That is all it holds.', emo: 'neutral', pose: 'point' },
              { set: { knowBeacon: true } },
            ],
          },
          {
            if: (f) => f.lantern1 || f.hasRelayCore,
            text: 'I need the code for the comm array cabinet.',
            then: [
              { who: 'rourke', text: 'We have only 40% power. All of it goes to the Rift shield. The array stays off.', emo: 'neutral', pose: 'gesture' },
              { who: 'rourke', text: 'Give me full power that is safe, and I will think again. But nobody can do that.', emo: 'smirk', pose: 'arms' },
              { set: { askedArray: true } },
            ],
          },
        ],
      },
      { set: { metRourke: true } },
    ],
  },
  {
    // Bella told the player about the array, or Dosh gave them the relay core, after they met Rourke: they can ask now.
    id: 'rourke-array',
    when: (f, d) => (f.lantern1 || f.hasRelayCore) && !f.askedArray && !f.rourkeApproved && !d.coolingRerouted,
    steps: [
      { if: (f) => f.lantern1, who: 'you', text: 'Bella needs the comm array.' },
      { if: (f) => !f.lantern1, who: 'you', text: 'Dosh gave me a relay core for the comm array. The cabinet needs your code.' },
      { who: 'rourke', text: 'We have only 40% power. All of it goes to the Rift shield. The array stays off.', emo: 'neutral', pose: 'gesture' },
      { who: 'rourke', text: 'Give me full power that is safe, and I will think again. But nobody can do that.', emo: 'smirk', pose: 'arms' },
      { set: { askedArray: true } },
    ],
  },
  {
    // For a player who met her before she talked about the beacon.
    id: 'rourke-beacon',
    when: (f) => f.metRourke && !f.knowBeacon,
    steps: [
      { who: 'rourke', text: 'If you are still here when we leave: do not touch the station beacon, next to the console.', emo: 'frown', pose: 'point' },
      { who: 'rourke', text: 'It plays our "station closed" message. Seven seconds. That is all it holds.', emo: 'neutral', pose: 'arms' },
      { set: { knowBeacon: true } },
    ],
  },
  {
    id: 'rourke-idle-power',
    repeat: true,
    when: (f, d) => f.askedArray && !d.coolingRerouted && !f.rourkeApproved,
    steps: [{ who: 'rourke', text: 'Safe full power first. Then we talk about the array.', emo: 'neutral', pose: 'arms' }],
  },
  {
    id: 'rourke-idle-code',
    repeat: true,
    when: (f) => f.rourkeApproved && !f.commsRepaired,
    steps: [{ who: 'rourke', text: 'The code is 4-1-1-2. The cabinet is at the foot of the tower. Go.', emo: 'neutral', pose: 'arms' }],
  },
  {
    id: 'rourke-idle-governor',
    repeat: true,
    when: (f) => f.governorCell !== 'none',
    steps: [{ who: 'rourke', text: "Okafor's Keeper, on my console. I said no to it four years ago. I am glad somebody did not listen.", emo: 'sad', pose: 'arms' }],
  },
  {
    id: 'rourke-idle-backup',
    repeat: true,
    when: (f) => f.hasTorqueKey && !f.generatorRepaired,
    steps: [{ who: 'rourke', text: 'Bella says you want to stop the generator. If you touch that backup switch, you have one minute. I will be watching.', emo: 'frown', pose: 'arms' }],
  },
  {
    id: 'rourke-idle',
    repeat: true,
    when: () => true,
    steps: [{ who: 'rourke', text: 'Bella has the shield tonight. Again. Somebody should make her sleep.', emo: 'sad', pose: 'arms' }],
  },
];

export function pickFrom(list: Conversation[], f: Readonly<Facts>, d: Derived, done: Set<string>): Conversation {
  for (const c of list) {
    if (!c.repeat && done.has(c.id)) continue;
    if (c.when(f, d)) return c;
  }
  return list[list.length - 1];
}
