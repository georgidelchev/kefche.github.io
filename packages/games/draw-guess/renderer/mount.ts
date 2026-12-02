// Draw & Guess entry for the player: the blocklist loads first (an
// offensive guess is shown only to its guesser, ADR-0050; Hindi, Japanese
// and Chinese have theirs in the engine, `isBlockedText`), then a turn
// session drives the match on the arena server's table (the word is
// secret, and the table relays the drawing) and React renders it.
import { createElement } from "react";
import { createRoot } from "react-dom/client";

import { isWordLang } from "@kefche/game-sdk";
import { runTurnGame, type GameContext, type GameInstance } from "@kefche/game-sdk/browser";
import { WordsWaiting } from "@kefche/game-sdk/react";
import { loadLexicons } from "@kefche/lexicons/browser";

import { configFrom, engine } from "../engine";
import { manifest } from "../manifest";
import { Game } from "./Game";
import { createSounds } from "./sounds";

export function mount(container: HTMLElement, context: GameContext): GameInstance {
  const root = createRoot(container);
  const sounds = createSounds(context);
  sounds.preload();
  const config = configFrom(context.match?.config);
  return runTurnGame(context, {
    engine,
    config,
    ready: async () => {
      if (isWordLang(config.pack)) await loadLexicons(config.pack, manifest.lexicons);
    },
    waiting(status, retry) {
      root.render(createElement(WordsWaiting, { context: context, status, retry }));
    },
    createBotWorker: () =>
      new Worker(new URL("./bots.worker.ts", import.meta.url), { type: "module" }),
    render({ seed, session, store }) {
      // A new key (seed) remounts the game for a fresh match.
      root.render(createElement(Game, { key: seed, context, store, session, sounds }));
    },
    dispose() {
      root.unmount();
      sounds.dispose();
    },
  });
}
