// Kart Race sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      beep: "marimba",
      item: "small-bubble",
      use: "swish",
      spin: "wood-thunk",
      lap: "kalimba-rise",
      home: "kalimba-win",
      win: "marimba-win",
      lose: "marimba-lose",
      draw: "marimba-even",
    },
    () => context.settings.volume,
  );
