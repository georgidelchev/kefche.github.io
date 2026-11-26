// Mini Soccer sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      kick: "wood-thunk",
      touch: "felt-tap",
      board: "disc-clack",
      goal: "kalimba-rise",
      conceded: "marimba-down",
      win: "marimba-win",
      lose: "marimba-lose",
      draw: "marimba-even",
    },
    () => context.settings.volume,
  );
