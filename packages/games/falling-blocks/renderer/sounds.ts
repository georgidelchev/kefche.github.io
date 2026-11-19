// Falling Blocks sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      move: "felt-tap",
      lock: "wood-block",
      clear: "kalimba-rise",
      four: "kalimba-win",
      garbage: "marimba-down",
      over: "marimba-lose",
    },
    () => context.settings.volume,
  );
