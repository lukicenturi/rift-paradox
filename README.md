# Rift Paradox

A first-person time-travel adventure in Three.js. You investigate Halden Relay Station on the planet Ostra. You move between the past (2614), the present (2914) and the future (3207) of the same place. You meet Bella Venn, the station engineer. The changes that you make in the past change the world that she, and everyone after her, lives in.

The mission has 4 acts and takes approximately 1 hour. The game saves your progress automatically. Use **Continue** on the start screen to go on.

| Act | Title | What happens |
| --- | --- | --- |
| Prologue | The Fall | Wake up in your crashed lander. Find your chronometer. Power it with the cell of your emergency beacon (then nobody can find you). Follow the signal until the chronometer locks on to the past. |
| I | The Silent Station | Get into the station, meet Bella, repair the generator, fix the cooling. |
| II | The Crew | Meet Dosh and Commander Rourke. Repair the comm array. Bella's father's letter arrives after 6 years. |
| III | The Lantern | Tune the Lantern with the Tessaly code (past) and the Rift's symbol (present). Learn what her message costs. |
| IV | The Door | Tell Bella. Then decide at the anchor, or build Dosh's governor and choose whose cell it takes. |

There are 4 endings: restore the original history, keep the open Rift, or use the governor with the Wren's cell or the Lantern's core.

## Run the game

```bash
npm install
```

```bash
npm run dev
```

Open the address that Vite shows (for example http://localhost:5173), then click **Begin**.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Shift | Run |
| E | Interact, or go to the next line of dialogue |
| 1 / 2 / 3 | Shift to the past, the present or the future |
| 1 / 2 / 3 (in dialogue) | Select an answer |
| Tab | Open the field log |
| H | Show a hint (the exact next step) for 10 seconds |
| M | Mute or unmute the sound |
| Esc | Pause (the pause menu has a restart option) |

To reverse a time shift, push the key of your origin timeline before the shift is complete.

At the start, the chronometer cannot travel. The past unlocks in the prologue. The future unlocks at the end of Act I, when the control room of the present gets safe power.

## Find your way

The game does not show an objective. Use the **field log** (Tab) to find the next step:

- Each card is a place, a person or a thing. New knowledge adds a card or a line to a card.
- A line with **?** is an open question. It shows what you do not know yet.
- Lines between cards show how the cards connect.
- The second page of the log shows what you changed in one time and what it changed in another time.

If you are stuck, push **H**. The hint shows the exact next step.

## Graphics quality

The pause menu has a **Graphics** button: High, Medium or Low. The game keeps the setting.

| Level | Shadows | Ambient occlusion | Ground cover | Pixel ratio |
| --- | --- | --- | --- | --- |
| High | 2048 | Yes | All | Up to 1.75 |
| Medium | 1024 | No | 60% | Up to 1.25 |
| Low | No | No | 30% | 1 |

## Check the project

```bash
npm test
```

```bash
npm run build
```

## Architecture

The data goes in one direction:

player action → `WorldState` (facts) → `CausalModel` (derived consequences) → props, lights, characters, audio, UI

| Folder | Content |
| --- | --- |
| `src/state` | `WorldState` keeps the history as facts. `Causality.ts` derives the consequences (flood, fire, power, the Rift, Bella's survival) and lists the causal links of the journal. `CharacterState.ts` gives Bella's state in each timeline. |
| `src/core` | `Game` (main loop and modes), `TimelineManager` (the time wave and the reversal), `Input`, and dev-only debug helpers. |
| `src/world` | The station layout, the exterior, the room dressing for each look, the atmosphere of each timeline, collisions, and `TimelineProps`. A timeline prop has one variant for each look and a select function. It morphs when the time wave passes it. |
| `src/characters` | The stylized character model (one rig, with a style for Bella, Dosh and Rourke), the shared animator, Bella's behaviour and her hologram. |
| `src/dialogue` | The dialogue runner, Bella's conversations and barks, and the text of terminals and notes. |
| `src/mission` | The hints (from the world state), the field log cards (`Knowledge.ts`), the interactable objects and the endings. |
| `src/audio` | Procedural audio with the Web Audio API. The game uses no sound files. |
| `src/fx`, `src/ui` | Particles, post-processing (ambient occlusion, bloom, colour grading), and the HTML overlay. |
| `src/world/Sky.ts`, `Scatter.ts` | The procedural sky (stars, galaxy, sun, gas giant, moons, comet) and the ground detail (terrain noise, instanced grass, pebbles, ice, ash, crystals). |

### Add content

- To add a history event, add a fact to `Facts` in `WorldState.ts`.
- To add a consequence, add a derived value to `derive()` in `Causality.ts`.
- To add an object that changes with history, call `props.prop(name, variants, select, anchor)`. The select function reads the world context and returns a variant key.
- To add a cause and effect to the log, add an entry to `CAUSAL_LINKS`.
- To add knowledge to the field log, add a fact or a question to a card in `LOG_CARDS` (`Knowledge.ts`). Keep the English simple.
- To add a conversation, add it to `BELLA_CONVERSATIONS` or to the crew lists in `crewLines.ts`. The first conversation whose condition is true plays.
