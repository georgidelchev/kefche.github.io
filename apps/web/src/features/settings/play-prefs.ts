// The player's sound, vibration and animation settings on this device (Phase
// 16, SPEC §16): a copy of the account's `user_settings` columns, written by
// the settings page and when the account's settings load, read by the game
// player for every game. Guests keep the defaults (the database's). Only the
// mute switch in the player's bar is separate (ADR-0015).
// zod/mini: ships to the browser.
import * as z from "zod/mini";

export const PLAY_PREFS_KEY = "kefche:play-prefs";

const percent = z.number().check(z.int(), z.minimum(0), z.maximum(100));
const playPrefsSchema = z.object({
  master: percent,
  music: percent,
  effects: percent,
  haptics: z.boolean(),
  /** "system" follows the device; "on" reduces motion; "off" never does. */
  motion: z.enum(["system", "on", "off"]),
});
export type PlayPrefs = z.infer<typeof playPrefsSchema>;

/** The database's defaults (`user_settings`). */
export const DEFAULT_PLAY_PREFS: PlayPrefs = {
  master: 80,
  music: 60,
  effects: 80,
  haptics: true,
  motion: "system",
};

type PrefsStorage = Pick<Storage, "getItem" | "setItem">;

const local = (): PrefsStorage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

export function readPlayPrefs(storage: PrefsStorage | undefined = local()): PlayPrefs {
  try {
    const parsed = playPrefsSchema.safeParse(
      JSON.parse(storage?.getItem(PLAY_PREFS_KEY) ?? "null"),
    );
    return parsed.success ? parsed.data : DEFAULT_PLAY_PREFS;
  } catch {
    return DEFAULT_PLAY_PREFS;
  }
}

export function writePlayPrefs(
  change: Partial<PlayPrefs>,
  storage: PrefsStorage | undefined = local(),
): void {
  const next = playPrefsSchema.safeParse({ ...readPlayPrefs(storage), ...change });
  if (!next.success) return;
  try {
    storage?.setItem(PLAY_PREFS_KEY, JSON.stringify(next.data));
  } catch {
    // Not kept: the game player uses the defaults.
  }
}

/** The account's columns as this copy holds them (values out of range are left out). */
export function fromUserSettings(row: {
  sound_master?: number;
  sound_music?: number;
  sound_effects?: number;
  haptics?: boolean;
  reduced_motion?: string;
}): Partial<PlayPrefs> {
  const out: Partial<PlayPrefs> = {};
  const pct = (n: number | undefined): number | null => {
    const parsed = percent.safeParse(n);
    return parsed.success ? parsed.data : null;
  };
  const master = pct(row.sound_master);
  const music = pct(row.sound_music);
  const effects = pct(row.sound_effects);
  if (master !== null) out.master = master;
  if (music !== null) out.music = music;
  if (effects !== null) out.effects = effects;
  if (typeof row.haptics === "boolean") out.haptics = row.haptics;
  const motion = playPrefsSchema.shape.motion.safeParse(row.reduced_motion);
  if (motion.success) out.motion = motion.data;
  return out;
}

/**
 * The level games play at, 0–1. The owner's "Quiet" level (ADR-0015) is what
 * the default settings give, and each slider scales it.
 */
export const QUIET = 0.22;
const scale = (n: number) => n / 80;
export const effectsVolume = (p: PlayPrefs): number =>
  Math.min(1, QUIET * scale(p.master) * scale(p.effects));
/** Music plays all the time, so it sits at half the effects' level. */
export const musicVolume = (p: PlayPrefs): number =>
  Math.min(1, (QUIET / 2) * scale(p.master) * (p.music / 60));

/** Whether games reduce motion: the setting, or the device's when it says "system". */
export const reducesMotion = (p: PlayPrefs): boolean =>
  p.motion === "on" ||
  (p.motion === "system" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/** What the game player hands every game (`GameContext.settings`). */
export function gameSettingsFrom(p: PlayPrefs = readPlayPrefs()) {
  return { volume: effectsVolume(p), haptics: p.haptics, reducedMotion: reducesMotion(p) };
}
