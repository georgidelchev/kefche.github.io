// Bird Hop sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      hop: "small-bubble",
      pass: "kalimba-rise",
      crash: "marimba-lose",
    },
    () => context.settings.volume,
  );
