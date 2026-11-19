// The race relay's wire protocol (Phase 14, ADR-0055): during a race in a
// room, each racer's browser passes small frames to the others through the
// arena server (a Durable Object per room's race): where its player is, for
// ghosts (Bird Hop, Downhill Ski), or what it sends them (Falling Blocks'
// garbage lines). The relay only passes frames on: nothing is stored,
// checked or reported, and a frame sent while disconnected is lost. All
// frames are JSON text.
//
// Client → relay
//   {"t":"hello","v":1,"token":"<Supabase access token>","room":"<uuid>","match":"<room seed>"}   first, within 5 s
//   {"t":"relay","d":<anything>}       at most RACE_RELAY_MAX characters, RACE_RELAY_RATE a second
//   {"t":"ping"}                       every 20 s; answered without waking the relay
//
// Relay → client
//   {"t":"welcome","seat":<n>|null}    null: watching (a spectator), who can't send
//   {"t":"relay","seat":<n>,"d":<anything>}   another racer's frame, as it came
//   {"t":"error","code":"<stable code>"}      (TABLE_ERRORS) the relay then closes the socket
//   {"t":"pong"}

import { z } from "zod/mini";

import { TABLE_ERRORS, type TableErrorCode } from "./table-protocol";

export { TABLE_PING as RACE_RELAY_PING, TABLE_PONG as RACE_RELAY_PONG } from "./table-protocol";

export const RACE_RELAY_VERSION = 1;
/** The longest frame a racer may send (its JSON text, envelope included). */
export const RACE_RELAY_MAX = 1024;
/** Frames a racer may send in a second; past it, the socket is closed. */
export const RACE_RELAY_RATE = 20;

const errorCodes = Object.keys(TABLE_ERRORS) as [TableErrorCode, ...TableErrorCode[]];

export const raceRelayClientText = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("hello"),
    v: z.number(),
    token: z.string().check(z.maxLength(8192)),
    room: z.string().check(z.maxLength(64)),
    match: z.string().check(z.maxLength(64)),
  }),
  z.object({ t: z.literal("relay"), d: z.unknown() }),
]);
export type RaceRelayClientText = z.infer<typeof raceRelayClientText>;

export const raceRelayServerText = z.discriminatedUnion("t", [
  z.object({ t: z.literal("welcome"), seat: z.nullable(z.number()) }),
  z.object({ t: z.literal("relay"), seat: z.number(), d: z.unknown() }),
  z.object({ t: z.literal("error"), code: z.enum(errorCodes) }),
  z.object({ t: z.literal("pong") }),
]);
export type RaceRelayServerText = z.infer<typeof raceRelayServerText>;
