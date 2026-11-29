/**
 * The mission in four acts. The objective comes from the world state, so the player
 * can solve steps in any order and the text always matches what is true.
 */
import type { Facts } from '../state/WorldState';
import type { Derived } from '../state/Causality';

export interface Objective {
  act: number;
  text: string;
}

export const ACT_TITLES: Record<number, { title: string; sub: string }> = {
  0: { title: 'The Fall', sub: 'Prologue' },
  1: { title: 'The Silent Station', sub: 'Act I' },
  2: { title: 'The Crew', sub: 'Act II' },
  3: { title: 'The Lantern', sub: 'Act III' },
  4: { title: 'The Chair', sub: 'Act IV' },
};

/**
 * The day in 2614 (the station closes on day 9). Time there moves only with the story: each big event is a new day.
 * The cooling fix ends day 1, so the day-2 disaster in the logs is always still in the future.
 */
export function dayOf(f: Readonly<Facts>, d: Derived): number {
  const events = [d.coolingRerouted, f.recyclerFixed, f.commsRepaired, f.letterTalk, d.lanternTuned || f.keptSymbol, f.bellaKnows, f.governorCell !== 'none'];
  return Math.min(8, 1 + events.filter(Boolean).length);
}

/** The act follows the important events in the history. */
export function currentAct(f: Readonly<Facts>, d: Derived): number {
  if (!f.pastUnlocked) return 0;
  if (!d.coolingRerouted && !f.lantern1) return 1;
  if (!f.letterTalk) return 2;
  if (!f.readAnalysis) return 3;
  return 4;
}

export function currentObjective(f: Readonly<Facts>, d: Derived): Objective {
  const act = currentAct(f, d);
  const o = (text: string): Objective => ({ act, text });
  if (f.ending !== 'none') return o('');

  // ---------- Prologue: the crash and the chronometer ----------
  if (!f.hatchOpen) return o('Get out of the lander. Pull the yellow hatch release, next to the hatch.');
  if (!f.hasChronometer) return o('Find your signal tracker. The crash threw it out. It lies on the landing pad, near the lander. Its glass catches the red flashes of the alarm.');
  if (!f.chronoPowered && f.cellReturned) return o("Your tracker is dark: its cell is back in the beacon. Take it again from the beacon next to the lander's hatch to travel in time.");
  if (!f.chronoPowered) return o("The tracker is dead. Take the power cell from the lander's emergency beacon (outside, on the wall right of the hatch).");
  if (!f.pastUnlocked) return o('Hold up your tracker (F). Turn until the signal is loudest, then walk that way. The screen shows how far it is.');

  // ---------- Act I: the generator and the cooling ----------
  if (!f.enteredStation) {
    if (f.seenCollapse) return o('The way in is closed in this time. Press 1 to go to the past. Then walk in.');
    return o('Walk to the station (ahead of you) and find a way in.');
  }
  if (!f.metBella && !f.seenFallenDome) return o('Find the signal. It comes from the control room: the north-east door of the main hall.');
  if (!f.metBella) return o('In this time, rocks block the doors on the north wall of the hall. Press 1 and look at the hall in the past.');
  if (!f.hasTorqueKey) {
    if (!f.readGeneratorLog) return o('Bella cannot find why the generator shakes. Its terminal in your time may know: the generator room (west door of the hall), in the present (2).');
    if (f.keptQuiet) return o('You said nothing. Dosh, the mechanic, may help. He is in the hangar, in the past: go outside, then north-east.');
    return o('You know the fault now. Talk to Bella (past, main hall). Tell her, or keep the rule of your office.');
  }
  if (!f.generatorRepaired)
    return o('In the past (1): switch the shield to its backup cells (control room). Then you have 60 seconds: stop the generator, turn the coupler, start it again.');
  if (d.flooded && !f.seenFlood) return o('Go to the present (2). See what full power changed.');
  if (d.burned && !f.seenFire) return o('Go to the present (2). See what full power changed.');
  if (!d.coolingRerouted) {
    if (!f.readCoolingLog && !f.talkedCooling) return o('Something goes wrong on day 2. Read the log in the pump room (east door of the main hall), in the present.');
    if (!f.shutterOpen && f.valveRadiatorOpen) return o('Pipe A has no flow. In the past, go outside. Open the radiator shutters on the wall of the pump room.');
    return o('In the past, in the pump room: open valve A (radiator). Close valve B (ice tank).');
  }
  if (!f.lantern1) {
    if (!f.seenBellaRemains || !f.heardBeacon) return o('The control room door is open in your time now. Go there and find the source of the signal (present, 2).');
    if (!f.beaconSilenced) return o('The signal comes from the beacon next to the chair. Switch it off (present).');
    return o('The signal lives inside the Rift, since 2614. Only a change in 2614 can stop it. Go to Bella in the workshop (past, 1).');
  }

  // ---------- Act II: the crew and the comm array ----------
  if (!f.commsRepaired) {
    if (!f.metDosh) return o('Find Dosh in the hangar, in the past. Go outside, then north-east.');
    if (!f.wrenchReturned && !f.hasWrench) return o('Dosh lost his wrench (D.O.) long ago. Look for it on the hangar floor in the present (2).');
    if (f.hasWrench) return o('Give the wrench to Dosh, in the past (1).');
    if (!f.rourkeApproved) return o('The cabinet is locked. Ask Commander Rourke for the code. She is in the control room, in the past.');
    return o('Put the relay core in the cabinet at the foot of the comms tower (outside the hangar), in the past. Type the code from Rourke: 4-1-1-2.');
  }
  if (!f.letterTalk) return o('The comm array works. Go to Bella in the workshop (past).');

  // ---------- Act III: the Lantern ----------
  if (f.heardBeacon && !f.heardBellaVoice && !d.bellaSurvived && !d.governorActive)
    return o("Now you know her brother's name. In your time, clean the beacon's recording with your tracker (control room, present)."); 
  if (!d.lanternTuned && !d.lanternCoreRemoved && !f.keptSymbol) {
    if (!f.knowTessaly) return o("Read Tessaly's address at the comms desk in the hangar, in the past.");
    if (!f.knowResonance) {
      // The workshop in 2914 is behind the fallen dome: the way in goes through the roots of Bella's tree.
      if (!d.treeHoldsDome) {
        if (!f.seenFallenDome) return o("Find the Rift's symbol. Bella's survey machine kept measuring for 300 years. Read it in her workshop, in the present (2).");
        if (!f.fanAsked) return o("Find the Rift's symbol. Bella's survey machine in her workshop kept measuring for 300 years. But in 2914, rocks block the workshop door, and her tree is dead. Talk to Bella in the past (1).");
        return o('Help Bella with the air machine (past, main hall). Wait for her call of "now". Then pull the red handle on the wall, at the left of the machine.');
      }
      return o("Find the Rift's symbol. Bella's survey machine kept measuring for 300 years. Crouch (C) under the roots into her workshop, in the present (2), and read it.");
    }
    if (!f.gaveSymbol)
      return o("You know the Rift's symbol. If Bella gets it, she sends her message tonight, and a big transmitter can open the Rift. Talk to Bella (past): give it to her, or keep it.");
    return o("In the past, in the workshop: set ring 3 of the Lantern to Tessaly's address.");
  }
  if (d.lanternTuned && !f.lantern2 && !d.lanternCoreRemoved) return o('The Lantern is ready. Talk to Bella.');
  if (!f.readAnalysis) {
    if (!f.futureUnlocked) return o('Your tracker hears a second signal. Hold it up (F) and turn until it is loudest: it is in the control room, in the present (2).');
    return o("Read the Anchor's record in the control room (present, 2). It shows the future of this history.");
  }
  if (!f.sawOldLander) return o('The record says that you cannot go home. Go to 3207 (press 3) and look at your lander, outside.');
  if (d.seamOpen && !f.replyRecorded) return o('In 3207 the Rift is open. It keeps every signal that went into it. Listen to it with your tracker (control room, future).');

  // ---------- Act IV: the chair ----------
  if (!f.bellaKnows) return o('Bella knows that something is wrong. Talk to her (past).');
  if (f.replyRecorded && !f.replyHeard && !f.replyRefused) return o("You carry Elias's reply. Offer it to Bella (past). She decides if she wants to hear it.");
  if (!f.hasGovernor) return o("Ask Dosh about his Keeper (hangar, past). Or, at the Anchor in your time, lock a history without it.");
  if (!f.governorCalibrated) return o("Set the Keeper's dial to the Rift's symbol, on Dosh's bench in the hangar (past).");
  if (f.governorCell === 'none') {
    if (f.carriedCell === 'none') return o("The Keeper needs a strong cell. Ask Dosh for the Wren's main cell, or Bella for her Lantern's core. Each one costs something.");
    return o('Put the Keeper on the shield console, in the control room (past).');
  }
  if (!f.chairTalkDosh || !f.chairTalkBella) return o('Somebody must hold the Keeper\'s lever while the station falls. Hear what Dosh and Bella want (past).');
  return o('Go to the chair at the shield console (past). Decide who holds the lever on the last night.');
}
