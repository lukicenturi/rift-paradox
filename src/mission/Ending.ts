/**
 * The 5 endings. Which one plays depends on the last choice (the Anchor, or the chair on the last night),
 * and its details depend on what the player did before: the letter, the tree, the wrench, the truth, the reply.
 * Keep the English simple: short sentences and common words.
 */
export interface EndingLine {
  text: string;
  cls?: string;
  wait?: number;
}

/**
 * restore: the first history (change nothing). seam: the open sky (her message, no Keeper).
 * dosh, bella, you: the Keeper holds, and this person holds its lever in the fall.
 */
export type EndingKind = 'restore' | 'seam' | 'dosh' | 'bella' | 'you';

export interface EndingInput {
  /** She knows the whole truth (Tessaly and Kesh), not only a part of it. */
  toldTruth: boolean;
  /** Her father's letter reached her. */
  letter: boolean;
  /** Dosh got his good wrench back. */
  wrench: boolean;
  /** Her tree lived (the air machine ran in 2614). */
  garden: boolean;
  /** The Keeper's cell: the Wren's main cell, or the Lantern's core. */
  cell: 'wren' | 'lantern' | 'none';
  /** The Lantern could reach Tessaly (the player gave her the Rift's symbol). */
  gaveSymbol: boolean;
  /** She heard Elias's reply from the future. */
  replyHeard: boolean;
  /** She waited for the Keeper before she sent her message. */
  held: boolean;
}

const CREDIT: EndingLine = { text: 'Rift Paradox · Halden Relay Station', cls: 'small', wait: 1500 };

/** What Bella can do after the last night, with the cell that is left. */
function bellaAfter(e: EndingInput): EndingLine[] {
  if (e.cell === 'wren') {
    const lines: EndingLine[] = [{ text: 'The Wren flies on her small spare cell. She reaches Oro Station, and no further.', wait: 3400 }];
    if (e.gaveSymbol)
      lines.push(
        { text: 'Before she leaves, Bella sends her 3 sentences through the Lantern. The Keeper holds the Rift. Nothing breaks.', wait: 4200 },
        { text: 'On Tessaly, Elias plays the message 11 times. His answer reaches her on Oro: "Bella. I got it. Come home."', wait: 4400 },
        { text: 'There is no ship to Tessaly for many years. She keeps his answer, and she writes back every week.', wait: 4000 },
      );
    else lines.push({ text: 'Without the Lantern, her words travel the slow way. On Oro she sends the 3 sentences through the comm array. They take 2 years to reach him.', wait: 4400 });
    return lines;
  }
  return [
    { text: "The Wren keeps its main cell. It flies to Tessaly. The trip takes 2 years. She practises the 3 sentences all the way.", wait: 4200 },
    e.letter
      ? { text: "She does not need them. She knocks. She holds up their father's letter. Elias opens the door wide.", wait: 4400 }
      : { text: 'Two times she gets scared at his door. On the third night she knocks. He opens. It is a start.', wait: 4200 },
  ];
}

export function endingLines(kind: EndingKind, e: EndingInput): EndingLine[] {
  const garden = (text: string): EndingLine[] => (e.garden ? [{ text, wait: 3600 }] : []);

  if (kind === 'restore')
    return [
      { text: 'The First History', cls: 'title', wait: 1800 },
      { text: 'The coupler turns back. Every change you made goes away.' },
      { text: 'On the last night, Bella holds the shield alone. She is 1 second late on the last surge.', wait: 3800 },
      { text: 'The shield drops for 7 seconds. In those 7 seconds, she speaks to her brother.', wait: 3800 },
      { text: '"Elias. I was wrong about Dad, and I am sorry you carried it alone. Come home when you are ready. I will keep a light on."', cls: 'quote', wait: 5400 },
      { text: '', cls: 'clear' },
      { text: 'Her words go into the Rift. 300 years later they come out over Kesh, and the line in the sky opens.', wait: 4200 },
      { text: 'You did what the Office asked. The Office is gone.', wait: 3800 },
      { text: 'In a dark lander on Ostra, you look at the drawing. "I saved your seat." Nobody comes for you.', wait: 4800 },
      CREDIT,
    ];

  if (kind === 'seam')
    return [
      { text: 'The Open Sky', cls: 'title', wait: 1800 },
      e.held
        ? { text: 'Bella waited for you, for days. You brought her nothing. On day 8, she sent it.', wait: 4000 }
        : { text: 'The Lantern sends 3 sentences to Tessaly. They arrive.', wait: 3400 },
      { text: 'At 21:40, Bella leaves Halden on the Wren, with the last of the crew. Nobody holds the shield. At 21:41, the Rift opens.', wait: 4400 },
      { text: '', cls: 'clear' },
      { text: 'On Tessaly, a man stands in his kitchen. He plays a message 11 times.', wait: 3600 },
      { text: '"Bella. I got it. Come home."', cls: 'quote', wait: 4200 },
      e.letter
        ? { text: "She brings their father's letter. They read it together. He wrote \"I chose\" two times.", wait: 4000 }
        : { text: 'They never talk about their father. They talk about everything else.', wait: 3600 },
      { text: 'They have the rest of their lives together. Good years.', wait: 3400 },
      { text: '', cls: 'clear' },
      { text: 'Long after, the sky over Tessaly breaks. Then the sky over Kesh, long before you are born.', wait: 4200 },
      e.toldTruth
        ? { text: 'She knew the price. She sent it anyway. She never forgave herself.', wait: 4000 }
        : { text: 'When she is very old, she finally learns what her message did. She was never told the whole truth.', wait: 4400 },
      { text: 'One family together. Two worlds lost.', cls: 'small', wait: 2600 },
      CREDIT,
    ];

  if (kind === 'dosh')
    return [
      { text: 'The Mechanic', cls: 'title', wait: 1800 },
      { text: 'Dosh sends everybody to the Wren. He does not make a speech. He hums.', wait: 3800 },
      ...(e.wrench ? [{ text: 'At the door he gives Bella his good wrench. "For Femi. Tell him the house can wait."', wait: 4400 }] : []),
      { text: 'The station falls. Dosh holds the lever until the Keeper takes the shield. The Rift closes, and nothing tears.', wait: 4400 },
      { text: 'The beacon keeps his last 7 seconds. A man humming, off key. Then: "It works. Good." The recording never leaves the station.', wait: 4800 },
      { text: '', cls: 'clear' },
      ...bellaAfter(e),
      ...garden('In the ruins of Halden, her tree grows through the dome, year after year.'),
      { text: '', cls: 'clear' },
      { text: 'Every year, on the night Halden fell, Bella lights one lamp for Dosh. She does not make a speech. He hated speeches.', wait: 4400 },
      { text: 'Over Kesh, the line of light closes. A child looks up at a clean sky.', wait: 4000 },
      { text: 'You leave on the Wren with them, and live the rest of your life 300 years before anybody you love is born.', wait: 4400 },
      { text: 'Kesh is safe. Bella lives. Dosh paid the price.', cls: 'small', wait: 2600 },
      CREDIT,
    ];

  if (kind === 'bella')
    return [
      { text: 'Her Choice', cls: 'title', wait: 1800 },
      { text: 'At 21:40, the Wren leaves without her. Bella sits down at the console.', wait: 3800 },
      { text: 'The station falls. This time she is not late. She holds the lever until the Keeper takes the shield. The Rift closes.', wait: 4600 },
      { text: 'Her last 7 seconds stay in the beacon. Her 3 sentences, for Elias. The closed Rift keeps them in. They never reach Kesh.', wait: 4800 },
      e.replyHeard
        ? { text: 'She went into the dark knowing his answer.', wait: 3600 }
        : { text: 'She still believed that she owed it. Nobody changed her mind in time.', wait: 4000 },
      { text: '', cls: 'clear' },
      e.letter
        ? { text: "Dosh takes her bag, her chipped mug and her father's letter. Years later, they reach Elias on Tessaly. He reads the letter alone.", wait: 4800 }
        : { text: 'Dosh takes her bag and her chipped mug. Years later, they reach Elias on Tessaly. He does not know what to say. Nobody does.', wait: 4600 },
      ...garden('Her tree grows through the dome of Halden, year after year. Nobody waters it. It does not need anybody now.'),
      { text: 'Over Kesh, the line of light closes. You leave on the Wren, and live the rest of your life 300 years before anybody you love is born.', wait: 4600 },
      { text: 'Kesh is safe. Bella chose. Everybody else lives.', cls: 'small', wait: 2600 },
      CREDIT,
    ];

  return [
    { text: 'The Stranger', cls: 'title', wait: 1800 },
    { text: 'You sit in the chair. Bella holds your hand until Rourke pulls her to the Wren.', wait: 4000 },
    { text: 'The Wren leaves at 21:40. The charges fire. The station starts to fall.', wait: 3600 },
    { text: 'You think of the drawing one last time. A table. An empty chair. "I saved your seat."', wait: 4600 },
    { text: 'You hold the lever. The Keeper takes the shield. The Rift closes, and nothing tears.', wait: 4000 },
    { text: 'Your last 7 seconds stay in the beacon, under the rocks:', wait: 3000 },
    { text: '"If anybody hears this: the Rift is closed. Bella Venn is safe. I am sorry I was late for dinner."', cls: 'quote', wait: 5400 },
    { text: 'Nobody on Kesh will ever hear them.', wait: 3400 },
    { text: '', cls: 'clear' },
    ...bellaAfter(e),
    e.toldTruth
      ? { text: 'She tells Elias about a stranger who came from another time, and stayed. He does not believe her. She does not mind.', wait: 4600 }
      : { text: 'She never learns who the stranger was. Every year, on the night Halden fell, she lights one lamp for them.', wait: 4400 },
    { text: 'Dosh goes home to Femi. They fix the roof, two windows, and a door that closes.', wait: 4000 },
    ...garden("She took one seed from her tree. Far away, she plants it next to a door. It grows."),
    { text: '', cls: 'clear' },
    { text: 'Over Kesh, the line of light closes. It never opens again.', wait: 3600 },
    { text: 'Somewhere on Kesh, in a history that never needed Agent 7, a family sits down to dinner. Nobody is late.', wait: 5200 },
    { text: 'Kesh is safe. Everybody lives. Except you.', cls: 'small', wait: 2800 },
    CREDIT,
  ];
}

/** The options of the Anchor in Act IV: the first history (always), and the open sky (only if her message can go out with no Keeper). */
export function anchorOptions(openSky: boolean): { key: EndingKind; title: string; text: string }[] {
  const opts: { key: EndingKind; title: string; text: string }[] = [
    {
      key: 'restore',
      title: 'Restore the first history',
      text: 'Change nothing, as your office asked. Bella holds the shield alone and is 1 second late. The Rift tears, and Kesh is lost.',
    },
  ];
  if (openSky)
    opts.push({
      key: 'seam',
      title: 'Lock the open sky',
      text: 'Bella sends her message and leaves on the Wren. She lives, and she sees Elias again. Nobody holds the shield. The Rift opens and reaches Tessaly and Kesh.',
    });
  return opts;
}

/** The options of the chair on the last night. Bella is an option only if she offered. */
export function chairOptions(bellaOffers: boolean): { key: EndingKind; title: string; text: string }[] {
  const opts: { key: EndingKind; title: string; text: string }[] = [
    { key: 'dosh', title: 'Let Dosh hold the lever', text: 'He built the Keeper, and he wants to finish it. He never sees Femi again.' },
  ];
  if (bellaOffers) opts.push({ key: 'bella', title: 'Let Bella stay', text: 'It was always her chair, she says. She never reaches Elias.' });
  opts.push({ key: 'you', title: 'Take the chair yourself', text: 'Bella and Dosh both go home. You never see Kesh again.' });
  return opts;
}
