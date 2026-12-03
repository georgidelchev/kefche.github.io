// When to offer installing the site (Phase 16, SPEC §16): a small banner after
// the 2nd visit or the 3rd game started on this device, never once installed,
// and not again for 30 days after "Not now". Pure: the client passes what it
// read from storage and the browser.

export const VISITS_KEY = "kefche:visits";
export const GAMES_KEY = "kefche:games-started";
export const DISMISSED_KEY = "kefche:install-dismissed";
/** Set for this tab's session once its visit is counted. */
export const SESSION_KEY = "kefche:visit-counted";

export const VISITS_BEFORE = 2;
export const GAMES_BEFORE = 3;
export const QUIET_MS = 30 * 24 * 60 * 60 * 1000;

/** How this browser installs: its own prompt, the iOS Share menu, or not at all. */
export type InstallWay = "prompt" | "ios" | null;

export interface InstallState {
  /** Already running as an installed app. */
  standalone: boolean;
  way: InstallWay;
  visits: number;
  games: number;
  /** When "Not now" was last pressed (ms), if ever. */
  dismissedAt: number | null;
  now: number;
}

export function shouldOffer(s: InstallState): boolean {
  if (s.standalone || s.way === null) return false;
  if (s.dismissedAt !== null && s.now - s.dismissedAt < QUIET_MS) return false;
  return s.visits >= VISITS_BEFORE || s.games >= GAMES_BEFORE;
}

/** iPhone, iPod or iPad (an iPad asks as a Mac with a touch screen). */
export const isIos = (userAgent: string, maxTouchPoints: number): boolean =>
  /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1);

/** A count kept in storage: a non-negative whole number, or 0. */
export function readCount(raw: string | null): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 0;
}
