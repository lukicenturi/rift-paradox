/**
 * Debug helpers for development builds only (see main.ts).
 * They drive the game from the browser console: step frames, teleport, shift time, use objects.
 */
import type { Game } from './Game';
import type { Timeline } from '../state/types';
import type { FactKey, Facts } from '../state/WorldState';

export function installDebug(g: Game): void {
  // The game uses private members; the console helpers reach them on purpose.
  const G = g as unknown as Record<string, any>;
  const step = (n = 1) => {
    G.clock.getDelta = () => 1 / 30;
    for (let i = 0; i < n; i++) G.frame();
  };
  const dbg = {
    g,
    step,
    begin: () => G.mode === 'start' && G.begin(false),
    talk: (who: 'bella' | 'dosh' | 'rourke') => G.talkTo(who),
    obj: () => document.querySelector('#objective .text')?.textContent,
    tp: (x: number, z: number, yaw = 0, pitch = 0) => {
      g.player.reset(x, z, yaw);
      g.player.pitch = pitch;
      step(2);
    },
    go: (t: Timeline) => {
      G.requestTimeline(t);
      step(50);
      return g.timeline.current;
    },
    use: (id: string) => {
      const it = g.interaction.items.find((i) => i.id === id)!;
      const c = g.causal.context(g.timeline.playerTimeline);
      const label = it.label(c);
      if (label) it.use(c);
      step(3);
      g.ui.show('#reader', false);
      if (G.mode === 'reader') G.mode = 'play';
      return label;
    },
    finish: (choice = 0) => {
      let n = 0;
      while (g.dialogue.active && n++ < 300) {
        if (g.dialogue.choices) g.dialogue.choose(choice);
        else {
          g.dialogue.lineTime = 999;
          g.dialogue.advance();
        }
        step(1);
      }
    },
    /** Start or continue, skip the intro, hide the HUD, and look from a fixed camera. */
    view: (x: number, z: number, yaw: number, pitch: number, fov = 70, t?: Timeline) => {
      if (G.mode === 'start') {
        const cont = document.getElementById('btn-continue')!;
        (cont.classList.contains('hidden') ? document.getElementById('btn-start')! : cont).click();
      }
      G.introTime = -1;
      g.renderer.domElement.style.filter = '';
      g.world.set('pastUnlocked', true, 'present');
      g.world.set('futureUnlocked', true, 'present');
      document.getElementById('hud')!.style.visibility = 'hidden';
      if (t) dbg.go(t);
      dbg.tp(x, z, yaw, pitch);
      step(20);
      g.camera.fov = fov;
      g.camera.updateProjectionMatrix();
      g.post.render(0.016);
    },
    set: (o: Partial<Facts>) => {
      for (const [k, v] of Object.entries(o)) g.world.set(k as FactKey, v as Facts[FactKey], 'past');
      g.props.snapAll(g.timeline.current);
    },
  };
  (window as unknown as { dbg: typeof dbg }).dbg = dbg;
}
