import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/400-italic.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/share-tech-mono/400.css';
import '@fontsource/michroma/400.css';
import { Game } from './core/Game';
import { useTestSave } from './core/Save';

/** The signs and screens draw text on canvases when the world is built, so load the fonts first. */
async function loadFonts(): Promise<void> {
  const faces = ['700 32px "Chakra Petch"', '600 32px "Chakra Petch"', '400 32px "Share Tech Mono"', '400 32px "Barlow"'];
  // Do not wait forever: with no fonts, the game still runs with the fallback font.
  const timeout = new Promise<void>((r) => setTimeout(r, 3000));
  await Promise.race([Promise.all(faces.map((f) => document.fonts.load(f))).then(() => undefined), timeout]);
}

// Development only: open the page with ?test to play on a separate save slot.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('test')) useTestSave();

void loadFonts().then(() => {
  const container = document.getElementById('app')!;
  const game = new Game(container);
  game.start();
  if (import.meta.env.DEV) {
    void import('./core/debug').then((m) => m.installDebug(game));
  }
});
