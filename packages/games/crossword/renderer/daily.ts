// Mini Crossword's records on this device. Pure, but for reading and
// writing the game's own storage.
// - Each day's game in each language, as it goes (its actions and the time
//   spent so far), so leaving the page carries on where it was, and a
//   finished day isn't played again.
// - A guest's streak, kept the way the server keeps an account's
//   (finish_daily_crossword): days in a row solved, games played and won,
//   and the wins by time.
import type { DailyStreak, GameStorage } from "@kefche/game-sdk/browser";

import type { Action, Pack } from "../engine";

/** The wins by time: under each of these (in ms), and longer. */
export const SPREAD_LIMITS = [60_000, 120_000, 180_000, 300_000, 600_000] as const;
export const SPREAD_SLOTS = SPREAD_LIMITS.length + 1;

/** The spread slot (0-based) of a win in `ms`. */
export const spreadSlot = (ms: number): number => {
  const i = SPREAD_LIMITS.findIndex((limit) => ms < limit);
  return i === -1 ? SPREAD_LIMITS.length : i;
};

export interface SavedDay {
  /** The puzzle the day had when it was begun. */
  puzzle: string;
  actions: Action[];
  /** Time spent on it before this visit. */
  ms: number;
  over: boolean;
}

const dayKey = (pack: Pack, day: string) => `day:${pack}:${day}`;
const streakKey = (pack: Pack) => `streak:${pack}`;
const MAX_SAVED = 2000;

export function readDay(storage: GameStorage, pack: Pack, day: string): SavedDay | null {
  try {
    const raw = JSON.parse(storage.get(dayKey(pack, day)) ?? "null") as Partial<SavedDay> | null;
    if (
      !raw ||
      typeof raw.puzzle !== "string" ||
      !Array.isArray(raw.actions) ||
      raw.actions.length > MAX_SAVED ||
      typeof raw.ms !== "number" ||
      !Number.isFinite(raw.ms) ||
      raw.ms < 0
    )
      return null;
    // Each action is checked again by the engine as it's replayed.
    return { puzzle: raw.puzzle, actions: raw.actions, ms: raw.ms, over: raw.over === true };
  } catch {
    return null;
  }
}

export function saveDay(storage: GameStorage, pack: Pack, day: string, saved: SavedDay): void {
  storage.set(dayKey(pack, day), JSON.stringify(saved));
}

/** A guest's streak, with the day they last solved one. */
interface LocalStreak extends DailyStreak {
  lastWon: string | null;
}

const EMPTY: LocalStreak = {
  current: 0,
  best: 0,
  played: 0,
  won: 0,
  spread: Array.from({ length: SPREAD_SLOTS }, () => 0),
  lastDay: null,
  lastWon: null,
};

/** The UTC day before `day` (YYYY-MM-DD). */
export const dayBefore = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

function readLocal(storage: GameStorage, pack: Pack): LocalStreak {
  try {
    const raw = JSON.parse(storage.get(streakKey(pack)) ?? "null") as Partial<LocalStreak> | null;
    if (!raw) return EMPTY;
    const n = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);
    const day = (v: unknown) => (typeof v === "string" ? v : null);
    const spread = Array.isArray(raw.spread) ? raw.spread : [];
    return {
      current: n(raw.current),
      best: n(raw.best),
      played: n(raw.played),
      won: n(raw.won),
      spread: Array.from({ length: SPREAD_SLOTS }, (_, i) => n(spread[i])),
      lastDay: day(raw.lastDay),
      lastWon: day(raw.lastWon),
    };
  } catch {
    return EMPTY;
  }
}

/** A streak as it stands on `today`: one not carried on since yesterday has ended. */
const shown = (s: LocalStreak, today: string): DailyStreak => ({
  current: s.lastWon === today || s.lastWon === dayBefore(today) ? s.current : 0,
  best: s.best,
  played: s.played,
  won: s.won,
  spread: s.spread,
  lastDay: s.lastDay,
});

export const localStreak = (storage: GameStorage, pack: Pack, today: string): DailyStreak =>
  shown(readLocal(storage, pack), today);

/** Records a guest's finished day (once a day); the streak after it. */
export function recordLocal(
  storage: GameStorage,
  pack: Pack,
  day: string,
  won: boolean,
  ms: number,
): DailyStreak {
  const s = readLocal(storage, pack);
  if (s.lastDay === day) return shown(s, day);
  const carried = s.lastWon === dayBefore(day);
  const current = won ? (carried ? s.current + 1 : 1) : 0;
  const slot = spreadSlot(ms);
  const next: LocalStreak = {
    current,
    best: Math.max(s.best, current),
    played: s.played + 1,
    won: s.won + (won ? 1 : 0),
    spread: s.spread.map((v, i) => (won && i === slot ? v + 1 : v)),
    lastDay: day,
    lastWon: won ? day : s.lastWon,
  };
  storage.set(streakKey(pack), JSON.stringify(next));
  return shown(next, day);
}

/** Today's UTC day, YYYY-MM-DD. */
export const utcToday = (now = Date.now()): string => new Date(now).toISOString().slice(0, 10);

/** Milliseconds until the next UTC midnight, when the puzzle changes. */
export function untilNext(now = Date.now()): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - now;
}
