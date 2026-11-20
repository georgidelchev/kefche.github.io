// The arena server's real-time matches (Phase 14 step 15): a room's match of a
// match game, one Durable Object per match at /matches/<room>/<match seed>.
// Text frames only: a match's snapshots are small (a few paddles and a ball),
// and JSON keeps them readable.
//
// Client → server: hello (version, access token, room, match), then an input
// whenever the player's changes (hex of the game's input codec). Server →
// client: welcome (your seat or none, and when the match starts), snapshots
// at the game's rate, the end with placings, errors, and pong.
import { z } from "zod/mini";

import { TABLE_ERRORS, type TableErrorCode } from "./table-protocol";

export { TABLE_PING as MATCH_PING, TABLE_PONG as MATCH_PONG } from "./table-protocol";

export const MATCH_VERSION = 1;
/** Inputs a player may send in a second; past it, the socket is closed. */
export const MATCH_INPUT_RATE = 40;
/** The longest text a client may send (a hello's token makes it the longest). */
export const MATCH_TEXT_MAX = 8192 + 256;
/** The countdown before the first tick, once everyone is in (or the wait runs out). */
export const MATCH_COUNTDOWN_MS = 3000;
/** How long a match waits for its people before starting without the absent ones. */
export const MATCH_WAIT_MS = 15_000;

const errorCodes = Object.keys(TABLE_ERRORS) as [TableErrorCode, ...TableErrorCode[]];

export const matchClientText = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("hello"),
    v: z.number(),
    token: z.string().check(z.maxLength(8192)),
    room: z.string().check(z.maxLength(64)),
    match: z.string().check(z.maxLength(64)),
  }),
  z.object({ t: z.literal("input"), d: z.string().check(z.maxLength(128)) }),
]);
export type MatchClientText = z.infer<typeof matchClientText>;

export const matchServerText = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("welcome"),
    seat: z.nullable(z.number()),
    /** Milliseconds until the first tick (0: already playing). */
    startsIn: z.number(),
  }),
  /** The world as the game shows it (its engine's `snapshot`), at tick `k`. */
  z.object({ t: z.literal("snap"), k: z.number(), w: z.unknown() }),
  z.object({
    t: z.literal("end"),
    placings: z.array(z.number()),
    outcome: z.array(z.number()),
  }),
  z.object({ t: z.literal("error"), code: z.enum(errorCodes) }),
  z.object({ t: z.literal("pong") }),
]);
export type MatchServerText = z.infer<typeof matchServerText>;
