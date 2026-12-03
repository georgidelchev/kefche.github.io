// Pieces the offline player (GamePlayer) and online matches share.
import { useEffect, useRef, type ReactNode } from "react";

import type { GameCategory, GameResult } from "@kefche/game-sdk";
import {
  CATEGORY_MOOD,
  createMusic,
  createSoundService,
  HAPTICS,
  vibrate,
  vibratedWithin,
  type GameStorage,
  type Music,
} from "@kefche/game-sdk/browser";

import { effectsVolume, musicVolume, readPlayPrefs } from "@/features/settings/play-prefs";

/** Every game's settings, from the player's (play-prefs.ts). */
export { gameSettingsFrom } from "@/features/settings/play-prefs";

export function gameStorage(id: string): GameStorage {
  return {
    get: (key) => {
      try {
        return localStorage.getItem(`kefche:game:${id}:${key}`);
      } catch {
        return null;
      }
    },
    set: (key, value) => {
      try {
        if (value === null) localStorage.removeItem(`kefche:game:${id}:${key}`);
        else localStorage.setItem(`kefche:game:${id}:${key}`, value);
      } catch {
        // Not saved; the game goes on.
      }
    },
  };
}

export function createLowTimeSound() {
  // The owner's pick in the Phase 4 sound picker.
  return createSoundService({ low: "tick-tock" }, () => effectsVolume(readPlayPrefs()));
}

/**
 * The end of a game on this device, felt (SPEC §16): a win or a loss for the
 * player here, unless the game just buzzed for it itself. `seats`: the
 * seats played here (none for a solo game without seats).
 */
export function buzzForResult(result: GameResult, seats: readonly number[]): void {
  const { haptics } = readPlayPrefs();
  if (!haptics || vibratedWithin(1500)) return;
  const outcome = result.outcome;
  const mine = outcome ? seats.map((seat) => outcome[seat]).filter((o) => o !== undefined) : [];
  if (mine.some((o) => o === 1) || (!outcome && result.completed)) vibrate(HAPTICS.win, true);
  else if (mine.length > 0 && mine.every((o) => o === 0)) vibrate(HAPTICS.lose, true);
}

/**
 * The category's background music (Phase 16), playing while `on` (a game
 * is on, not paused or over). It follows the Music slider and the mute
 * switch as it plays.
 */
export function useGameMusic(category: GameCategory, on: boolean) {
  const musicRef = useRef<Music | null>(null);
  useEffect(() => {
    const made = createMusic(CATEGORY_MOOD[category], () => musicVolume(readPlayPrefs()));
    musicRef.current = made;
    return () => {
      made.dispose();
      musicRef.current = null;
    };
  }, [category]);
  useEffect(() => {
    if (on) musicRef.current?.start();
    else musicRef.current?.stop();
  }, [on, category]);
}

/** While a game is open: no page scroll, and the screen stays awake. */
export function useGameScreen(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    let lock: WakeLockSentinel | null = null;
    let released = false;
    // Not every browser has the Wake Lock API.
    if ("wakeLock" in navigator) {
      void navigator.wakeLock.request("screen").then(
        (sentinel) => {
          if (released) void sentinel.release();
          else lock = sentinel;
        },
        () => undefined,
      );
    }
    return () => {
      root.style.overflow = "";
      released = true;
      void lock?.release();
    };
  }, [open]);
}

export function Overlay({
  children,
  placement = "cover",
}: {
  children: ReactNode;
  placement?: "cover" | "bottom";
}) {
  return placement === "cover" ? (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-bg/90 p-6 text-center backdrop-blur-sm">
      {children}
    </div>
  ) : (
    <div className="absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-center gap-3 border-t border-border bg-surface/95 p-4 text-center shadow-[0_-8px_24px_rgb(0_0_0/0.12)] backdrop-blur-sm [&>p]:basis-full">
      {children}
    </div>
  );
}
