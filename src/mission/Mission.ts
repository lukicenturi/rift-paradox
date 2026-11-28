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
  4: { title: 'The Door', sub: 'Act IV' },
};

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
  if (!f.chronoPowered && f.cellReturned) return o('Your tracker is dark: its cell is back in the beacon. Take it again from the back wall of the lander to travel in time.');
  if (!f.chronoPowered) return o("The tracker is dead. Take the power cell from the lander's emergency beacon (outside, on the back wall of the lander).");
  if (!f.pastUnlocked) return o('Hold up your tracker (F). Turn until the signal is loudest, then walk that way. The screen shows how far it is.');

  // ---------- Act I: the generator and the cooling ----------
  if (!f.enteredStation) {
    if (f.seenCollapse) return o('The way in is closed in this time. Press 1 to go to the past. Then walk in.');
    return o('Walk to the station (ahead of you) and find a way in.');
  }
  if (!f.metMara && !f.seenFallenDome) return o('Find the signal. Go to the control room: the north-east door of the main hall.');
  if (!f.metMara) return o('In this time, rocks block the doors on the north wall of the hall. Press 1 and look at the hall in the past.');
  if (!f.hasTorqueKey) return o('Talk to Mara (past, main hall).');
  // The way to the control room in 2914 goes through the roots of Mara's tree.
  if (!d.treeHoldsDome && !f.recyclerFixed) {
    if (!f.seenFallenDome) return o('Go to the present (2). Look at the north wall of the main hall.');
    if (!f.fanAsked) return o("In 2914, rocks block the control room door and the workshop door. In front of them, Mara's tree is dead. Talk to Mara in the past (1).");
    return o('Help Mara with the air machine (past, main hall). Wait for her call of "now". Then pull the red handle on the wall between the workshop door and the control room door.');
  }
  if (!f.seenControlDoor && !f.generatorRepaired) return o("Go to the present (2). Crouch (C) under the tree's roots into the corridor. Find the control room door.");
  if (!f.seenGenerator && !f.generatorRepaired) return o('The control room has no power. Go to the generator room: west door of the main hall.');
  if (!f.generatorRepaired) {
    if (!f.readGeneratorLog) return o('Why is the generator weak? Read its terminal in the generator room, in the present (2).');
    return o('In the past (1): put the shield on its backup cells (control room). Then you have 60 seconds: stop the generator, turn the coupler, start it again.');
  }
  if (d.flooded && !f.seenFlood) return o('Go to the present (2). See what full power changed.');
  if (d.burned && !f.seenFire) return o('Go to the present (2). See what full power changed.');
  if (!d.coolingRerouted) {
    if (!f.readCoolingLog && !f.talkedCooling) return o('The cooling failed. Read the log in the pump room (east door of the main hall), in the present.');
    if (!f.shutterOpen && f.valveRadiatorOpen) return o('Pipe A has no flow. In the past, go outside. Open the radiator shutters on the wall of the pump room.');
    return o('In the past, in the pump room: open valve A (radiator). Close valve B (ice tank).');
  }
  if (!f.lantern1) return o('The station is safe now. Go to Mara in the workshop (past).');

  // ---------- Act II: the crew and the comm array ----------
  if (!f.commsRepaired) {
    if (!f.metDosh) return o('Find Dosh in the hangar, in the past. Go outside, then north-east.');
    if (!f.wrenchReturned && !f.hasWrench) return o('Dosh lost his wrench (D.O.) long ago. Look for it on the hangar floor in the present (2).');
    if (f.hasWrench) return o('Give the wrench to Dosh, in the past (1).');
    if (!f.rourkeApproved) return o('The cabinet is locked. Ask Commander Rourke for the code. She is in the control room, in the past.');
    return o('Put the relay core in the cabinet at the foot of the comms tower (outside the hangar), in the past.');
  }
  if (!f.letterTalk) return o('The comm array works. Go to Mara in the workshop (past).');

  // ---------- Act III: the Lantern ----------
  if (!d.lanternTuned && !d.lanternCoreRemoved) {
    if (!f.knowTessaly) return o("Read Tessaly's address at the comms desk in the hangar, in the past.");
    if (!f.knowResonance) {
      return o("Find the Rift's symbol. Mara's survey machine kept measuring for 300 years. Crouch (C) under the roots into her workshop, in the present (2), and read it.");
    }
    return o('In the past, in the workshop: set ring 2 and ring 3 of the Lantern to the two symbols.');
  }
  if (!f.lantern2 && !d.lanternCoreRemoved) return o('The Lantern is ready. Talk to Mara.');
  if (!f.heardRecording) {
    if (!f.futureUnlocked) return o('Your tracker hears a second signal. Hold it up (F) and turn until it is loudest: it is in the control room, in the present (2).');
    return o('Go to the future (3). Go to the control room. See what her message changed.');
  }
  if (!f.readAnalysis) return o('Something went wrong. Read the Anchor record in the control room, in the future (3).');

  // ---------- Act IV: the door ----------
  if (!f.maraKnows) return o('Tell Mara the truth. Go to her in the workshop, in the past.');
  if (d.governorActive) {
    if (!f.seenGovernorFuture) return o('The Keeper is in place. Go to the future (3) and see what it changed.');
    return o('Go to the Anchor in the control room, in the present (2). Choose.');
  }
  if (!f.hasGovernor) return o("Choose at the Anchor (control room, present). Or ask Dosh for his Keeper (hangar, past).");
  if (!f.governorCalibrated) return o("Set the Keeper's dial to the Rift's symbol, on Dosh's bench in the hangar (past).");
  if (f.carriedCell === 'none') return o("The Keeper needs a cell. Ask Mara for the Lantern's core, or Dosh for the Wren's cell.");
  return o('Put the Keeper on the shield console in the control room, in the past.');
}
