// Games played on this device, newest first (Phase 16, SPEC §6.6): the home
// page's Continue Playing and the installed app's shortcut to it. Only game
// ids, on this device; nothing goes to the server.
import * as z from "zod/mini";

import { GAMES_KEY, readCount } from "@/features/pwa/install";

export const RECENT_KEY = "kefche:recent";
/** How many games are remembered. */
export const RECENT_MAX = 12;

type RecentStorage = Pick<Storage, "getItem" | "setItem">;

const recentSchema = z.array(z.string().check(z.regex(/^[a-z0-9-]{1,40}$/)));

/** The games played here, newest first; none if storage is off or holds anything else. */
export function readRecent(storage: RecentStorage | undefined): string[] {
  try {
    const parsed = recentSchema.safeParse(JSON.parse(storage?.getItem(RECENT_KEY) ?? "[]"));
    return parsed.success ? [...new Set(parsed.data)].slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

/**
 * Puts a game first in the list (a game started here: solo, on one device or
 * in a room), and counts it toward the install banner (features/pwa/install.ts).
 */
export function noteRecent(storage: RecentStorage | undefined, id: string): void {
  try {
    const list = [id, ...readRecent(storage).filter((other) => other !== id)].slice(0, RECENT_MAX);
    storage?.setItem(RECENT_KEY, JSON.stringify(list));
    storage?.setItem(GAMES_KEY, String(readCount(storage.getItem(GAMES_KEY)) + 1));
  } catch {
    // Storage full or off: the list is a convenience.
  }
}
