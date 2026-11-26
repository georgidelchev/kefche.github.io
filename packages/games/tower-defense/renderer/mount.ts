// Tower Defense Co-op entry for the player: renders the match into the container.
// The setup screen (or the room) gives the seats: against a bot, two on one
// device, or online.
import { createElement } from "react";
import { createRoot } from "react-dom/client";

import type { GameContext, GameInstance, MatchSession } from "@kefche/game-sdk/browser";

import { Game, type GameHandle } from "./Game";
import { createSounds } from "./sounds";

import type { Input, Snapshot } from "../engine";

export function mount(container: HTMLElement, context: GameContext): GameInstance {
  const root = createRoot(container);
  let session: MatchSession<Input, Snapshot> | null = null;
  const handle: GameHandle = {
    attach(next) {
      session = next;
    },
  };
  const sounds = createSounds(context);
  sounds.preload();
  const render = (seed: string) => {
    // A new key (seed) remounts the game for a fresh match.
    root.render(createElement(Game, { key: seed, context: { ...context, seed }, handle, sounds }));
  };
  render(context.seed);
  context.report({ type: "start" });
  return {
    pause() {
      session?.pause();
    },
    resume() {
      session?.resume();
    },
    restart(seed) {
      render(seed);
      context.report({ type: "start" });
    },
    destroy() {
      root.unmount();
      sounds.dispose();
    },
  };
}
