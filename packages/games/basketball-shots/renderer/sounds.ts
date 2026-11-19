// Basketball Shots sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      shoot: "swish",
      make: "kalimba-rise",
      rim: "disc-clack",
      board: "wood-thunk",
      bounce: "felt-tap",
      buzzer: "marimba-win",
    },
    () => context.settings.volume,
  );
