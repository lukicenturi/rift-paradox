/**
 * Bella's conversations. The first conversation in this list whose condition is true plays.
 * Keep the English simple: short sentences and common words. Many players do not speak English as a first language.
 * Each important conversation ends with a clear next step (what, where, and in which time).
 */
import type { Conversation, Step } from './Dialogue';
import type { Facts } from '../state/WorldState';
import type { Derived } from '../state/Causality';
import { RESONANCE } from '../state/glyphs';

/** The torque key and the plan, after the player tells her the fault (M2). */
const KEY_HANDOVER: Step[] = [
  { who: 'bella', text: 'Here. My torque key. It opens the bolts on the coupler.', emo: 'smirk', pose: 'point' },
  { set: { hasTorqueKey: true } },
  { who: 'bella', text: 'But the coupler only turns when the generator stops. And when it stops, the shield runs on its backup cells. For one minute.', emo: 'frown', pose: 'gesture' },
  { who: 'bella', text: 'So: switch the shield to its backup cells. The switch is on the shield console, in the control room. Then you have one minute.', emo: 'neutral', pose: 'point' },
  { who: 'bella', text: 'Stop the generator, turn the coupler, start it again. West door of the main hall. Alone, I am too slow. Maybe you are not.', emo: 'neutral', pose: 'point' },
  { who: 'bella', text: 'If it works, I can finish my own project too. I will be in my workshop.', emo: 'smile', pose: 'idle' },
];

export const BELLA_CONVERSATIONS: Conversation[] = [
  {
    // Act IV: she knows something is wrong. How much of the truth does the agent tell her?
    id: 'confront',
    when: (f) => f.readAnalysis && !f.bellaKnows,
    steps: [
      { if: (_f, d) => d.lanternTuned, who: 'bella', text: "Don't look at me like that. I saw the numbers too.", emo: 'frown', pose: 'arms' },
      { if: (_f, d) => d.lanternTuned, who: 'bella', text: 'I did a small test with the Lantern. The Rift grew by 12%. You knew it would.', emo: 'frown', pose: 'arms' },
      { if: (_f, d) => !d.lanternTuned, who: 'bella', text: 'You come and go like a ghost. And you look at me like I am already dead.', emo: 'frown', pose: 'arms' },
      { who: 'bella', text: 'So tell me. Where are you really from?', emo: 'neutral', pose: 'arms' },
      {
        choice: [
          {
            text: 'Tell her everything.',
            then: [
              { who: 'you', text: 'From the future. From Kesh, a world very far away. On the last night, the Rift tears, and 300 years later it eats my world.' },
              { if: (_f, d) => d.lanternTuned, who: 'you', text: 'Your message tears it open even faster. It reaches 3 worlds. Tessaly is one of them.' },
              { if: (_f, d) => d.lanternTuned, who: 'bella', text: '...Tessaly. Elias.', emo: 'sad', pose: 'hug', cue: 'sad' },
              { if: (_f, d) => d.lanternTuned, who: 'bella', text: 'So my message, to save my brother, kills him.', emo: 'sad', pose: 'hug' },
              { if: (_f, d) => d.lanternTuned, who: 'bella', text: 'Then I do not send it. Not tonight. Not until somebody can hold the Rift.', emo: 'frown', pose: 'arms' },
              { if: (_f, d) => !d.lanternTuned, who: 'you', text: 'In my history you hold the shield alone, and you are 1 second late. Your last words go into the Rift.' },
              { if: (_f, d) => !d.lanternTuned, who: 'bella', text: '...So it is my chair after all. And you kept the symbol from me because of that.', emo: 'sad', pose: 'arms' },
              { if: (_f, d) => !d.lanternTuned, who: 'bella', text: 'I understand. I still hate it.', emo: 'frown', pose: 'arms' },
              { set: { toldTruth: true, bellaHolds: true } },
            ],
          },
          {
            text: 'Tell her only about my world.',
            then: [
              { who: 'you', text: 'From very far away. Something bad happens here on the last night. It hurts another world. My world.' },
              { who: 'bella', text: 'One world that I never saw. Not mine, and not Elias\'s.', emo: 'sad', pose: 'arms' },
              { if: (_f, d) => d.lanternTuned, who: 'bella', text: "I am sorry. I waited four months for tonight. I send it.", emo: 'sad', pose: 'idle' },
            ],
          },
        ],
      },
      { who: 'bella', text: 'Dosh once built a machine for the Rift. A "Keeper". It holds the shield with no person. Rourke said no to it. Ask him. He is in the hangar.', emo: 'neutral', pose: 'point' },
      { who: 'bella', text: 'Whatever you do next... do it like Elias can hear you.', emo: 'sad', pose: 'idle' },
      { set: { bellaKnows: true, knowGovernor: true } },
    ],
  },
  {
    // The orphan signal. Bella decides herself whether she hears it: she trusts the agent less after a lie or a silence.
    id: 'reply',
    when: (f) => f.bellaKnows && f.replyRecorded && !f.replyHeard && !f.replyRefused,
    steps: [
      { who: 'you', text: 'In the future, the Rift kept a message. From Elias. An answer to yours. Do you want to hear it?' },
      { who: 'bella', text: '...An answer. To a message that I have not sent.', emo: 'surprise', pose: 'arms' },
      { if: (f) => f.keptQuiet || f.keptSymbol || !f.toldTruth, who: 'bella', text: 'No. Not from a future that may never happen. Not from you.', emo: 'frown', pose: 'arms' },
      { if: (f) => f.keptQuiet || f.keptSymbol || !f.toldTruth, who: 'bella', text: 'If he says it, I want to hear it from him.', emo: 'sad', pose: 'idle' },
      { if: (f) => f.keptQuiet || f.keptSymbol || !f.toldTruth, set: { replyRefused: true } },
      { if: (f) => !(f.keptQuiet || f.keptSymbol || !f.toldTruth), who: 'bella', text: '...Play it.', emo: 'sad', pose: 'hug' },
      { if: (f) => !(f.keptQuiet || f.keptSymbol || !f.toldTruth), who: 'you', text: '(The tracker plays it. A man\'s voice: "Bella. I got it. Come home.")' },
      { if: (f) => !(f.keptQuiet || f.keptSymbol || !f.toldTruth), who: 'bella', text: '...', emo: 'sad', pose: 'hug', cue: 'hope' },
      { if: (f) => !(f.keptQuiet || f.keptSymbol || !f.toldTruth), who: 'bella', text: 'He says come home. To a message I never sent. Ha. That is so like him.', emo: 'smile', pose: 'hug' },
      { if: (f) => !(f.keptQuiet || f.keptSymbol || !f.toldTruth), set: { replyHeard: true } },
    ],
  },
  {
    // Her Lantern core for the Keeper. If she takes it, the Wren keeps its main cell and can take her to Tessaly.
    id: 'core',
    repeat: true,
    when: (f) => f.bellaKnows && f.hasGovernor && f.governorCalibrated && f.governorCell === 'none' && f.carriedCell === 'none',
    steps: [
      { if: (f) => !f.toldTruth && !f.coreTalked && !f.keptSymbol, who: 'bella', text: 'Dosh told me the rest. My message reaches Tessaly too. You told me only a part of it.', emo: 'frown', pose: 'arms' },
      { if: (f) => !f.toldTruth && !f.coreTalked && !f.keptSymbol, who: 'bella', text: 'You decided what I could carry. Do not do that again.', emo: 'frown', pose: 'arms' },
      { if: (f) => !f.coreTalked, set: { coreTalked: true, bellaHolds: true } },
      { who: 'bella', text: 'The Keeper needs a strong cell. My Lantern has one. You want to ask. So ask.', emo: 'sad', pose: 'arms' },
      { if: (f) => f.keptSymbol, who: 'bella', text: 'Without the symbol, my Lantern is only a warm stone anyway.', emo: 'smirk', pose: 'arms' },
      { if: (f) => !f.keptSymbol, who: 'bella', text: 'If you take the core, the Lantern never sends my message. But the Wren keeps its big cell. It can take me to Tessaly, to say it to his face.', emo: 'neutral', pose: 'gesture' },
      {
        choice: [
          {
            text: "(Ask for the Lantern's core.)",
            then: [
              { if: (f) => f.replyHeard, who: 'bella', text: 'Take it. I heard him already. Now I can say it to his face.', emo: 'smile', pose: 'point' },
              { if: (f) => !f.replyHeard, who: 'bella', text: 'Four months I wrote three sentences. Now I have to say them to his face. Like an adult. ...Take it.', emo: 'sad', pose: 'hug' },
              { who: 'bella', text: 'Careful, it is hot. Put the Keeper on the shield console, in the control room.', emo: 'neutral', pose: 'point' },
              { set: { carriedCell: 'lantern' } },
            ],
          },
          { text: '(Not now.)', then: [{ who: 'bella', text: 'Okay. It will be here. I will be here too. That is the problem.', emo: 'smirk', pose: 'idle' }] },
        ],
      },
    ],
  },
  {
    // The chair: after the Keeper is on the console. She offers it only if she still believes that she owes it.
    id: 'chair-bella',
    when: (f) => f.governorCell !== 'none' && !f.chairTalkBella,
    steps: [
      { who: 'bella', text: 'So. The Keeper is on the console. And somebody holds its lever while the station falls.', emo: 'neutral', pose: 'arms' },
      { if: (f) => !(f.letterTalk && f.replyHeard), who: 'bella', text: 'It was always my chair. I asked Rourke for it, months ago. Let me have it.', emo: 'frown', pose: 'arms' },
      { if: (f) => !(f.letterTalk && f.replyHeard), who: 'bella', text: 'Dad died here because of me. This is something that I can give back.', emo: 'sad', pose: 'arms', cue: 'sad' },
      { if: (f) => f.letterTalk && f.replyHeard, who: 'bella', text: 'I thought I had to stay. I thought it was my debt. Now I know it was not.', emo: 'sad', pose: 'hug' },
      { if: (f) => f.letterTalk && f.replyHeard, who: 'bella', text: 'I want to go home. I want to see his face. ...Is that terrible?', emo: 'sad', pose: 'hug', cue: 'hope' },
      { who: 'bella', text: 'And you. You have a home too. Somebody is waiting for you.', emo: 'raise', pose: 'arms' },
      {
        choice: [
          {
            if: (f) => f.sawOldLander,
            text: 'Not any more. Not in any history.',
            then: [{ who: 'bella', text: '...Then we are both strangers here. I am sorry.', emo: 'sad', pose: 'hug' }],
          },
          { text: 'I know.', then: [{ who: 'bella', text: 'Then do not throw that away for us. Promise me you will think.', emo: 'sad', pose: 'arms' }] },
        ],
      },
      { who: 'bella', text: 'Go to the chair when you are ready. We decide there. Together.', emo: 'neutral', pose: 'point' },
      { set: { chairTalkBella: true } },
    ],
  },
  {
    id: 'meet',
    when: (f) => !f.metBella && !f.recyclerFixed,
    steps: [
      { who: 'bella', text: 'Come on. One more day... Dosh, look at these leaves. Brown at the edges again... oh.', emo: 'surprise', pose: 'work' },
      { who: 'bella', text: "You're not Dosh.", emo: 'raise', pose: 'idle' },
      { who: 'bella', text: 'Who let you in? Never mind. The door has been broken since spring.', emo: 'neutral', pose: 'hips' },
      {
        choice: [
          { text: 'Who are you?', then: [{ who: 'bella', text: 'Bella Venn. The engineer. I fix everything here.', emo: 'smirk', pose: 'gesture' }] },
          {
            text: 'What are you doing?',
            then: [{ who: 'bella', text: 'I check my tree. The air machine behind it keeps it alive. But the storms filled its rotor with sand.', emo: 'neutral', pose: 'gesture' }],
          },
        ],
      },
      { who: 'bella', text: 'That tree is from Dad. He brought the seed from Tessaly when he came here.', emo: 'sad', pose: 'idle' },
      { who: 'bella', text: 'If the air stops, the tree dies. It is the last thing he gave me.', emo: 'sad', pose: 'arms' },
      { who: 'bella', text: 'The rotor is jammed. Somebody must hold it free, and somebody must pull the breaker at the same moment. A job for two people.', emo: 'neutral', pose: 'work' },
      { who: 'bella', text: 'But the tree can wait a day. The generator cannot.', emo: 'frown', pose: 'arms' },
      { set: { metBella: true } },
      {
        choice: [
          { text: 'What is wrong with the generator?', then: [] },
          {
            text: 'Why tell me?',
            then: [{ who: 'bella', text: 'Because you are here, and you are not packing a box. Everybody else is. The station closes in nine days.', emo: 'smirk', pose: 'hips' }],
          },
        ],
      },
      { who: 'bella', text: 'It runs at only 40%, and it shakes. A little more every day. I check it every night. I cannot find why.', emo: 'frown', pose: 'gesture' },
      { who: 'bella', text: 'It powers the shield over the Rift. That is a tear in space, under this station. Without the shield, the Rift grows.', emo: 'sad', pose: 'arms', cue: 'dread' },
      { who: 'bella', text: 'In nine days we close the station. On the last night, we bring the station down on top of the Rift. The fall seals it.', emo: 'neutral', pose: 'gesture' },
      { who: 'bella', text: 'The shield must hold until the very end. At 40%, the generator will not last that long.', emo: 'frown', pose: 'arms' },
      { who: 'bella', text: 'If you know machines, look at it. West door of the main hall. If you do not, stay out of my way.', emo: 'smirk', pose: 'point' },
    ],
  },
  {
    // M2: the player read the dead generator in 2914, so they know the fault. Tell her, or keep the Office's rule.
    id: 'fault',
    when: (f) => f.metBella && f.readGeneratorLog && !f.hasTorqueKey && !f.keptQuiet && !f.generatorRepaired,
    steps: [
      { who: 'bella', text: 'You looked at my generator. I can see it on your face. You found something.', emo: 'raise', pose: 'arms' },
      { who: 'you', text: '(My office has one rule: change nothing. If I tell her, I change her history.)' },
      {
        choice: [
          {
            text: 'The coupler is upside down.',
            then: [
              { who: 'bella', text: '...Upside down. Nobody checks that, because nobody puts it on wrong.', emo: 'surprise', pose: 'gesture' },
              { who: 'bella', text: 'Nobody knows that. Not even me. How do YOU know?', emo: 'raise', pose: 'hips' },
              { who: 'you', text: '(The office is not here. Kesh has 30 days.) I just know.' },
              { who: 'bella', text: 'Fine. Keep your secret. You are right, and that is enough for me today.', emo: 'smirk', pose: 'arms' },
              { set: { toldFault: true } },
              ...KEY_HANDOVER,
            ],
          },
          {
            text: '(Say nothing.)',
            then: [
              { who: 'you', text: '(Maybe she finds it herself. Then it is her change, not mine.)' },
              { who: 'bella', text: 'Nothing? Okay. I will look again tonight, after my shift.', emo: 'frown', pose: 'arms' },
              { set: { keptQuiet: true } },
            ],
          },
        ],
      },
    ],
  },
  {
    // Only after the player saw the blocked doors in 2914 (so that the change can be seen).
    id: 'fan-ask',
    when: (f) => f.hasTorqueKey && f.seenFallenDome && !f.fanAsked && !f.recyclerFixed,
    steps: [
      { who: 'bella', text: 'Can you help me now? My tree looks worse today. More leaves are brown.', emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'bella', text: 'The air machine. I tried alone again. I cannot hold the rotor and pull the breaker at the same time.', emo: 'frown', pose: 'gesture' },
      { who: 'bella', text: 'I hold the rotor with the bar. You pull the red handle on the wall, at the left of the machine, when I shout "now". Not before.', emo: 'neutral', pose: 'point' },
      { who: 'bella', text: 'Meet me at the air machine, in the main hall.', emo: 'neutral', pose: 'point' },
      { set: { fanAsked: true } },
    ],
  },
  {
    id: 'after-fan',
    when: (f) => f.recyclerFixed,
    steps: [
      { who: 'bella', text: 'Thank you. That machine needs four hands, and this station gives me two.', emo: 'smirk', pose: 'hips' },
      { who: 'bella', text: 'Why do you care about my tree? You do not even know me.', emo: 'raise', pose: 'arms' },
      {
        choice: [
          { text: 'It is a good tree.', then: [{ who: 'bella', text: 'It is. Dad had good taste in trees. Terrible taste in jokes.', emo: 'smile', pose: 'arms' }] },
          {
            text: 'I think it matters. More than you know.',
            then: [{ who: 'bella', text: 'You talk like a fortune teller. Okay. I will keep it alive, fortune teller.', emo: 'raise', pose: 'gesture' }],
          },
        ],
      },
      { who: 'bella', text: "Dad's tree will live now. One day it will be big enough to hold up the roof. Ha.", emo: 'smile', pose: 'idle' },
    ],
  },
  {
    id: 'lantern1',
    when: (f, d) => d.coolingRerouted && !f.lantern1,
    steps: [
      { who: 'bella', text: 'Full power. And the cooling works. Nothing is on fire!', emo: 'surprise', pose: 'gesture' },
      { who: 'bella', text: 'I think this is because of you. Thank you.', emo: 'smile', pose: 'hips' },
      { who: 'bella', text: 'Now my project can work. This is the Lantern. A transmitter. I can send a message tonight.', emo: 'smile', pose: 'point' },
      { who: 'you', text: 'A message to who?' },
      { who: 'bella', text: '...My brother. Elias. He lives on Tessaly, another planet.', emo: 'sad', pose: 'arms' },
      { who: 'bella', text: 'We have not talked for six years. Not since our dad died.', emo: 'sad', pose: 'arms', cue: 'sad' },
      {
        choice: [
          {
            text: 'What happened?',
            then: [
              { who: 'bella', text: 'Dad got sick. Elias wanted to bring him home. I said: no, the hospital out here is better.', emo: 'sad', pose: 'arms' },
              { who: 'bella', text: 'I said it like I was sure. I was not sure. Dad died out here.', emo: 'sad', pose: 'idle', cue: 'sad' },
            ],
          },
          {
            text: "You don't have to tell me.",
            then: [
              { who: 'bella', text: '...Thank you.', emo: 'sad', pose: 'idle' },
              { who: 'bella', text: 'Elias blames me for our dad. I blame me too. We agree on that.', emo: 'smirk', pose: 'arms' },
            ],
          },
        ],
      },
      { who: 'bella', text: 'But there is a problem. The Lantern has three rings. Each ring needs the right symbol.', emo: 'frown', pose: 'gesture' },
      { who: 'bella', text: "Ring 1 is easy. Ring 2 needs the Rift's own symbol. Nobody knows it.", emo: 'neutral', pose: 'gesture' },
      { who: 'bella', text: 'My survey machine, there on the wall, listens to the Rift. The Rift is loud, but almost all of it is noise.', emo: 'neutral', pose: 'point' },
      { who: 'bella', text: 'Under the noise there is one steady symbol. The machine adds the data together, year after year. The noise cancels itself out, a little. The symbol does not.', emo: 'neutral', pose: 'gesture' },
      { who: 'bella', text: 'Five years so far. Still only noise. Maybe it needs ten years. Maybe a thousand. Nobody knows.', emo: 'sad', pose: 'arms' },
      { who: 'bella', text: 'And in nine days we all leave. So no ring 2. Not from this machine.', emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'bella', text: 'I will not switch it off when we go. It costs nothing to let it listen.', emo: 'smirk', pose: 'idle' },
      { who: 'you', text: '(If nobody switches it off... in my time, it has listened for 300 years.)' },
      { who: 'bella', text: "Ring 3 needs Tessaly's address. It is in the comm array. But the comm array is broken.", emo: 'sad', pose: 'arms' },
      { if: (f) => !f.metDosh, who: 'bella', text: 'Dosh can fix the comm array. He is in the hangar: go outside, then north-east. He is grumpy. Be nice.', emo: 'smirk', pose: 'point' },
      { if: (f) => f.metDosh && !f.hasRelayCore, who: 'bella', text: 'You met Dosh already? Then you know he is grumpy. He has a new relay core for the comm array. Ask him.', emo: 'smirk', pose: 'point' },
      { if: (f) => f.hasRelayCore, who: 'bella', text: 'Wait. Is that a relay core in your pocket? Dosh gave you that? Then the array only needs the cabinet code. Rourke has it.', emo: 'surprise', pose: 'point' },
      { set: { lantern1: true } },
    ],
  },
  {
    id: 'remains-talk',
    when: (f) => f.seenBellaRemains && !f.remainsTalk && f.lantern1 && !f.bellaKnows,
    steps: [
      { who: 'bella', text: 'Why do you look at me like that? Like you are at a funeral.', emo: 'raise', pose: 'arms' },
      {
        choice: [
          { text: '(Say nothing.)', then: [{ who: 'bella', text: 'Okay. Keep your secrets. Everybody here has some.', emo: 'neutral', pose: 'arms' }] },
          {
            text: 'Promise me you will not sit at that console alone.',
            then: [
              { who: 'bella', text: '...That is a strange thing to ask.', emo: 'sad', pose: 'arms' },
              { who: 'bella', text: 'Somebody has to sit there. Tonight, it is me. Most nights, it is me.', emo: 'sad', pose: 'idle' },
            ],
          },
        ],
      },
      { set: { remainsTalk: true } },
    ],
  },
  {
    id: 'letter',
    when: (f) => f.commsRepaired && f.lantern1 && !f.letterTalk,
    steps: [
      { who: 'bella', text: 'The comm array works again! And it had six years of old messages inside.', emo: 'neutral', pose: 'arms' },
      { who: 'bella', text: 'One message is from Dad. He sent it the week he died. It waited six years in the broken relay, a few meters from my bed.', emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'bella', text: '"Bella. I chose the treatment. I chose to stay here. You did not make that choice for me. Take care of yourself. Dad."', emo: 'sad', pose: 'hug' },
      { who: 'bella', text: 'He wrote "I chose" two times. He knew I would argue.', emo: 'smile', pose: 'hug' },
      {
        choice: [
          { text: '(Stay quiet.)', then: [{ who: 'bella', text: '...Yeah.', emo: 'sad', pose: 'idle' }] },
          {
            text: 'What will you tell Elias now?',
            then: [{ who: 'bella', text: 'The truth. It was not his fault, and not mine. And I am sorry.', emo: 'sad', pose: 'idle' }],
          },
        ],
      },
      { who: 'bella', text: "Now ring 3. Tessaly's address is on the comms desk in the hangar. Go and read it.", emo: 'neutral', pose: 'point' },
      { who: 'bella', text: "Ring 2 is still a problem. My survey machine has five years of the Rift, and five years is only noise.", emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'bella', text: 'It needs more years than anybody here has. ...Why are you smiling?', emo: 'raise', pose: 'arms' },
      { who: 'you', text: '(Elias. Her brother. ...The voice on the beacon in my time. I think I know whose voice it is.)' },
      { set: { letterTalk: true } },
    ],
  },
  {
    // M3: the player knows the Rift's symbol. Give it to her (she sends tonight), or say it was not found.
    id: 'symbol-ask',
    when: (f, d) => f.letterTalk && f.knowResonance && !d.lanternTuned && !f.gaveSymbol && !f.keptSymbol && !d.lanternCoreRemoved,
    steps: [
      { who: 'bella', text: 'You went somewhere again. You always come back with that face.', emo: 'raise', pose: 'arms' },
      { who: 'bella', text: "Did you find it? The Rift's symbol?", emo: 'neutral', pose: 'arms' },
      { who: 'you', text: '(The poster in the control room: a big transmitter can open the Rift wide. If I give it to her, she sends her message tonight.)' },
      {
        choice: [
          {
            text: 'Yes. Here it is.',
            then: [
              { who: 'you', text: '(I need to know what her message does. The machine that Agent 6 left in my time will show me.)' },
              { who: 'bella', text: '...That one? It looks so ordinary.', emo: 'surprise', pose: 'gesture' },
              { set: { ring2: RESONANCE, gaveSymbol: true } },
              { who: 'bella', text: 'There. Ring 2 is set. Now the Lantern only needs ring 3.', emo: 'smile', pose: 'point' },
            ],
          },
          {
            text: 'No. I did not find it.',
            then: [
              { who: 'bella', text: 'You are a bad liar. You had it. I can see that you had it.', emo: 'frown', pose: 'arms' },
              { who: 'bella', text: 'That was my only way to him.', emo: 'sad', pose: 'arms', cue: 'sad' },
              { who: 'bella', text: 'Fine. Keep it. I will not beg.', emo: 'frown', pose: 'idle' },
              { set: { keptSymbol: true } },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'lantern2',
    when: (f, d) => f.lantern1 && d.lanternTuned && !d.lanternCoreRemoved && !f.lantern2,
    steps: [
      { who: 'bella', text: 'The rings are locked. The Lantern can find Tessaly now!', emo: 'surprise', pose: 'gesture', cue: 'hope' },
      { who: 'bella', text: 'How did you know the Rift symbol? We tried for five years.', emo: 'raise', pose: 'arms' },
      { if: (f) => f.gaveSymbol, who: 'you', text: 'Somebody kept measuring. For a very long time.' },
      { who: 'bella', text: "That is a strange answer. I will not ask more.", emo: 'smirk', pose: 'hips' },
      { who: 'bella', text: 'The message is only three sentences. I wrote it again and again, for four months.', emo: 'smirk', pose: 'arms' },
      {
        choice: [
          {
            text: '(Stay with her.)',
            then: [
              { who: 'bella', text: '...', emo: 'neutral', pose: 'idle' },
              { who: 'bella', text: 'Thanks. For being quiet.', emo: 'smile', pose: 'idle' },
            ],
          },
          {
            text: 'What does it say?',
            then: [{ who: 'bella', text: 'It says "I am sorry". The other two sentences try to hide that.', emo: 'smirk', pose: 'gesture' }],
          },
        ],
      },
      { who: 'bella', text: 'I will send it tonight. Before I get scared.', emo: 'smile', pose: 'idle' },
      { who: 'you', text: '(Tonight. What does her message do? The machine that Agent 6 left in my time shows the future of this history. I must read it.)' },
      { set: { lantern2: true } },
    ],
  },
  {
    // After the generator: by now she has seen the player appear and disappear more than once.
    id: 'ride',
    when: (f) => f.talkedGenerator && !f.rideTalk,
    steps: [
      { who: 'bella', text: 'Can I ask about the thing in your hand? It hums at the same note as the Rift.', emo: 'raise', pose: 'arms' },
      { who: 'you', text: 'It is a signal tracker. That is all it does.' },
      { who: 'bella', text: 'No. I watched you. You appear. You disappear. And every time, that thing gets warm.', emo: 'neutral', pose: 'hips' },
      { who: 'bella', text: 'Signals go into the Rift here and come out somewhere else. Some come out early. Our test pulses came back 3 days before we sent them.', emo: 'neutral', pose: 'gesture' },
      { who: 'bella', text: "So I think you are not walking in. You are riding a signal through the Rift. Like a message.", emo: 'smirk', pose: 'point' },
      {
        choice: [
          { text: 'That sounds impossible.', then: [{ who: 'bella', text: 'So do you. And here you are, eating my biscuits.', emo: 'smirk', pose: 'arms' }] },
          {
            text: 'Which signal am I riding?',
            then: [
              { who: 'bella', text: 'Something on this station shouts into the Rift, very loud. Your tracker follows the shout.', emo: 'neutral', pose: 'gesture' },
              { who: 'bella', text: 'The Rift joins years, not places. So you always come out right here. Just... not right now.', emo: 'raise', pose: 'gesture' },
            ],
          },
        ],
      },
      { who: 'bella', text: 'Can I take it apart? ...No? Fine. Engineers never get the good toys.', emo: 'smile', pose: 'idle' },
      { set: { rideTalk: true } },
    ],
  },
  {
    id: 'generator',
    when: (f, d) => f.generatorRepaired && !f.talkedGenerator && !d.coolingRerouted,
    steps: [
      { who: 'bella', text: 'The lights went out. Then they came back BRIGHTER. Did you stop the generator?!', emo: 'surprise', pose: 'gesture' },
      { who: 'bella', text: 'With the shield on one minute of backup? For two years, I never dared to stop it.', emo: 'frown', pose: 'hips' },
      { if: (f) => f.toldFault, who: 'bella', text: 'Stop, turn, start, all in one minute. I said I was too slow. You were not.', emo: 'raise', pose: 'arms' },
      {
        choice: [
          { text: 'It was close.', then: [{ who: 'bella', text: 'Close is good. Close means it worked.', emo: 'smirk', pose: 'hips' }] },
          { text: "You're welcome.", then: [{ who: 'bella', text: "I didn't say thank you yet. But... thank you.", emo: 'smirk', pose: 'arms' }] },
        ],
      },
      { if: (f) => f.keptQuiet, who: 'bella', text: 'Dosh says that you knew the fault. You knew, and you watched me look for it for hours.', emo: 'frown', pose: 'arms' },
      { if: (f) => f.keptQuiet, who: 'bella', text: 'I do not know what you are. But next time, tell me.', emo: 'frown', pose: 'arms' },
      { who: 'bella', text: 'But full power makes a lot of heat. More than this station ever had. I hope the cooling can take it.', emo: 'neutral', pose: 'point' },
      { who: 'bella', text: 'See you tonight. My shift at the shield starts at midnight.', emo: 'smile', pose: 'idle' },
      { set: { talkedGenerator: true } },
    ],
  },
  {
    id: 'cooling',
    when: (f, d) => (f.seenFlood || f.seenFire) && !d.coolingRerouted && !f.talkedCooling,
    steps: [
      { who: 'bella', text: 'Your face looks bad. What happened?', emo: 'raise', pose: 'arms' },
      { if: (f) => f.seenFlood, who: 'you', text: 'I saw water. A lot of water, in the pump room. Where does the heat go at full power?' },
      { if: (f) => !f.seenFlood, who: 'you', text: 'I saw a fire, in the generator room. Where does the heat go at full power?' },
      { who: 'bella', text: 'There are two pipes in the pump room. Pipe B sends the heat to the ice tank. It is too small for full power.', emo: 'neutral', pose: 'gesture' },
      { who: 'bella', text: 'Pipe A sends the heat outside, to the radiator. But the radiator shutters are closed. Since the dust storm.', emo: 'neutral', pose: 'point' },
      { who: 'bella', text: 'So: open valve A, close valve B. Then go outside and open the shutters. They are on the outside wall of the pump room.', emo: 'neutral', pose: 'point' },
      { set: { talkedCooling: true } },
    ],
  },
  {
    id: 'ask-work',
    when: (f) => f.hasTorqueKey && !f.askedWork,
    steps: [
      { who: 'bella', text: 'You are still here. Okay.', emo: 'raise', pose: 'idle' },
      {
        choice: [
          {
            text: 'What is the Rift?',
            then: [
              { who: 'bella', text: 'Under the station there is a rift. A tear in space, maybe in time too. Nobody made it. We just found it.', emo: 'neutral', pose: 'gesture' },
              { who: 'bella', text: 'A signal goes in here and comes out very far away. Very fast. That is why the station is here.', emo: 'smile', pose: 'gesture' },
              { who: 'you', text: 'Is it dangerous?' },
              { who: 'bella', text: 'Yes, if you give it energy. Then it grows. A shield in the control room keeps it small.', emo: 'neutral', pose: 'point' },
              { who: 'bella', text: 'But the Rift surges all the time, with no pattern. Somebody must push the shield back at every surge, by hand.', emo: 'neutral', pose: 'gesture' },
              { who: 'bella', text: 'Somebody must sit at the shield every night. Tonight it is me. Most nights it is me.', emo: 'smirk', pose: 'arms' },
            ],
          },
          {
            text: 'Why do you stay here?',
            then: [
              { who: 'bella', text: 'The station closes in nine days. Everybody is packing.', emo: 'neutral', pose: 'idle' },
              { who: 'bella', text: 'I want to finish some things first. Some of them are machines.', emo: 'sad', pose: 'arms' },
            ],
          },
        ],
      },
      { if: (f) => !f.generatorRepaired, who: 'bella', text: 'Now, the generator. West door of the main hall. Fix it, and I can finish my project.', emo: 'smirk', pose: 'work' },
      { if: (f, d) => f.generatorRepaired && !d.coolingRerouted, who: 'bella', text: 'The generator runs at full power now. Thanks to you. Now the heat worries me.', emo: 'neutral', pose: 'work' },
      { set: { askedWork: true } },
    ],
  },
  // ---------- Idle talk (repeatable). Each line tells the player the next step. ----------
  {
    id: 'idle-breaker',
    repeat: true,
    when: (f) => f.fanAsked && !f.recyclerFixed,
    steps: [{ who: 'bella', text: 'The red handle, on the wall at the left of the machine. Wait for my "now", then pull. I need both hands for the rotor.', emo: 'frown', pose: 'work' }],
  },
  {
    id: 'idle-search',
    repeat: true,
    when: (f) => f.keptQuiet && !f.hasTorqueKey && !f.generatorRepaired,
    steps: [{ who: 'bella', text: 'I still cannot find why it shakes. Dosh will look at it too. Go and bother him, not me.', emo: 'frown', pose: 'work' }],
  },
  {
    id: 'idle-generator',
    repeat: true,
    when: (f) => f.hasTorqueKey && !f.generatorRepaired,
    steps: [
      {
        who: 'bella',
        text: 'The coupler only turns when the generator stops. Put the shield on its backup cells first, in the control room. Then you have one minute.',
        emo: 'neutral',
        pose: 'work',
      },
    ],
  },
  {
    id: 'idle-check',
    repeat: true,
    when: (f, d) => f.generatorRepaired && !d.coolingRerouted && !f.seenFlood && !f.seenFire,
    steps: [{ who: 'bella', text: 'Full power is good. But I worry about the cooling. All that heat has to go somewhere.', emo: 'neutral', pose: 'work' }],
  },
  {
    id: 'idle-cooling',
    repeat: true,
    when: (f, d) => f.generatorRepaired && !d.coolingRerouted,
    steps: [{ who: 'bella', text: 'Pump room, east door. Open valve A, close valve B. Then open the radiator shutters outside.', emo: 'neutral', pose: 'work' }],
  },
  {
    id: 'idle-dosh',
    repeat: true,
    when: (f) => f.lantern1 && !f.commsRepaired,
    steps: [{ who: 'bella', text: 'Dosh is in the hangar. Go outside, then north-east. He can fix the comm array.', emo: 'smirk', pose: 'point' }],
  },
  {
    id: 'idle-rings',
    repeat: true,
    when: (f, d) => f.letterTalk && !d.lanternTuned,
    steps: [
      {
        who: 'bella',
        text: "Ring 3: Tessaly's address, from the comms desk in the hangar. Ring 2: the Rift's symbol. My survey machine needs years and years. Nobody knows how many.",
        emo: 'neutral',
        pose: 'gesture',
      },
    ],
  },
  {
    id: 'idle-gov-lantern',
    repeat: true,
    when: (f) => f.governorCell === 'lantern' || f.carriedCell === 'lantern',
    steps: [{ who: 'bella', text: 'My Lantern is quiet now. It is strange. I can hear the station breathe.', emo: 'sad', pose: 'arms' }],
  },
  {
    id: 'idle-gov-wren',
    repeat: true,
    when: (f) => f.governorCell === 'wren' || f.carriedCell === 'wren',
    steps: [{ who: 'bella', text: 'Dosh gave you his cell? He hums when he lies. He hums a lot today.', emo: 'frown', pose: 'arms' }],
  },
  {
    id: 'idle-lantern',
    repeat: true,
    when: (f) => f.lantern2 && !f.heardRecording,
    steps: [{ who: 'bella', text: 'I send it tonight. Go and do whatever you do. I need to be alone now.', emo: 'smile', pose: 'idle' }],
  },
  {
    id: 'idle-anxious',
    repeat: true,
    when: (f) => f.heardRecording && !f.readAnalysis,
    steps: [{ who: 'bella', text: 'You look at me like I am a ghost. What did you see?', emo: 'raise', pose: 'arms' }],
  },
  {
    id: 'idle-end',
    repeat: true,
    when: (f) => f.bellaKnows,
    steps: [
      {
        who: 'bella',
        text: 'Ask Dosh about his Keeper, in the hangar. It needs a strong cell: his, or my Lantern\'s. Or do whatever it is you came here to do.',
        emo: 'sad',
        pose: 'idle',
      },
    ],
  },
  {
    id: 'idle-default',
    repeat: true,
    when: () => true,
    steps: [{ who: 'bella', text: 'Anything else? I have a long list of broken things.', emo: 'smirk', pose: 'idle' }],
  },
];

export function pickConversation(f: Readonly<Facts>, d: Derived, done: Set<string>): Conversation {
  for (const c of BELLA_CONVERSATIONS) {
    if (!c.repeat && done.has(c.id)) continue;
    if (c.when(f, d)) return c;
  }
  return BELLA_CONVERSATIONS[BELLA_CONVERSATIONS.length - 1];
}

/** Bella's final recording. It exists only in the histories where she survived, and it tells that history. */
export function recording(f: Readonly<Facts>, d: Derived): Step[] {
  const steps: Step[] = [{ who: 'rec', text: 'Recording. Um. I do not know what day it is.' }];
  if (d.governorActive && f.governorCell === 'wren') {
    steps.push(
      { who: 'rec', text: 'I sent the message last night. There was a light, and a hum in my teeth.' },
      { who: 'rec', text: "The Rift grew, like you said. Dosh's Keeper held it. But somebody had to stay and start it by hand." },
      { who: 'rec', text: 'Dosh put us all in the Wren and closed the door from outside. He stayed. He was humming.' },
      { who: 'rec', text: 'Thank you, Dosh. Thank you, stranger. I am a little angry with you both.' },
    );
  } else if (d.governorActive) {
    steps.push(
      { who: 'rec', text: "I did not send the message. My Lantern core is in Dosh's Keeper. It holds the Rift." },
      { who: 'rec', text: 'We all left in the morning. All of us but one. The stranger stayed at the console to start it.' },
      { who: 'rec', text: 'I never learned their name. Rourke cried. Dosh did not talk for a whole day.' },
      { who: 'rec', text: 'I am going to Tessaly. I will say the three sentences to Elias, face to face. For both of us.' },
    );
  } else {
    steps.push(
      { who: 'rec', text: 'I sent the message last night. There was a light, and a hum in my teeth. It did not stop.' },
      { who: 'rec', text: 'One hour later, the Rift started to grow. Too fast. Everybody had to leave at 21:40.' },
      { who: 'rec', text: 'I leave on the Wren with the others. I left the control room open for you, my strange friend. You always come back.' },
    );
  }
  if (d.letterDelivered) steps.push({ who: 'rec', text: 'Dad\'s letter is in my bag. I read it every night. He still says "I chose" two times.' });
  steps.push({ who: 'rec', text: 'Elias, if this reaches you: I meant all three sentences.' }, { set: { heardRecording: true } });
  return steps;
}

/** Short spoken reactions (barks). They do not stop the game. */
export interface Bark {
  id: string;
  text: string;
  once?: boolean;
}

// Before the first talk she is busy with her tree and does not look up: then "You're not Dosh" and "Who let you in?" still fit.
export const ARRIVAL_BARKS_FIRST = ['Hm? Dosh, is that you? One moment.'];
export const ARRIVAL_BARKS = [
  'Did you walk out of the wall? No. I will not ask.',
  'You keep doing that. Appearing.',
  'We have doors, you know. Doors are nice.',
  'Oh good, it is you. My favourite impossible person.',
  'I blinked and you were there. I will stop blinking.',
];
