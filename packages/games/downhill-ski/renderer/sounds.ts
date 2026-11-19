// Downhill Ski sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      gate: "small-bubble",
      miss: "marimba-down",
      finish: "kalimba-win",
    },
    () => context.settings.volume,
  );
