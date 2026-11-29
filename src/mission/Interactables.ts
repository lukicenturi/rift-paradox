/**
 * All interactable objects of Mission 1. Each one reads the context of the timeline
 * the player stands in, and changes the world only through the world state.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import { ANCHORS } from '../world/Station';
import { HOLO_POS } from '../characters/Bella';
import * as R from '../dialogue/readables';
import { recording } from '../dialogue/bellaLines';
import { HANGAR_ANCHORS } from '../world/Hangar';
import { GLYPHS, RESONANCE } from '../state/glyphs';
import { LANDER_ANCHORS } from '../world/Lander';
import { REMAINS_POS, remainsOf } from '../world/Remains';
import { RIFT_POSTER_POS } from '../world/RiftPoster';
import { SEAM_PIT_POS, seamLook } from '../world/SeamPit';
import { ANCHOR_USE, anchorVisible } from '../world/Anchor';
import { genProc, couplerUpright, BACKUP_SECONDS } from '../state/GeneratorProcedure';
import { recyclerCall, resetRecyclerCall } from '../state/RecyclerCall';

export function registerInteractables(g: Game): void {
  const add = g.interaction.add.bind(g.interaction);
  const W = g.world;

  /** The day-2 log, read in 2914: it is still day 1 in 2614, so the agent can stop it. Said once for each disaster. */
  const thoughtFor = new Set<string>();
  const dayTwoThought = (c: Parameters<typeof remainsOf>[0]) => {
    if (c.timeline !== 'present' || !(c.d.flooded || c.d.burned)) return;
    const key = c.d.flooded ? 'flood' : 'fire';
    if (thoughtFor.has(key)) return;
    thoughtFor.add(key);
    setTimeout(() => g.ui.bark('You', '(Day 2. On her shift. I did that.) ...(But in 2614 it is still day 1. She is still alive. I can stop it.)', 8), 900);
  };

  // ---------- Bella ----------
  add({
    id: 'bella',
    position: () => g.bella.headPosition(new THREE.Vector3()).setY(1.35),
    range: 3.2,
    label: (c) => (c.timeline === 'past' && g.bella.visibleLive ? 'Talk to Bella' : null),
    use: () => g.talkToBella(),
  });
  add({
    id: 'hologram',
    position: HOLO_POS.clone().setY(1.6),
    range: 3.4,
    label: (c) => (c.timeline === 'future' && c.d.bellaSurvived ? (c.facts.heardRecording ? 'Play the recording again' : 'Play the recording') : null),
    use: (c) => g.playRecording(recording(c.facts, c.d)),
  });

  // ---------- Prologue: the crashed lander ----------
  add({
    id: 'hatch-release',
    position: LANDER_ANCHORS.release,
    range: 2.2,
    label: (c) => (c.timeline === 'present' && !c.facts.hatchOpen ? 'Pull the hatch release' : null),
    use: () => {
      W.set('hatchOpen', true, 'present');
      g.audio.hatch();
      g.toast('The hatch falls open with a bang. Cold air comes in. It smells of dust and metal.');
    },
  });
  add({
    id: 'mission-brief',
    position: LANDER_ANCHORS.brief,
    range: 2,
    label: (c) => (c.timeline === 'present' ? 'Read your assignment' : null),
    use: () => {
      W.set('readBrief', true, 'present');
      g.read(R.missionBrief());
    },
  });
  add({
    id: 'lander-screen',
    position: LANDER_ANCHORS.console,
    range: 2.2,
    label: (c) => (c.timeline === 'present' ? 'Read the lander screen' : c.timeline === 'future' ? 'Look at the old lander' : null),
    use: (c) => {
      if (c.timeline === 'future') {
        W.set('sawOldLander', true, 'future');
        g.toast('Your lander, 300 years later. Rust and moss. The beacon on its wall is dark. Nobody ever came for it.', 'Lander', 7);
        setTimeout(() => g.ui.bark('You', '(In every history I can make, nobody comes. Kesh is out of reach for me now.)', 6), 7500);
        return;
      }
      g.read(R.landerStatus(c));
    },
  });
  add({
    id: 'chronometer',
    position: LANDER_ANCHORS.chronometer.clone().setY(0.45),
    range: 2.4,
    label: (c) => (c.timeline === 'present' && !c.facts.hasChronometer ? 'Pick up your signal tracker' : null),
    use: () => {
      W.set('hasChronometer', true, 'present');
      g.audio.pickup();
      g.read(R.trackerLabel());
      g.toast('Press F to look at your tracker.', 'Item', 6);
    },
  });
  // The child's drawing, behind the seat: the promise ("I saved your seat").
  add({
    id: 'drawing',
    position: LANDER_ANCHORS.drawing,
    range: 1.8,
    label: (c) => (c.timeline === 'present' ? 'Look at the drawing' : null),
    use: () => g.read(R.drawing()),
  });
  // The wreck of Assignment 6: the lander before yours.
  add({
    id: 'wreck6',
    position: LANDER_ANCHORS.wreck6,
    range: 3.4,
    label: (c) => (c.timeline === 'present' ? 'Read the old lander' : c.timeline === 'future' ? 'Look at the old lander' : null),
    use: (c) => {
      if (c.timeline === 'future') return g.toast('Assignment 6. The lander before yours. Rust and moss.');
      W.set('readWreck6', true, 'present');
      g.read(R.wreck6Log());
    },
  });
  let beaconRead = false;
  add({
    id: 'lander-beacon',
    position: LANDER_ANCHORS.beacon,
    range: 2.4,
    label: (c) => {
      if (c.timeline !== 'present') return null;
      if (c.facts.chronoPowered) return 'Put the cell back. (The beacon wakes up. The tracker goes dark.)';
      if (!c.facts.hasChronometer || (!beaconRead && !c.facts.cellReturned)) return 'Look at the emergency beacon';
      return 'Take the cell. (You can put it back.)';
    },
    use: (c) => {
      if (c.facts.chronoPowered) {
        // The cell goes back: the beacon calls again, the tracker dies, and time travel stops.
        W.set('chronoPowered', false, 'present');
        W.set('cellReturned', true, 'present');
        g.audio.pickup();
        g.audio.powerUp();
        g.toast('The cell clicks into place. The beacon blinks again, and the alarm comes back. Your tracker goes dark.', 'Beacon', 6);
        setTimeout(() => {
          g.audio.radioStatic(1.6);
          g.ui.bark('You', 'The beacon is on again. Nobody answers. Nobody is coming soon.', 5);
        }, 6500);
        return;
      }
      if (c.facts.cellReturned) {
        // Taken again: no need to read the label a second time.
        W.set('chronoPowered', true, 'present');
        g.audio.cellOut();
        g.audio.trackerOn();
        g.toast('The beacon goes dark again. The tracker wakes up in your hand.', 'Tracker', 5);
        return;
      }
      if (!c.facts.hasChronometer || !beaconRead) {
        beaconRead = c.facts.hasChronometer;
        return g.read({
          title: 'Emergency beacon',
          body: c.facts.hasChronometer
            ? [
                'The beacon sends your position to your office. It is the only way that they can find you.',
                'Its power cell is the same size as the cell of your tracker.',
                'If you take it, the beacon goes dark, and nobody can find you. You can put it back later.',
              ]
            : ['The beacon sends your position to your office. It is the only way that they can find you.', 'A label: "DO NOT REMOVE THE CELL."'],
          style: 'terminal',
        });
      }
      W.set('chronoPowered', true, 'present');
      g.audio.cellOut();
      g.audio.trackerOn();
      g.toast('The beacon light dies. The alarm stops. It is very quiet. Your tracker wakes up. Hold it up (F) and turn: the signal is loudest where it comes from.', 'Tracker', 8);
      setTimeout(() => g.ui.bark('You', '(Nobody can find me now. Then I have to find my own way home.)', 5), 8500);
    },
  });

  // ---------- The Rift safety poster (control room, east wall) ----------
  add({
    id: 'rift-poster',
    position: RIFT_POSTER_POS,
    range: 2.6,
    label: (c) => (c.timeline !== 'future' ? 'Read the poster' : null),
    use: (c) => {
      W.set('readRiftPoster', true, c.timeline);
      g.read(R.riftPoster(c));
    },
  });

  // ---------- The viewing pit over the Rift (control room) ----------
  add({
    id: 'seam-pit',
    position: SEAM_PIT_POS,
    range: 3.2,
    label: (c) => {
      const look = seamLook(c);
      if (!look.show) return null;
      if (c.timeline === 'future' && c.d.seamOpen && !c.facts.replyRecorded) return 'Listen to the Rift with your tracker';
      return look.broken ? 'Look at the Rift' : 'Look into the pit';
    },
    use: (c) => {
      W.set('sawSeam', true, c.timeline);
      // The orphan signal: in the open future, the Rift still holds Elias's reply to her message.
      if (c.timeline === 'future' && c.d.seamOpen && !c.facts.replyRecorded) {
        W.set('replyRecorded', true, 'future');
        g.audio.solved();
        g.read({
          title: 'RIFT-7 · a signal',
          body: [
            'The open Rift keeps every signal that ever went through it. Your tracker listens. Noise, and more noise. Then one signal, faint, from Tessaly, in 2614.',
            'A man\'s voice: "Bella. I got it. Come home."',
            'Your tracker records it. It is the only copy, in any history. It is the answer to a message that she has not sent yet.',
          ],
          style: 'stone',
        });
        return;
      }
      const look = seamLook(c);
      const body =
        c.timeline === 'past'
          ? [
              'Under the glass, deep in the rock, a thin line of light moves slowly. That is the Rift: a tear in space, open to somewhere else.',
              'Three rings of light turn around it. That is the shield. It holds the Rift small.',
            ]
          : look.broken
            ? ['The Rift broke through the floor. It is a wall of light now, and it hums in your bones.', 'Nobody held the shield. This is what it does.']
            : look.open > 0.3
              ? ['The line of light is wide now. It moves like something breathing. The rings are gone.', 'Nobody held the shield on the last night.']
              : ['Under the dusty glass, a faint line of light. After 300 years, it is still there. Quiet. Waiting.'];
      g.read({ title: 'RIFT-7', body, style: 'stone' });
    },
  });

  // ---------- The chair at the shield console (present) ----------
  add({
    id: 'remains',
    position: REMAINS_POS,
    range: 2.6,
    label: (c) => {
      const who = remainsOf(c);
      if (who === 'bella') return 'Look at her';
      if (who === 'dosh') return 'Look at him';
      if (who === 'you') return 'Look closer';
      return c.timeline === 'present' && c.facts.seenBellaRemains ? 'Look at the empty chair' : null;
    },
    use: (c) => {
      const who = remainsOf(c);
      if (who === 'bella')
        return g.read({
          title: 'At the console',
          body: [
            'A skeleton in a long black coat, grey with 300 years of dust.',
            'Her hand still rests on the shield controls. Her ID card still hangs from her neck.',
            'On the desk: a badge, B. VENN · ENGINEER, and a mug with a chipped handle.',
            'Next to her chair, the beacon still plays its 7 seconds. Again. And again.',
          ],
          style: 'stone',
        });
      if (who === 'you') {
        if (!W.get('seenOwnRemains')) {
          W.set('seenOwnRemains', true, 'present');
          g.recogniseSelf();
        }
        return g.read({
          title: 'At the console',
          body: [
            'A skeleton in a pale flight suit. A brown radio cap with black ear cups is still on the skull. A tan strap crosses the chest.',
            'You know that suit. You saw it in the dark window of your lander. It is your suit.',
            'One hand rests on the controls of the Keeper. The other hand is open, as if it let go of something.',
            'On the desk: a tracker like yours, its screen black. Next to it, a badge: CONTINUITY OFFICE · ASSIGNMENT 7, and a round glass helmet, grey with dust.',
            'Next to the chair, the beacon plays its 7 seconds. The voice is yours.',
          ],
          style: 'stone',
        });
      }
      if (who === 'dosh')
        return g.read({
          title: 'At the console',
          body: [
            'A big skeleton in a faded teal coverall and an old cap.',
            'He sits where Bella used to sit. His hand rests on the controls of the Keeper.',
            'On the desk: a badge, D. OKAFOR · MECHANIC.',
            c.facts.wrenchReturned ? 'His pockets are empty. He gave his good wrench away.' : 'His pockets are empty.',
          ],
          style: 'stone',
        });
      g.read({
        title: 'The empty chair',
        body: c.d.seamOpen
          ? ['An empty chair at the console. Dust, and nothing else.', 'She left on the last night. Nobody held the shield, and the Rift grew.']
          : c.d.governorActive && c.facts.chair === 'none'
            ? ['The chair is empty. The lamp of the Keeper is green.', 'Who holds its lever on the last night is not decided yet.']
            : ['An empty chair at the console. Dust, and nothing else.', 'Nobody had to stay on the last night.'],
        style: 'stone',
      });
    },
  });

  // ---------- The chair on the last night (2614): who holds the Keeper's lever ----------
  add({
    id: 'last-night',
    position: REMAINS_POS,
    range: 2.4,
    label: (c) => {
      if (c.timeline !== 'past' || c.facts.governorCell === 'none') return null;
      if (!c.facts.chairTalkDosh || !c.facts.chairTalkBella) return 'Look at the chair';
      return 'The last night: decide who holds the lever';
    },
    use: (c) => {
      if (!c.facts.chairTalkDosh || !c.facts.chairTalkBella)
        return g.toast('The chair at the shield console. Before you decide, hear what Dosh and Bella want.', 'Chair', 5);
      g.openDecision('chair');
    },
  });

  // ---------- Exterior ----------
  add({
    id: 'collapse',
    position: ANCHORS.collapse,
    range: 4,
    label: (c) => (c.timeline === 'present' ? 'Inspect the rubble' : null),
    use: () => {
      W.set('seenCollapse', true);
      g.toast('The roof fell down long ago. No way through. Not in this time.');
    },
  });
  add({
    id: 'shutter',
    position: ANCHORS.shutterLever,
    label: (c) => {
      if (c.timeline === 'past') return c.facts.shutterOpen ? 'Close the radiator shutters' : 'Open the radiator shutters';
      return c.timeline === 'present' ? 'Inspect the radiator shutters' : null;
    },
    use: (c) => {
      if (c.timeline === 'past') {
        W.set('shutterOpen', !c.facts.shutterOpen, 'past');
        g.audio.shutters();
        g.toast(c.facts.shutterOpen ? 'The shutters close.' : 'The shutters open. Cold air reaches the radiator.');
      } else {
        g.toast(c.facts.shutterOpen ? 'The shutters are open, frozen in place by rust. The radiator behind them is clean.' : 'The shutters are closed, frozen in place by rust. Ice covers the radiator.');
      }
    },
  });
  add({
    id: 'memorial',
    position: ANCHORS.memorial,
    label: (c) => (c.timeline === 'future' && !c.d.bellaSurvived ? 'Read the stone' : null),
    use: (c) => g.read(R.memorial(c)),
  });

  // ---------- Hall ----------
  add({
    id: 'map',
    position: ANCHORS.map,
    range: 3.2,
    label: () => 'Read the station map',
    use: () => g.read(R.stationMap()),
  });
  add({
    id: 'breaker',
    position: ANCHORS.breaker,
    label: (c) => (c.timeline === 'past' && !c.facts.recyclerFixed ? 'Pull the red breaker' : null),
    use: () => {
      const met = W.get('metBella');
      if (!W.get('fanAsked')) {
        // Nobody holds the rotor: the motor stalls and the breaker trips at once.
        recyclerCall.kick = 1;
        g.audio.breaker();
        g.audio.sparks(0.4);
        return g.toast('The breaker trips back at once. The rotor is jammed. Somebody must hold it free at the same moment.', '', 5);
      }
      if (!recyclerCall.open) {
        // The rotor is still jammed: the motor stalls and the breaker trips at once.
        recyclerCall.kick = 1;
        g.audio.breaker();
        g.audio.sparks(0.5);
        g.bellaBark(met ? 'Not yet! It trips while the rotor is jammed. Wait for my call.' : 'Hey! Not yet! ...Who is that? Wait for my call!');
        return;
      }
      resetRecyclerCall();
      W.set('recyclerFixed', true, 'past');
      g.audio.breaker();
      g.bellaBark(met ? 'There! It turns! It works. Thank you!' : 'It turns! ...Wait. You are not Dosh.');
    },
  });
  add({
    id: 'recycler',
    position: ANCHORS.recycler,
    label: (c) => (c.timeline === 'present' ? 'Inspect the machine' : null),
    use: (c) => {
      if (!c.d.gardenAlive) W.set('readRecyclerNote', true, 'present');
      g.toast(
        c.d.gardenAlive
          ? 'An air machine. It stopped long ago. But it ran long enough for a tree to grow.'
          : 'An air machine. Sand in the rotor. A note on it, in Bella\'s hand: "Needs two people. One at the rotor, one at the breaker. Nobody had time. B."',
      );
    },
  });
  add({
    id: 'planter',
    position: ANCHORS.planter.clone().setY(1.2),
    range: 3.2,
    label: (c) => (c.timeline === 'past' ? 'Read the plate on the planter' : c.d.gardenAlive && c.timeline === 'present' ? 'Look at the tree' : 'Look at the planter'),
    use: (c) => {
      if (c.timeline === 'past')
        return g.read({
          title: 'A brass plate',
          body: ['"B. VENN · TREE. A seed from Tessaly."', 'Under it, small and new: "From Dad. Do not let them die."'],
          style: 'paper',
        });
      if (c.timeline === 'present')
        return g.read({
          title: c.d.gardenAlive ? 'The tree' : 'The planter',
          body: c.d.gardenAlive
            ? [
                'A huge tree in the middle of the hall. It grew up through the broken dome. Its thick roots grew into the fallen rocks, and they hold the rocks back from the two doors.',
                'The brass plate is green with age: "B. VENN · TREE. A seed from Tessaly."',
              ]
            : ['A dead tree in dry soil. Nobody kept the air clean for it.', 'The brass plate is green with age: "B. VENN · TREE. A seed from Tessaly."'],
          style: 'paper',
        });
      g.toast('Plants cover the whole hall now. They all came from one planter.');
    },
  });
  add({
    id: 'fallen-dome',
    position: new THREE.Vector3(-1.0, 1.3, -0.3),
    range: 4.2,
    label: (c) => (c.timeline !== 'present' ? null : c.d.treeHoldsDome ? 'Look up' : 'Look at the fallen dome'),
    use: (c) => {
      W.set('seenFallenDome', true, 'present');
      if (c.d.treeHoldsDome)
        return g.toast("A piece of the dome fell on this wall. The roots of Bella's tree hold the rocks back from the doors. The gaps are low: crouch (C) to get through.", '', 7);
      g.read({
        title: 'The fallen dome',
        body: [
          'A big piece of the dome fell here, long ago. It and its rocks block the control room door and the workshop door.',
          'It is far too heavy to move.',
          'Above it, there is a hole in the dome. In front of the wall, a dead tree stands in a planter.',
        ],
        style: 'stone',
      });
    },
  });

  // ---------- Generator room ----------
  add({
    id: 'coupler',
    position: ANCHORS.coupler,
    label: (c) => {
      if (c.timeline === 'past') {
        if (!c.facts.hasTorqueKey || genProc.phase !== 'stopped') return 'Inspect the phase coupler';
        return couplerUpright(c.facts.generatorRepaired) ? 'Turn the phase coupler back' : 'Turn the phase coupler';
      }
      return c.timeline === 'present' ? 'Inspect the generator' : null;
    },
    use: (c) => {
      if (c.timeline === 'present') {
        W.set('seenGenerator', true);
        g.read(R.presentGenerator(c));
        return;
      }
      if (!c.facts.hasTorqueKey) {
        g.toast(
          c.facts.readGeneratorLog
            ? 'The coupler sits under a steel cover. You cannot see the arrow from here. But you know: it is upside down. The bolts are very tight. You need a special key.'
            : 'A big coupler on the shaft, under a steel cover. It shakes with the generator. The bolts are very tight. You need a special key.',
          '',
          6,
        );
        g.audio.timeShift('deny');
        return;
      }
      if (genProc.phase !== 'stopped') {
        W.set('knowCouplerRule', true, 'past');
        g.toast('The coupler will not turn while the generator runs: the shaft spins right behind it. The generator must stop first.', '', 6);
        g.audio.timeShift('deny');
        return;
      }
      // Turned while the generator is stopped: it takes effect when the generator starts again.
      genProc.couplerFlipped = !genProc.couplerFlipped;
      g.audio.heavyTurn();
      g.toast(
        couplerUpright(c.facts.generatorRepaired)
          ? 'You loosen the bolts, turn the coupler the right way up, and tighten them. Now start the generator, fast!'
          : 'You turn the coupler back. Start the generator again.',
        '',
        5,
      );
    },
  });
  add({
    id: 'gen-lever',
    position: ANCHORS.genLever,
    range: 2.6,
    label: (c) => (c.timeline !== 'past' ? null : genProc.phase === 'stopped' ? 'Start the generator' : 'Stop the generator'),
    use: (c) => {
      if (genProc.phase === 'stopped') {
        // Start again. A turned coupler now changes the history.
        if (genProc.couplerFlipped) W.set('generatorRepaired', !c.facts.generatorRepaired, 'past');
        const nowFull = W.get('generatorRepaired');
        genProc.phase = 'running';
        genProc.backupLeft = 0;
        genProc.couplerFlipped = false;
        g.audio.clunk();
        g.audio.powerUp();
        g.toast(nowFull ? 'The generator roars up. FULL POWER. The shield is back on main power.' : 'The generator starts again at 40%. The shield is back on main power.', 'Generator', 6);
        return;
      }
      W.set('knowCouplerRule', true, 'past');
      if (genProc.phase !== 'backup') {
        g.audio.timeShift('deny');
        g.toast('The generator powers the Rift shield. If you stop it now, the shield drops. The shield needs another power source first.', 'Generator', 7);
        return;
      }
      genProc.phase = 'stopped';
      g.audio.clunk();
      g.audio.spinDown();
      g.toast('The generator winds down. The lights go out. Red emergency lights. The shield runs on its backup cells.', 'Generator', 6);
    },
  });
  add({
    id: 'backup-switch',
    position: ANCHORS.backupSwitch,
    range: 2.4,
    label: (c) => {
      if (c.timeline !== 'past') return null;
      if (genProc.phase === 'running') return 'Switch the shield to backup cells';
      if (genProc.phase === 'backup') return 'Switch the shield back to main power';
      if (genProc.phase === 'stopped') return 'Shield on backup cells';
      return 'Backup cells: charging';
    },
    use: () => {
      W.set('knowBackup', true, 'past');
      if (genProc.phase === 'running') {
        genProc.phase = 'backup';
        genProc.backupLeft = BACKUP_SECONDS;
        g.audio.click();
        g.audio.clunk();
        g.toast(`The shield now runs on its backup cells. They last ${BACKUP_SECONDS} seconds. The generator can stop now.`, 'Shield', 6);
        g.onBackupStarted();
        return;
      }
      if (genProc.phase === 'backup') {
        genProc.phase = 'running';
        genProc.backupLeft = 0;
        g.audio.click();
        g.toast('The shield is back on main power.', 'Shield', 4);
        return;
      }
      if (genProc.phase === 'stopped') return g.toast('The generator is stopped. If you switch back now, the shield has no power at all. Start the generator first.', 'Shield', 6);
      g.toast('The backup cells are still charging. Wait a little.', 'Shield', 4);
    },
  });
  add({
    id: 'gen-terminal',
    position: ANCHORS.genTerminal,
    label: (c) => (c.timeline !== 'future' ? 'Read the terminal' : null),
    use: (c) => {
      if (c.timeline === 'present') W.set('readGeneratorLog', true);
      g.read(R.generatorLog(c));
      dayTwoThought(c);
      // The first history: the generator burned out in 2614. Say the link out loud, once.
      if (c.timeline === 'present' && !c.d.presentPowered && !c.d.burned && !W.get('thoughtGenerator')) {
        W.set('thoughtGenerator', true, 'present');
        setTimeout(() => g.ui.bark('You', '(It died in 2614. If somebody turned that coupler then, it might still run. And the control room door would open.)', 7), 700);
      }
    },
  });

  // ---------- Pump room ----------
  const valve = (id: 'A' | 'B') => {
    const key = id === 'A' ? 'valveRadiatorOpen' : 'valveReservoirOpen';
    const name = id === 'A' ? 'valve A (radiator loop)' : 'valve B (reservoir loop)';
    add({
      id: 'valve' + id,
      position: id === 'A' ? ANCHORS.valveA : ANCHORS.valveB,
      range: 2.4,
      label: (c) => {
        if (c.timeline === 'past') return (c.facts[key] ? 'Close ' : 'Open ') + name;
        return c.timeline === 'present' ? 'Inspect ' + name : null;
      },
      use: (c) => {
        if (c.timeline === 'past') {
          W.set(key, !c.facts[key], 'past');
          g.audio.valve();
        } else g.toast(`Valve ${id} is rusted ${c.facts[key] ? 'open' : 'shut'}. It has been like that for 300 years.`);
      },
    });
  };
  valve('A');
  valve('B');
  add({
    id: 'gauge',
    position: ANCHORS.gauge,
    range: 3,
    label: (c) => (c.timeline === 'past' ? 'Read the cooling gauge' : null),
    use: (c) => {
      g.read(R.coolingGauge(c));
    },
  });
  add({
    id: 'cooling-terminal',
    position: ANCHORS.coolingTerminal,
    label: (c) => (c.timeline === 'present' ? 'Read the diagnostic log' : null),
    use: (c) => {
      if (c.d.flooded || c.d.burned) W.set('readCoolingLog', true);
      g.read(R.coolingLog(c));
      dayTwoThought(c);
    },
  });

  // ---------- Workshop ----------
  add({
    id: 'locker',
    position: ANCHORS.locker,
    label: (c) => (c.timeline === 'present' ? 'Open the locker' : c.timeline === 'past' ? "Bella's locker" : null),
    use: (c) => {
      if (c.timeline === 'past') g.toast('Locked. A sticker: PRIVATE. YES, YOU.');
      else g.read(R.lockerNote(c));
    },
  });
  add({
    id: 'lantern',
    position: ANCHORS.lantern.clone().setY(1.6),
    range: 3,
    label: (c) => (c.timeline === 'past' ? 'Look at the transmitter' : c.timeline === 'present' ? 'Look at the strange device' : null),
    use: (c) => {
      if (c.timeline === 'past') g.read(R.lanternInspect(c));
      else g.toast(c.d.bellaSentMessage ? 'The core melted into purple glass. It worked once, very hard.' : 'Rings around a dark core. Never finished. Dust on everything.');
    },
  });
  add({
    id: 'survey',
    position: ANCHORS.survey,
    label: (c) => (c.timeline === 'past' ? 'Read the Rift survey' : c.timeline === 'present' ? (c.d.presentPowered ? 'Read the survey machine' : 'Look at the dark survey machine') : null),
    use: (c) => {
      if (c.timeline === 'past') {
        W.set('readSeamBrief', true, 'past');
        return g.read(R.seamBrief(c));
      }
      // 2914: Bella's survey kept measuring for 300 years. It found the Seam's symbol (ring 2).
      if (!c.d.presentPowered) return g.toast('The survey machine is dark. The station has no power in this history.', '', 5);
      W.set('knowResonance', true);
      g.read(R.surveyRecord());
    },
  });

  // ---------- Control room ----------
  add({
    id: 'control-door',
    position: ANCHORS.controlDoor,
    range: 3,
    label: (c) => {
      if (c.timeline === 'present' && !c.d.controlDoorOpenPresent) return 'Inspect the sealed door';
      if (c.timeline === 'future' && !c.d.controlDoorOpenFuture) return 'Inspect the door';
      return null;
    },
    use: (c) => {
      if (c.timeline === 'future') return g.toast('The door will not move. Behind it, the roof fell down long ago.');
      W.set('seenControlDoor', true);
      W.set('heardSignal', true);
      g.read(R.controlDoor(c));
    },
  });
  add({
    id: 'bella-note',
    position: ANCHORS.bellaNote,
    range: 2.4,
    label: (c) => (c.timeline === 'future' && c.d.bellaSurvived ? 'Read the note' : null),
    use: () => g.read(R.bellaNote()),
  });
  add({
    id: 'console',
    position: ANCHORS.console,
    range: 2.8,
    label: (c) => {
      if (c.timeline === 'past') {
        if (c.facts.governorCell !== 'none') return 'Take the Keeper off';
        if (c.facts.hasGovernor && c.facts.governorCalibrated && c.facts.carriedCell !== 'none')
          return `Put the Keeper on (${c.facts.carriedCell === 'lantern' ? "the Lantern's core" : "the Wren's cell"})`;
        return 'Look at the shield console';
      }
      return null;
    },
    use: (c) => {
      if (c.timeline === 'past') {
        if (c.facts.governorCell !== 'none') {
          W.set('governorCell', 'none', 'past');
          W.set('carriedCell', 'none', 'past');
          g.audio.heavyTurn();
          return g.toast('You take the Keeper off the console. You give the cell back to its owner.');
        }
        if (c.facts.hasGovernor && c.facts.governorCalibrated && c.facts.carriedCell !== 'none') {
          W.set('governorCell', c.facts.carriedCell, 'past');
          W.set('carriedCell', 'none', 'past');
          g.audio.heavyTurn();
          g.audio.powerUp();
          return g.toast('The Keeper clicks into the console. Its lamp turns green. The shield holds by itself.', 'Keeper', 5);
        }
        return g.read(R.containmentConsolePast(c));
      }
    },
  });
  // ---------- The Anchor (2914 and 3207): the record, and the lock of one history ----------
  add({
    id: 'anchor',
    position: ANCHOR_USE,
    range: 2.8,
    label: (c) => {
      if (!anchorVisible(c)) return null;
      if (c.timeline === 'future') return 'Read the Anchor record';
      if (!c.facts.futureUnlocked) return 'Look at the strange machine';
      return c.facts.bellaKnows ? 'Connect to the Anchor' : 'Read the Anchor record';
    },
    use: (c) => {
      if (c.timeline === 'present' && !c.facts.futureUnlocked) {
        return g.read({
          title: 'The Anchor',
          body: [
            'A tall, clean machine. It is not from this station. A plate: "CONTINUITY OFFICE · ANCHOR · 2914 · BROUGHT BY ASSIGNMENT 6."',
            'Your office uses Anchors to lock one history of a place, forever. Agent 6 carried this one here.',
            'It is dark. Maybe it wakes when a tracker comes near.',
          ],
          style: 'stone',
        });
      }
      if (c.timeline === 'present' && c.facts.bellaKnows) {
        // The Anchor locks a history through the tracker: it must have its cell.
        if (!c.facts.chronoPowered) return g.toast('The Anchor reaches for your tracker, but the tracker is dark. Its cell is back in the beacon.', 'Anchor', 5);
        return g.openDecision();
      }
      // The full record (the price, the Keeper, the note for agent 7) only after the Lantern decision (M3).
      const full = c.d.lanternTuned || c.facts.keptSymbol || c.d.lanternCoreRemoved;
      const first = full && !W.get('readHomeRecord');
      if (full) {
        W.set('readAnalysis', true);
        W.set('readHomeRecord', true);
        W.set('knowGovernor', true);
      }
      g.read(R.analysis(c, full));
      if (first) setTimeout(() => g.ui.bark('You', '(You cannot go home to the place you left...) ...I saved your seat. Don\'t be late.', 7), 900);
    },
  });
  add({
    id: 'beacon',
    position: ANCHORS.beacon,
    range: 3.4,
    label: (c) => {
      if (c.timeline !== 'present' || !c.d.controlDoorOpenPresent) return null;
      // The first history: Bella's 7 seconds, still in the beacon (and in the Rift).
      const hers = !c.d.bellaSurvived && !c.d.governorActive;
      if (!c.facts.heardBeacon) return 'Listen to the beacon';
      if (hers && !c.facts.beaconSilenced) return 'Switch off the beacon';
      if (hers && c.facts.lantern1 && c.facts.letterTalk && !c.facts.heardBellaVoice) return 'Clean the recording with your tracker';
      return 'Listen to the beacon';
    },
    // The beacon holds 7 seconds of sound. It plays what was recorded on the last night of 2614, for 300 years.
    // What that is depends on who stayed at the console.
    use: (c) => {
      const hers = !c.d.bellaSurvived && !c.d.governorActive;
      if (c.facts.heardBeacon && hers && !c.facts.beaconSilenced) {
        // The answer to the mission, and why the past must change: the signal is not in the box any more.
        W.set('beaconSilenced', true, 'present');
        g.audio.clunk();
        g.toast(
          'You pull its cable. The box goes dark and quiet. But your tracker still hears the signal: 7 seconds, again and again. It does not come from the box. It comes from under the floor. From inside the Rift.',
          'Beacon',
          10,
        );
        setTimeout(() => g.ui.bark('You', '(It has been inside the Rift since the last night of 2614. I cannot stop it here. Only there.)', 7), 10500);
        return;
      }
      if (c.facts.heardBeacon && hers && c.facts.letterTalk && !c.facts.heardBellaVoice) {
        W.set('heardBellaVoice', true, 'present');
        g.read(R.cleanedBeacon());
        setTimeout(() => g.ui.bark('You', '(This is the sound over Kesh. Her goodbye to her brother. It was never meant for anybody else.)', 7), 900);
        return;
      }
      W.set('heardBeacon', true, 'present');
      g.toast(
        c.d.youStayed
          ? 'A recording from the last night of 2614. 7 seconds, again and again for 300 years. Under the noise, a voice. You know it. It is your voice.'
          : c.d.doshStayed
            ? 'A recording from the last night of 2614. A man, humming, a little off key. Then, quietly: "It works. Good." Then the humming again.'
            : !c.d.bellaSurvived
              ? 'A recording from the last night of 2614. 7 seconds, again and again for 300 years. A woman\'s voice, too broken to hear the words. The same sound as the sky over Kesh.'
              : 'Commander Rourke\'s voice, from 2614: "Halden Station is closed. Do not land here." 7 seconds, again and again.',
        'Beacon',
        9,
      );
    },
  });

  // ---------- Crew ----------
  add({
    id: 'dosh',
    position: () => g.dosh.headPosition(new THREE.Vector3()).setY(1.3),
    range: 3.2,
    label: (c) => (c.timeline === 'past' ? (c.facts.hasWrench && !c.facts.wrenchReturned ? 'Give Dosh his wrench' : 'Talk to Dosh') : null),
    use: () => g.talkTo('dosh'),
  });
  add({
    id: 'rourke',
    position: () => g.rourke.headPosition(new THREE.Vector3()).setY(1.35),
    range: 3.2,
    label: (c) => (c.timeline === 'past' ? 'Talk to Commander Rourke' : null),
    use: () => g.talkTo('rourke'),
  });

  // ---------- Hangar and tower ----------
  add({
    id: 'wrench',
    position: HANGAR_ANCHORS.wrench.clone().setY(0.3),
    range: 2.6,
    label: (c) => (c.timeline === 'present' && !c.facts.wrenchReturned && !c.facts.hasWrench ? 'Pick up the old wrench' : null),
    use: () => {
      W.set('hasWrench', true);
      g.audio.pickup();
      g.toast('An old, rusty wrench. On the handle: D.O.', 'Item');
    },
  });
  add({
    id: 'comms-desk',
    position: HANGAR_ANCHORS.commsDesk,
    label: (c) => (c.timeline !== 'future' ? 'Read the comms desk' : null),
    use: (c) => {
      if (c.timeline === 'present') W.set('readLetterBuffer', true);
      if (c.timeline === 'past' && c.facts.commsRepaired) W.set('knowTessaly', true);
      g.read(R.commsDesk(c));
    },
  });
  add({
    id: 'cabinet',
    position: HANGAR_ANCHORS.cabinet,
    label: (c) => {
      if (c.timeline === 'past') return c.facts.commsRepaired ? 'Relay cabinet (online)' : c.facts.hasRelayCore ? 'Install the relay core' : 'Inspect the relay cabinet';
      return c.timeline === 'present' ? 'Inspect the relay cabinet' : null;
    },
    use: (c) => {
      if (c.timeline === 'present')
        return g.toast(c.d.letterDelivered ? 'A relay core inside, from 2614. It worked, for a while.' : 'A cracked relay core inside, from 2608.');
      if (c.facts.commsRepaired) return g.toast('The relay hums. The dish on the tower turns.');
      if (!c.facts.hasRelayCore) return g.toast('The relay core is cracked. You need a new one. Dosh, the mechanic, may have one.');
      // A keypad: the player types the code. Rourke gives it (4-1-1-2); the field log keeps it.
      g.openKeypad('4112', () => {
        W.set('hasRelayCore', false, 'past');
        W.set('commsRepaired', true, 'past');
        g.audio.powerUp();
        g.toast('The cabinet opens. The new core seats with a click, and the array wakes up. Six years of mail go out and come in.', 'Comm array', 6);
      });
      if (!c.facts.rourkeApproved) g.toast('The cabinet is locked with a code. Commander Rourke has it.', '', 4);
    },
  });
  add({
    id: 'wren',
    position: HANGAR_ANCHORS.wrenCell,
    range: 3,
    label: (c) => (c.timeline === 'past' ? 'Look at the Wren' : null),
    use: (c) =>
      g.toast(
        c.facts.governorCell === 'wren' || c.facts.carriedCell === 'wren'
          ? 'The cell door is open and empty. The Wren must fly on her small spare cell now.'
          : "Dosh's shuttle. A glowing power cell sits in its side. It will carry the last people away.",
      ),
  });
  add({
    id: 'governor-bench',
    position: HANGAR_ANCHORS.governor,
    range: 2.6,
    label: (c) => {
      if (c.timeline !== 'past') return null;
      if (!c.facts.hasGovernor) return c.facts.knowGovernor ? 'Look at the Keeper' : 'Look at the brass box';
      return c.facts.governorCalibrated ? null : "Set the Keeper's dial";
    },
    use: (c) => {
      if (!c.facts.hasGovernor)
        return g.toast(c.facts.knowGovernor ? "Dosh's Keeper. Ask him before you take it." : 'A brass box with a dial and an empty slot. A label: "IDEA 2611-04. REJECTED."');
      if (!c.facts.knowResonance) return g.toast("The dial needs the Rift's symbol. You do not know it yet.");
      W.set('governorCalibrated', true, 'past');
      g.audio.solved();
      g.toast(`You set the dial to ${GLYPHS[RESONANCE]}. The Keeper starts to hum. Now it needs a power cell.`, 'Keeper', 5);
    },
  });
  add({
    id: 'dosh-left',
    position: HANGAR_ANCHORS.doshNote,
    range: 2.6,
    label: (c) => (c.timeline === 'present' && c.d.doshStayed ? "Look at Dosh's bench" : null),
    use: (c) => g.toast(c.facts.wrenchReturned ? 'A note: "Gone fishing. D." His good wrench is not here. He gave it away.' : 'A note: "Gone fishing. D." His cup is still half full.'),
  });

  // ---------- The Lantern rings and the archive ----------
  const ring = (n: 2 | 3) =>
    add({
      id: 'ring' + n,
      position: n === 2 ? ANCHORS.ring2 : ANCHORS.ring3,
      range: 2.4,
      label: (c) => {
        if (c.timeline !== 'past' || !c.facts.lantern1 || c.d.lanternCoreRemoved) return null;
        const v = n === 2 ? c.facts.ring2 : c.facts.ring3;
        return `Turn ring ${n}  (now ${GLYPHS[v]})`;
      },
      use: (c) => {
        const key = n === 2 ? 'ring2' : 'ring3';
        const next = ((n === 2 ? c.facts.ring2 : c.facts.ring3) + 1) % GLYPHS.length;
        if (n === 2 && next === RESONANCE && !c.facts.gaveSymbol) {
          W.set(key, (next + 1) % GLYPHS.length, 'past');
          g.audio.ring();
          return g.toast(c.facts.keptSymbol ? 'You leave that symbol out. You told Bella that you did not find it.' : 'Only Bella knows how to set this ring. Talk to her.', 'Lantern', 5);
        }
        W.set(key, next, 'past');
        g.audio.ring();
        const d = g.causal.get();
        if (d.lanternTuned) {
          W.set('gaveSymbol', true, 'past');
          W.set('keptSymbol', false, 'past');
          g.audio.solved();
          g.toast('The rings lock with a soft sound. The screen says: TARGET: TESSALY.', 'Lantern', 5);
        }
      },
    });
  ring(2);
  ring(3);
  add({
    id: 'archive',
    position: ANCHORS.archive,
    label: (c) => (c.timeline === 'present' && c.d.presentPowered ? 'Read the shield archive' : c.timeline === 'past' ? 'Read the survey terminal' : null),
    use: (c) => {
      if (c.timeline === 'past') return g.toast('THE RIFT\'S SYMBOL: unknown. 5 years of data, only noise. "We need much more time."');
      g.read(R.archiveRecord());
    },
  });
  add({
    id: 'dosh-memorial',
    position: ANCHORS.doshMemorial,
    label: (c) => (c.timeline === 'future' && c.d.doshStayed ? 'Read the second stone' : null),
    use: () => g.read({ title: 'A stone', body: ['DOSH OKAFOR · 2543-2614', 'Mechanic. He kept the lights on, and the door shut.', 'Somebody left a wrench here. It is very old.'], style: 'stone' }),
  });
}
