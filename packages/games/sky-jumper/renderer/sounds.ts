// Sky Jumper sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      bounce: "small-bubble",
      spring: "kalimba-rise",
      fall: "marimba-lose",
    },
    () => context.settings.volume,
  );
