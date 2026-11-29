/** The ending text. It depends on the history the player keeps, and on what they did for Bella and Dosh. */
export interface EndingLine {
  text: string;
  cls?: string;
  wait?: number;
}

/** Which history the anchor locks in. */
export type EndingKind = 'restore' | 'seam' | 'wren' | 'lantern';

export interface EndingInput {
  toldTruth: boolean;
  letter: boolean;
  wrench: boolean;
  /** Bella's garden lived (her air machine ran in 2614). */
  garden: boolean;
}

const BEACON: EndingLine = { text: 'Your beacon stayed dark. Nobody came for you. You knew that when you took the cell.', wait: 3800 };
const CREDIT: EndingLine = { text: 'Rift Paradox · Halden Relay Station', cls: 'small', wait: 1500 };

export function endingLines(kind: EndingKind, e: EndingInput): EndingLine[] {
  if (kind === 'restore') {
    const words = e.letter
      ? '"Elias. Dad wrote to me. He chose, and it was never you and never me. Come home when you are ready. I will keep a light on."'
      : '"Elias. I was wrong about Dad, and I am sorry you carried it alone. Come home when you are ready. I will keep a light on."';
    return [
      { text: 'Restored', cls: 'title', wait: 1800 },
      { text: 'The coupler turns back. In 2614, the lights of Halden get dark again.' },
      { text: 'The generator never gets full power. The Lantern never works.' },
      { text: 'Bella stays. She holds the shield by hand until the station falls. The fall closes the Rift.', wait: 3600 },
      { text: '', cls: 'clear' },
      { text: 'The signal from the control room was never a call for help.' },
      { text: 'It was the beacon. It played her last words again and again. 7 seconds. 3 sentences.', wait: 3400 },
      { text: words, cls: 'quote', wait: 5200 },
      e.toldTruth
        ? { text: 'Under the words, quieter, a fourth sentence: "Tell my strange friend I chose this."', cls: 'quote', wait: 4200 }
        : { text: 'She never learned who the stranger was.', wait: 3600 },
      e.letter
        ? { text: 'Some changes stay. The comm array still gave her the letter from her father. She died knowing the truth.', wait: 3800 }
        : { text: 'Her father\'s letter stayed in a broken relay. She never read it.', wait: 3400 },
      e.garden
        ? { text: 'The tree she kept alive still grows through the dome, 300 years later. A seed from Tessaly.', wait: 3800 }
        : { text: 'Her tree died with the air machine. Nothing grows in the hall.', wait: 3400 },
      { text: '', cls: 'clear' },
      { text: 'Your office sends the recording to Tessaly. Somebody there still has the name Venn.', wait: 3600 },
      { text: 'The Rift is closed. Three worlds never know how close the danger was.', cls: 'small', wait: 2400 },
      BEACON,
      CREDIT,
    ];
  }
  if (kind === 'seam')
    return [
      { text: 'Preserved', cls: 'title', wait: 1800 },
      { text: 'History stays the way you made it.' },
      { text: 'The Lantern sends 3 sentences very far, to Tessaly. They arrive.' },
      { text: 'At 21:40, Bella leaves Halden on the Wren, with the last of the crew. She takes her cup, her bag, and nothing else.', wait: 3600 },
      { text: '', cls: 'clear' },
      { text: 'On Tessaly, a man stands in his kitchen. He plays a message 11 times.', wait: 3400 },
      { text: '"Bella. I got it. Come home."', cls: 'quote', wait: 4200 },
      e.letter
        ? { text: 'She brings their father\'s letter. They read it together. He wrote "I chose" two times.', wait: 3800 }
        : { text: 'They never talk about their father. They talk about everything else.', wait: 3400 },
      e.toldTruth
        ? { text: 'She knows the price, and she tells him. They carry it together.', wait: 3800 }
        : { text: 'She never learns why the sky behind her broke open.', wait: 3800 },
      ...(e.garden ? [{ text: 'She left her tree behind. It grew anyway, until the Rift reached it.', wait: 3600 }] : []),
      { text: '', cls: 'clear' },
      { text: 'The Rift does not close. In 200 years it reaches Kesh, then Oro Station, then a third world.' },
      { text: 'Most people leave in time. Not all. Your office still counts them.', wait: 3400 },
      { text: 'One life saved. One hole in the sky, kept too.', cls: 'small', wait: 2400 },
      BEACON,
      CREDIT,
    ];
  if (kind === 'wren')
    return [
      { text: 'The Keeper · the Wren', cls: 'title', wait: 1800 },
      { text: 'The Lantern sends 3 sentences to Tessaly. The Rift grows, as it must.' },
      { text: "Dosh's Keeper holds the shield, with the Wren's cell. Somebody must start it by hand when the shield drops." },
      { text: 'Dosh puts Bella and the crew in the Wren. He closes the door from outside, and stays. He is humming.', wait: 3800 },
      { text: '', cls: 'clear' },
      { text: 'The station falls before morning. The fall closes the Rift.', wait: 3400 },
      { text: 'On Tessaly, Elias plays the message 11 times. Then he goes to the spaceport and waits.', wait: 3600 },
      { text: '"Bella. I got it. Come home."', cls: 'quote', wait: 4000 },
      e.wrench
        ? { text: 'Dosh died with his good wrench in his pocket. You gave it back to him. It was the last kind thing anybody did for him.', wait: 4600 }
        : { text: 'Nobody found Dosh\'s good wrench. He looked for it until the end.', wait: 3800 },
      { text: '', cls: 'clear' },
      ...(e.garden ? [{ text: 'On the last night, Dosh watered her tree. Then he sat down at the console.', wait: 3800 }] : []),
      { text: 'Every year, on the night Halden fell, Bella lights one lamp for Dosh. She does not make a speech. He hated speeches.', wait: 4200 },
      { text: 'The Rift is closed. Bella lives. Dosh paid the price.', cls: 'small', wait: 2400 },
      BEACON,
      CREDIT,
    ];
  return [
    { text: 'The Keeper · the Lantern', cls: 'title', wait: 1800 },
    { text: "The Lantern's core goes into Dosh's Keeper. The message is never sent." },
    { text: 'On the last night, the Wren takes everybody away. Everybody but one.', wait: 3400 },
    { text: 'Somebody has to start the Keeper by hand when the shield drops. You have no ride home. You took that cell a long time ago.', wait: 4400 },
    { text: '', cls: 'clear' },
    { text: 'The Keeper needs one spark to start. The last cell on the station is in your tracker.', wait: 3600 },
    { text: 'You give it. The tracker goes dark. 2614 is the only year you have now.', wait: 4200 },
    { text: 'The station falls before morning. The fall closes the Rift.', wait: 3600 },
    { text: '', cls: 'clear' },
    { text: 'Before the end, you record 7 seconds into the beacon.', wait: 3000 },
    { text: '"If anybody hears this: the Rift is closed. Bella Venn and her crew are safe. Nobody needs to come."', cls: 'quote', wait: 5200 },
    { text: 'The beacon plays it for 300 years. Then one night it pulls a lander out of the sky. Somebody wakes up in it.', wait: 4800 },
    { text: '', cls: 'clear' },
    { text: 'The trip to Tessaly takes Bella 2 years. She practises the 3 sentences all the way.', wait: 3600 },
    e.letter
      ? { text: "She does not need them. She knocks. She holds up their father's letter. Elias opens the door wide.", wait: 4200 }
      : { text: 'Two times she gets scared at his door. On the third night she knocks. He opens. It is a start.', wait: 4200 },
    e.toldTruth
      ? { text: 'She tells him about a stranger who came from another time, and stayed. He does not believe her. She does not mind.', wait: 4400 }
      : { text: 'She never learns who the stranger was. Every year, on the night Halden fell, she lights one lamp for them.', wait: 4200 },
    ...(e.garden ? [{ text: "She took one seed from her tree. On Tessaly, she plants it next to Elias's door. It grows.", wait: 3800 }] : []),
    { text: '', cls: 'clear' },
    { text: 'The Rift is closed. Everybody lives. Except you.', cls: 'small', wait: 2800 },
    { text: 'Your office finds the record years later. Somebody writes next to it: "Hard won."', cls: 'small', wait: 3000 },
    CREDIT,
  ];
}

/** Short descriptions for the decision cards. */
export function preserveDescription(kind: EndingKind): { title: string; text: string } {
  switch (kind) {
    case 'seam':
      return {
        title: 'Preserve this history',
        text: 'Bella sends her message and leaves on the Wren. She lives. Nobody holds the shield. The Rift opens and grows to other worlds.',
      };
    case 'wren':
      return {
        title: 'Preserve this history',
        text: "Bella sends her message and lives. The Keeper, with the Wren's cell, holds the Rift until the station falls and closes it. Dosh stays to start it.",
      };
    case 'lantern':
      return {
        title: 'Preserve this history',
        text: "The Keeper, with the Lantern's core, holds the Rift. Bella and the crew leave on the Wren. You stay to start the Keeper on the last night. Bella never sends her message.",
      };
    default:
      return {
        title: 'Preserve this history',
        text: 'Nothing you changed reached the last night. This is the first history: Bella stays and holds the Rift.',
      };
  }
}
