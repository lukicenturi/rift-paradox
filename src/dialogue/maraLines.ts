/**
 * Mara's conversations. The first conversation in this list whose condition is true plays.
 * Keep the English simple: short sentences and common words. Many players do not speak English as a first language.
 * Each important conversation ends with a clear next step (what, where, and in which time).
 */
import type { Conversation, Step } from './Dialogue';
import type { Facts } from '../state/WorldState';
import type { Derived } from '../state/Causality';

const KEY_HANDOVER: Step[] = [
  // Why the generator matters: it feeds the shield, and the shield must run long after the crew leaves.
  { who: 'mara', text: 'The generator gives the station its power. It runs at only 40% now, and at 40% it shakes itself apart. I give it a few weeks.', emo: 'neutral', pose: 'gesture' },
  { who: 'mara', text: 'It also powers the shield over the Rift. That is a tear in space, under this station. Without the shield, the Rift grows.', emo: 'sad', pose: 'arms', cue: 'dread' },
  { who: 'mara', text: 'The crew leaves soon. The shield must run for years after that. So the generator must run at full power, not at 40%.', emo: 'frown', pose: 'arms' },
  { who: 'mara', text: 'I know the fault. The coupler is on the wrong way. But it only turns when the generator stops, and then the shield runs on backup cells. For one minute.', emo: 'frown', pose: 'gesture' },
  { who: 'mara', text: 'One minute to stop it, turn the coupler, and start it again. Alone, I am too slow. And nobody here dares to try.', emo: 'sad', pose: 'arms' },
  { who: 'mara', text: 'Here. Take my torque key. It opens the bolts on the coupler.', emo: 'smirk', pose: 'point' },
  { set: { hasTorqueKey: true } },
  { who: 'mara', text: 'First put the shield on its backup cells: the switch is on the shield console, in the control room. Then you have one minute in the generator room, the west door of the main hall.', emo: 'neutral', pose: 'point' },
  { who: 'mara', text: 'If it works, I can finish my own project too. I will be in my workshop.', emo: 'smile', pose: 'idle' },
];

export const MARA_CONVERSATIONS: Conversation[] = [
  {
    id: 'confront',
    when: (f) => f.heardRecording && f.readAnalysis && !f.maraKnows,
    steps: [
      { who: 'mara', text: "Don't look at me like that. I saw the numbers too.", emo: 'frown', pose: 'arms' },
      { who: 'mara', text: 'I did a small test with the Lantern. The Rift grew by 12%. You knew it would.', emo: 'frown', pose: 'arms' },
      { who: 'mara', text: 'My real message is much stronger than a test. It can break the Rift open. And then it will not stop.', emo: 'sad', pose: 'arms', cue: 'dread' },
      { who: 'mara', text: 'So tell me. Where are you really from?', emo: 'neutral', pose: 'arms' },
      {
        choice: [
          {
            text: 'From the future. I saw what happens when you send it.',
            then: [
              { who: 'mara', text: '...', emo: 'sad', pose: 'arms' },
              { who: 'mara', text: "And if I don't send it?", emo: 'sad', pose: 'arms' },
              { who: 'you', text: 'Then you stay here. You hold the Rift closed until the station falls. The fall closes it forever.' },
              { who: 'mara', text: 'Okay. That is a very big thing to give to one person. Thanks.', emo: 'frown', pose: 'hips' },
              { who: 'mara', text: "No. Sorry. It's not your fault. You did not make the Rift.", emo: 'sad', pose: 'idle' },
              { who: 'mara', text: 'In your future... does Elias get my message?', emo: 'sad', pose: 'hug' },
              { who: 'you', text: 'He does.' },
              { who: 'mara', text: 'Then I feel a little better.', emo: 'smile', pose: 'hug' },
              { set: { toldTruth: true } },
            ],
          },
          {
            text: "It will be fine. Don't worry.",
            then: [
              { who: 'mara', text: 'You are a bad liar. It is almost sweet.', emo: 'smirk', pose: 'arms' },
              { who: 'mara', text: 'Fine. Keep your secret. If something bad happens, I want to be trying, at least.', emo: 'sad', pose: 'idle' },
            ],
          },
        ],
      },
      { who: 'mara', text: 'Dosh once built a machine for this. A "Keeper". It holds the Rift with no person. Rourke said no to it. Ask him. He is in the hangar.', emo: 'neutral', pose: 'point' },
      { who: 'mara', text: 'Whatever you do next... do it like Elias can hear you.', emo: 'sad', pose: 'idle' },
      { set: { maraKnows: true, knowGovernor: true } },
    ],
  },
  {
    id: 'core',
    repeat: true,
    when: (f) => f.maraKnows && f.hasGovernor && f.governorCalibrated && f.governorCell === 'none' && f.carriedCell !== 'lantern',
    steps: [
      { who: 'mara', text: "Dosh told me about his Keeper. It holds the Rift, so nobody has to stay.", emo: 'neutral', pose: 'arms' },
      { who: 'mara', text: "It needs a power cell that lasts forever. My Lantern has one. You want to ask. So ask.", emo: 'sad', pose: 'arms' },
      {
        choice: [
          {
            text: "(Ask for the Lantern's core.)",
            then: [
              { who: 'mara', text: '...', emo: 'sad', pose: 'hug' },
              { who: 'mara', text: 'Four months I wrote three sentences. Now I have to say them to his face. Like an adult.', emo: 'sad', pose: 'hug' },
              { who: 'mara', text: 'Take it, before I change my mind. Careful, it is hot.', emo: 'smile', pose: 'point' },
              { set: { carriedCell: 'lantern' } },
              { who: 'mara', text: 'Now the Wren can take all of us. Dosh, Rourke, me. Everybody.', emo: 'smile', pose: 'gesture' },
              { who: 'mara', text: 'But Dosh said somebody must start the Keeper by hand, when the shield drops. And the Wren has no seat left.', emo: 'sad', pose: 'arms' },
              { who: 'mara', text: '...Who stays?', emo: 'sad', pose: 'arms', cue: 'sad' },
              {
                choice: [
                  {
                    text: "I am not going anywhere.",
                    then: [
                      { who: 'mara', text: 'No. No, that is not fair. You came here to help us.', emo: 'sad', pose: 'hug' },
                      { who: 'mara', text: 'You do not have a ride home. Do you. You never had one.', emo: 'sad', pose: 'hug' },
                      { who: 'mara', text: '...Okay. Then I will say your thank you face to face too. Every day. To nobody.', emo: 'sad', pose: 'hug', cue: 'sad' },
                    ],
                  },
                  {
                    text: '(Say nothing.)',
                    then: [
                      { who: 'mara', text: '...You already know. I can see it.', emo: 'sad', pose: 'hug', cue: 'sad' },
                      { who: 'mara', text: 'I hate this. I hate that it is a good plan.', emo: 'sad', pose: 'arms' },
                    ],
                  },
                ],
              },
              { who: 'mara', text: 'Put the Keeper on the console in the control room. Then come and say goodbye. That is an order.', emo: 'neutral', pose: 'point' },
            ],
          },
          { text: '(Not now.)', then: [{ who: 'mara', text: 'Okay. It will be here. I will be here too. That is the problem.', emo: 'smirk', pose: 'idle' }] },
        ],
      },
    ],
  },
  {
    id: 'meet',
    when: (f) => !f.metMara && !f.recyclerFixed,
    steps: [
      { who: 'mara', text: 'Dosh, look at these leaves. Brown at the edges again... oh.', emo: 'surprise', pose: 'work' },
      { who: 'mara', text: "You're not Dosh.", emo: 'raise', pose: 'idle' },
      { who: 'mara', text: 'Who let you in? Never mind. The door has been broken since spring.', emo: 'neutral', pose: 'hips' },
      {
        choice: [
          { text: 'Who are you?', then: [{ who: 'mara', text: 'Bella Venn. The engineer. I fix everything here.', emo: 'smirk', pose: 'gesture' }] },
          {
            text: 'What are you doing?',
            then: [{ who: 'mara', text: 'I check my tree. The air machine behind it keeps it alive. But the storms filled its rotor with sand.', emo: 'neutral', pose: 'gesture' }],
          },
        ],
      },
      { who: 'mara', text: 'That tree is from Dad. He sent the seed from Tessaly, before he died.', emo: 'sad', pose: 'idle' },
      { who: 'mara', text: 'If the air stops, the tree dies. It is the last thing he gave me.', emo: 'sad', pose: 'arms' },
      { who: 'mara', text: 'The rotor is jammed. To start it, somebody holds the rotor free, and somebody pulls the breaker at the same moment. A job for two people.', emo: 'neutral', pose: 'work' },
      { who: 'mara', text: 'I called Dosh an hour ago. He is in the hangar with his ship. He is in love with his ship.', emo: 'frown', pose: 'arms' },
      { who: 'mara', text: 'But the tree can wait a day. The generator cannot.', emo: 'frown', pose: 'arms' },
      { set: { metMara: true } },
      {
        choice: [
          { text: 'What is wrong with the generator?', then: [] },
          {
            text: 'Why tell me?',
            then: [{ who: 'mara', text: 'Because you are here, and you are not packing a box. Everybody else is. The station closes in nine days.', emo: 'smirk', pose: 'hips' }],
          },
        ],
      },
      ...KEY_HANDOVER,
    ],
  },
  {
    // Only after the player saw the blocked doors in 2914 (so that the change can be seen).
    id: 'fan-ask',
    when: (f) => f.hasTorqueKey && f.seenFallenDome && !f.fanAsked && !f.recyclerFixed,
    steps: [
      { who: 'mara', text: 'Can you help me now? My tree looks worse today. More leaves are brown.', emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'mara', text: 'The air machine. I tried alone again. I cannot hold the rotor and pull the breaker at the same time.', emo: 'frown', pose: 'gesture' },
      { who: 'mara', text: 'I hold the rotor with the bar. You pull the red handle on the wall, at the left of the machine, when I shout "now". Not before.', emo: 'neutral', pose: 'point' },
      { who: 'mara', text: 'Meet me at the air machine, in the main hall.', emo: 'neutral', pose: 'point' },
      { set: { fanAsked: true } },
    ],
  },
  {
    id: 'after-fan',
    when: (f) => f.recyclerFixed,
    steps: [
      { who: 'mara', text: 'Thank you. That machine needs four hands, and this station gives me two.', emo: 'smirk', pose: 'hips' },
      { who: 'mara', text: 'Why do you care about my tree? You do not even know me.', emo: 'raise', pose: 'arms' },
      {
        choice: [
          { text: 'It is a good tree.', then: [{ who: 'mara', text: 'It is. Dad had good taste in trees. Terrible taste in jokes.', emo: 'smile', pose: 'arms' }] },
          {
            text: 'I think it matters. More than you know.',
            then: [{ who: 'mara', text: 'You talk like a fortune teller. Okay. I will keep it alive, fortune teller.', emo: 'raise', pose: 'gesture' }],
          },
        ],
      },
      { who: 'mara', text: "Dad's tree will live now. One day it will be big enough to hold up the roof. Ha.", emo: 'smile', pose: 'idle' },
    ],
  },
  {
    id: 'lantern1',
    when: (f, d) => d.coolingRerouted && !f.lantern1,
    steps: [
      { who: 'mara', text: 'Full power. And the cooling works. Nothing is on fire!', emo: 'surprise', pose: 'gesture' },
      { who: 'mara', text: 'I think this is because of you. Thank you.', emo: 'smile', pose: 'hips' },
      { who: 'mara', text: 'Now my project can work. This is the Lantern. A transmitter. I can send a message tonight.', emo: 'smile', pose: 'point' },
      { who: 'you', text: 'A message to who?' },
      { who: 'mara', text: '...My brother. Elias. He lives on Tessaly, another planet.', emo: 'sad', pose: 'arms' },
      { who: 'mara', text: 'We have not talked for six years. Not since our dad died.', emo: 'sad', pose: 'arms', cue: 'sad' },
      {
        choice: [
          {
            text: 'What happened?',
            then: [
              { who: 'mara', text: 'Dad got sick. Elias wanted to bring him home. I said: no, the hospital out here is better.', emo: 'sad', pose: 'arms' },
              { who: 'mara', text: 'I said it like I was sure. I was not sure. Dad died out here.', emo: 'sad', pose: 'idle', cue: 'sad' },
            ],
          },
          {
            text: "You don't have to tell me.",
            then: [
              { who: 'mara', text: '...Thank you.', emo: 'sad', pose: 'idle' },
              { who: 'mara', text: 'Elias blames me for our dad. I blame me too. We agree on that.', emo: 'smirk', pose: 'arms' },
            ],
          },
        ],
      },
      { who: 'mara', text: 'But there is a problem. The Lantern has three rings. Each ring needs the right symbol.', emo: 'frown', pose: 'gesture' },
      { who: 'mara', text: "Ring 1 is easy. Ring 2 needs the Rift's own symbol. Nobody knows it.", emo: 'neutral', pose: 'gesture' },
      { who: 'mara', text: 'My survey machine, there on the wall, listens to the Rift. The Rift is loud, but almost all of it is noise.', emo: 'neutral', pose: 'point' },
      { who: 'mara', text: 'Under the noise there is one steady symbol. The machine adds the data together, year after year. The noise cancels itself out, a little. The symbol does not.', emo: 'neutral', pose: 'gesture' },
      { who: 'mara', text: 'Five years so far. Still only noise. Maybe it needs ten years. Maybe a thousand. Nobody knows.', emo: 'sad', pose: 'arms' },
      { who: 'mara', text: 'And in nine days we all leave. So no ring 2. Not from this machine.', emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'mara', text: 'I will not switch it off when we go. It costs nothing to let it listen.', emo: 'smirk', pose: 'idle' },
      { who: 'you', text: '(If nobody switches it off... in my time, it has listened for 300 years.)' },
      { who: 'mara', text: "Ring 3 needs Tessaly's address. It is in the comm array. But the comm array is broken.", emo: 'sad', pose: 'arms' },
      { if: (f) => !f.metDosh, who: 'mara', text: 'Dosh can fix the comm array. He is in the hangar: go outside, then north-east. He is grumpy. Be nice.', emo: 'smirk', pose: 'point' },
      { if: (f) => f.metDosh && !f.hasRelayCore, who: 'mara', text: 'You met Dosh already? Then you know he is grumpy. He has a new relay core for the comm array. Ask him.', emo: 'smirk', pose: 'point' },
      { if: (f) => f.hasRelayCore, who: 'mara', text: 'Wait. Is that a relay core in your pocket? Dosh gave you that? Then the array only needs the cabinet code. Rourke has it.', emo: 'surprise', pose: 'point' },
      { set: { lantern1: true } },
    ],
  },
  {
    id: 'remains-talk',
    when: (f) => f.seenMaraRemains && !f.remainsTalk && f.lantern1 && !f.maraKnows,
    steps: [
      { who: 'mara', text: 'Why do you look at me like that? Like you are at a funeral.', emo: 'raise', pose: 'arms' },
      {
        choice: [
          { text: '(Say nothing.)', then: [{ who: 'mara', text: 'Okay. Keep your secrets. Everybody here has some.', emo: 'neutral', pose: 'arms' }] },
          {
            text: 'Promise me you will not sit at that console alone.',
            then: [
              { who: 'mara', text: '...That is a strange thing to ask.', emo: 'sad', pose: 'arms' },
              { who: 'mara', text: 'Somebody has to sit there. Tonight, it is me. Most nights, it is me.', emo: 'sad', pose: 'idle' },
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
      { who: 'mara', text: 'The comm array works again! And it had six years of old messages inside.', emo: 'neutral', pose: 'arms' },
      { who: 'mara', text: 'One message is from Dad. He sent it the week he died. It waited six years, very near my bed.', emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'mara', text: '"Stop it, Bella. I chose to stay for the treatment. Me. Not you, not your brother. I chose."', emo: 'sad', pose: 'hug' },
      { who: 'mara', text: 'He wrote "I chose" two times. He knew I would argue.', emo: 'smile', pose: 'hug' },
      {
        choice: [
          { text: '(Stay quiet.)', then: [{ who: 'mara', text: '...Yeah.', emo: 'sad', pose: 'idle' }] },
          {
            text: 'What will you tell Elias now?',
            then: [{ who: 'mara', text: 'The truth. It was not his fault, and not mine. And I am sorry.', emo: 'sad', pose: 'idle' }],
          },
        ],
      },
      { who: 'mara', text: "Now ring 3. Tessaly's address is on the comms desk in the hangar. Go and read it.", emo: 'neutral', pose: 'point' },
      { who: 'mara', text: "Ring 2 is still a problem. My survey machine has five years of the Rift, and five years is only noise.", emo: 'sad', pose: 'arms', cue: 'sad' },
      { who: 'mara', text: 'It needs more years than anybody here has. ...Why are you smiling?', emo: 'raise', pose: 'arms' },
      { set: { letterTalk: true } },
    ],
  },
  {
    id: 'lantern2',
    when: (f, d) => f.lantern1 && d.lanternTuned && !d.lanternCoreRemoved && !f.lantern2,
    steps: [
      { who: 'mara', text: 'The rings are locked. The Lantern can find Tessaly now!', emo: 'surprise', pose: 'gesture', cue: 'hope' },
      { who: 'mara', text: 'How did you know the Rift symbol? We tried for five years.', emo: 'raise', pose: 'arms' },
      { who: 'you', text: 'Somebody kept measuring. For a very long time.' },
      { who: 'mara', text: "That is a strange answer. I will not ask more.", emo: 'smirk', pose: 'hips' },
      { who: 'mara', text: 'The message is only three sentences. I wrote it again and again, for four months.', emo: 'smirk', pose: 'arms' },
      {
        choice: [
          {
            text: '(Stay with her.)',
            then: [
              { who: 'mara', text: '...', emo: 'neutral', pose: 'idle' },
              { who: 'mara', text: 'Thanks. For being quiet.', emo: 'smile', pose: 'idle' },
            ],
          },
          {
            text: 'What does it say?',
            then: [{ who: 'mara', text: 'It says "I am sorry". The other two sentences try to hide that.', emo: 'smirk', pose: 'gesture' }],
          },
        ],
      },
      { who: 'mara', text: 'I will send it tonight. Before I get scared.', emo: 'smile', pose: 'idle' },
      { if: (f) => f.futureUnlocked, who: 'you', text: '(Tonight. I can see what her message changes. I should go to the future: press 3.)' },
      { if: (f) => !f.futureUnlocked && f.heardSecondSignal, who: 'you', text: '(Tonight. What does her message change? I can only see as far as 2914. My tracker found a second signal there.)' },
      { if: (f) => !f.futureUnlocked && !f.heardSecondSignal, who: 'you', text: '(Tonight. What does her message change? I can only see as far as 2914.)' },
      { set: { lantern2: true } },
    ],
  },
  {
    // After the generator: by now she has seen the player appear and disappear more than once.
    id: 'ride',
    when: (f) => f.talkedGenerator && !f.rideTalk,
    steps: [
      { who: 'mara', text: 'Can I ask about the thing in your hand? It hums at the same note as the Rift.', emo: 'raise', pose: 'arms' },
      { who: 'you', text: 'It is a signal tracker. That is all it does.' },
      { who: 'mara', text: 'No. I watched you. You appear. You disappear. And every time, that thing gets warm.', emo: 'neutral', pose: 'hips' },
      { who: 'mara', text: 'Signals go into the Rift here and come out somewhere else. Some come out early. Our test pulses came back 3 days before we sent them.', emo: 'neutral', pose: 'gesture' },
      { who: 'mara', text: "So I think you are not walking in. You are riding a signal through the Rift. Like a message.", emo: 'smirk', pose: 'point' },
      {
        choice: [
          { text: 'That sounds impossible.', then: [{ who: 'mara', text: 'So do you. And here you are, eating my biscuits.', emo: 'smirk', pose: 'arms' }] },
          {
            text: 'Which signal am I riding?',
            then: [
              { who: 'mara', text: 'Something on this station shouts into the Rift, very loud. Your tracker follows the shout.', emo: 'neutral', pose: 'gesture' },
              { who: 'mara', text: 'The Rift joins years, not places. So you always come out right here. Just... not right now.', emo: 'raise', pose: 'gesture' },
            ],
          },
        ],
      },
      { who: 'mara', text: 'Can I take it apart? ...No? Fine. Engineers never get the good toys.', emo: 'smile', pose: 'idle' },
      { set: { rideTalk: true } },
    ],
  },
  {
    id: 'generator',
    when: (f, d) => f.generatorRepaired && !f.talkedGenerator && !d.coolingRerouted,
    steps: [
      { who: 'mara', text: 'The lights went out. Then they came back BRIGHTER. Did you stop the generator?!', emo: 'surprise', pose: 'gesture' },
      { who: 'mara', text: 'With the shield on one minute of backup? I wanted to do that for two years. I never dared.', emo: 'frown', pose: 'hips' },
      { who: 'mara', text: 'Stop, turn, start, all in one minute. I said I was too slow. You were not.', emo: 'raise', pose: 'arms' },
      {
        choice: [
          { text: 'It was close.', then: [{ who: 'mara', text: 'Close is good. Close means it worked.', emo: 'smirk', pose: 'hips' }] },
          { text: "You're welcome.", then: [{ who: 'mara', text: "I didn't say thank you yet. But... thank you.", emo: 'smirk', pose: 'arms' }] },
        ],
      },
      { who: 'mara', text: 'But full power makes a lot of heat. More than this station ever had. I hope the cooling can take it for long.', emo: 'neutral', pose: 'point' },
      { set: { talkedGenerator: true } },
    ],
  },
  {
    id: 'cooling',
    when: (f, d) => (f.seenFlood || f.seenFire) && !d.coolingRerouted && !f.talkedCooling,
    steps: [
      { who: 'mara', text: 'Your face looks bad. What happened?', emo: 'raise', pose: 'arms' },
      { if: (f) => f.seenFlood, who: 'you', text: 'I saw water. A lot of water, in the pump room. Where does the heat go at full power?' },
      { if: (f) => !f.seenFlood, who: 'you', text: 'I saw a fire, in the generator room. Where does the heat go at full power?' },
      { who: 'mara', text: 'There are two pipes in the pump room. Pipe B sends the heat to the ice tank. It is too small for full power.', emo: 'neutral', pose: 'gesture' },
      { who: 'mara', text: 'Pipe A sends the heat outside, to the radiator. But the radiator shutters are closed. Since the dust storm.', emo: 'neutral', pose: 'point' },
      { who: 'mara', text: 'So: open valve A, close valve B. Then go outside and open the shutters. They are on the outside wall of the pump room.', emo: 'neutral', pose: 'point' },
      { set: { talkedCooling: true } },
    ],
  },
  {
    id: 'ask-work',
    when: (f) => f.hasTorqueKey && !f.askedWork,
    steps: [
      { who: 'mara', text: 'You are still here. Okay.', emo: 'raise', pose: 'idle' },
      {
        choice: [
          {
            text: 'What is the Rift?',
            then: [
              { who: 'mara', text: 'Under the station there is a rift. A tear in space, maybe in time too. Nobody made it. We just found it.', emo: 'neutral', pose: 'gesture' },
              { who: 'mara', text: 'A signal goes in here and comes out very far away. Very fast. That is why the station is here.', emo: 'smile', pose: 'gesture' },
              { who: 'you', text: 'Is it dangerous?' },
              { who: 'mara', text: 'Yes, if you give it energy. Then it grows. A shield in the control room keeps it small.', emo: 'neutral', pose: 'point' },
              { who: 'mara', text: 'But the Rift surges all the time, with no pattern. Somebody must push the shield back at every surge, by hand.', emo: 'neutral', pose: 'gesture' },
              { who: 'mara', text: 'Somebody must sit at the shield every night. Tonight it is me. Most nights it is me.', emo: 'smirk', pose: 'arms' },
            ],
          },
          {
            text: 'Why do you stay here?',
            then: [
              { who: 'mara', text: 'The station closes in nine days. Everybody is packing.', emo: 'neutral', pose: 'idle' },
              { who: 'mara', text: 'I want to finish some things first. Some of them are machines.', emo: 'sad', pose: 'arms' },
            ],
          },
        ],
      },
      { if: (f) => !f.generatorRepaired, who: 'mara', text: 'Now, the generator. West door of the main hall. Fix it, and I can finish my project.', emo: 'smirk', pose: 'work' },
      { if: (f, d) => f.generatorRepaired && !d.coolingRerouted, who: 'mara', text: 'The generator runs at full power now. Thanks to you. Now the heat worries me.', emo: 'neutral', pose: 'work' },
      { set: { askedWork: true } },
    ],
  },
  // ---------- Idle talk (repeatable). Each line tells the player the next step. ----------
  {
    id: 'idle-breaker',
    repeat: true,
    when: (f) => f.fanAsked && !f.recyclerFixed,
    steps: [{ who: 'mara', text: 'The red handle, on the wall at the left of the machine. Wait for my "now", then pull. I need both hands for the rotor.', emo: 'frown', pose: 'work' }],
  },
  {
    id: 'idle-generator',
    repeat: true,
    when: (f) => f.hasTorqueKey && !f.generatorRepaired,
    steps: [
      {
        who: 'mara',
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
    steps: [{ who: 'mara', text: 'Full power is good. But I worry about the cooling. All that heat has to go somewhere.', emo: 'neutral', pose: 'work' }],
  },
  {
    id: 'idle-cooling',
    repeat: true,
    when: (f, d) => f.generatorRepaired && !d.coolingRerouted,
    steps: [{ who: 'mara', text: 'Pump room, east door. Open valve A, close valve B. Then open the radiator shutters outside.', emo: 'neutral', pose: 'work' }],
  },
  {
    id: 'idle-dosh',
    repeat: true,
    when: (f) => f.lantern1 && !f.commsRepaired,
    steps: [{ who: 'mara', text: 'Dosh is in the hangar. Go outside, then north-east. He can fix the comm array.', emo: 'smirk', pose: 'point' }],
  },
  {
    id: 'idle-rings',
    repeat: true,
    when: (f, d) => f.letterTalk && !d.lanternTuned,
    steps: [
      {
        who: 'mara',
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
    steps: [{ who: 'mara', text: 'You said you are not going anywhere. I hate that you meant it.', emo: 'sad', pose: 'arms' }],
  },
  {
    id: 'idle-gov-wren',
    repeat: true,
    when: (f) => f.governorCell === 'wren' || f.carriedCell === 'wren',
    steps: [{ who: 'mara', text: 'Dosh will not tell me his plan. He hums when he lies. He hums a lot today.', emo: 'frown', pose: 'arms' }],
  },
  {
    id: 'idle-lantern',
    repeat: true,
    when: (f) => f.lantern2 && !f.heardRecording,
    steps: [{ who: 'mara', text: 'I send it tonight. Go and do whatever you do. I need to be alone now.', emo: 'smile', pose: 'idle' }],
  },
  {
    id: 'idle-anxious',
    repeat: true,
    when: (f) => f.heardRecording && !f.readAnalysis,
    steps: [{ who: 'mara', text: 'You look at me like I am a ghost. What did you see?', emo: 'raise', pose: 'arms' }],
  },
  {
    id: 'idle-end',
    repeat: true,
    when: (f) => f.maraKnows,
    steps: [{ who: 'mara', text: 'Ask Dosh about his Keeper, in the hangar. Or do whatever it is you came here to do.', emo: 'sad', pose: 'idle' }],
  },
  {
    id: 'idle-default',
    repeat: true,
    when: () => true,
    steps: [{ who: 'mara', text: 'Anything else? I have a long list of broken things.', emo: 'smirk', pose: 'idle' }],
  },
];

export function pickConversation(f: Readonly<Facts>, d: Derived, done: Set<string>): Conversation {
  for (const c of MARA_CONVERSATIONS) {
    if (!c.repeat && done.has(c.id)) continue;
    if (c.when(f, d)) return c;
  }
  return MARA_CONVERSATIONS[MARA_CONVERSATIONS.length - 1];
}

/** Mara's final recording. It exists only in the histories where she survived, and it tells that history. */
export function recording(f: Readonly<Facts>, d: Derived): Step[] {
  const steps: Step[] = [{ who: 'rec', text: 'Recording. Um. I do not know what day it is.' }];
  if (d.governorActive && f.governorCell === 'wren') {
    steps.push(
      { who: 'rec', text: 'I sent the message last night. There was a light, and a hum in my teeth.' },
      { who: 'rec', text: "The Rift grew, like you said. Dosh's Keeper held it. But somebody had to stay and start it by hand." },
      { who: 'rec', text: 'Dosh put me in the only seat of the Wren and closed the door. He stayed. He was humming.' },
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
      { who: 'rec', text: 'I leave on the last shuttle. I left the control room open for you, my strange friend. You always come back.' },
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
