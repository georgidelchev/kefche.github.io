// The server's verdict on a real-time match played against bots or on one
// device (Phase 14 step 14). The page records each person's input at every
// tick (the SDK's match.ts); the match is replayed on the seed the server
// issued (private.plays) with the same seats and bots, by the SDK's
// MatchRunner, the same code the page ran. Its end and each seat's result
// must be the replay's, and its time believable.
import * as z from "zod";

import {
  canonicalJson,
  RACE_LOG_LIMITS,
  replayMatch,
  type ServerGame,
  unpackActions,
} from "./engines.ts";
import { CLOCK_SLACK, TIME_GRACE_MS, type IssuedPlay } from "./solo-play.ts";

/** A match as the player sends it (apps/web/src/features/games/plays.ts). */
export const matchRecordSchema = z.object({
  playId: z.uuid(),
  gameId: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(40),
  version: z.number().int().positive(),
  mode: z.literal("match"),
  play: z.enum(["solo-bots", "hotseat"]),
  config: z.unknown(),
  seats: z
    .array(
      z.union([
        z.object({ kind: z.literal("human") }),
        z.object({ kind: z.literal("bot"), difficulty: z.enum(["easy", "medium", "hard"]) }),
      ]),
    )
    .min(1)
    .max(8),
  ticks: z.object({
    dict: z.array(z.unknown()).max(RACE_LOG_LIMITS.dict),
    runs: z.string().max(RACE_LOG_LIMITS.runs),
  }),
  result: z.object({
    completed: z.boolean(),
    outcome: z.array(z.union([z.literal(0), z.literal(0.5), z.literal(1)])).max(8),
  }),
  durationMs: z.number().int().nonnegative(),
});
export type MatchRecord = z.infer<typeof matchRecordSchema>;

export interface MatchVerdict {
  status: "counted" | "review";
  reason: string;
  config: Record<string, unknown> | null;
  /** Each seat's result, as replayed (null when set aside). */
  outcome: number[] | null;
  /** The account's seat: the person's against bots; none on one device. */
  player: number | null;
  durationMs: number;
}

/** The match's options: every one set to a value the manifest offers (null without options). */
function matchConfig(
  options: Extract<ServerGame, { kind: "match" }>["options"],
  config: unknown,
): Record<string, unknown> | null | false {
  if (options.length === 0) return config === null || config === undefined ? null : false;
  if (typeof config !== "object" || config === null || Array.isArray(config)) return false;
  const values = config as Record<string, unknown>;
  if (Object.keys(values).length !== options.length) return false;
  return options.every((option) => option.values.some((v) => v.value === values[option.key]))
    ? values
    : false;
}

export function judgeMatch(
  game: Extract<ServerGame, { kind: "match" }>,
  play: IssuedPlay,
  record: MatchRecord,
): MatchVerdict {
  const elapsed = play.now.getTime() - play.startedAt.getTime();
  const durationMs = Math.min(record.durationMs, Math.max(0, elapsed));
  const people = record.seats.filter((s) => s.kind === "human").length;
  const player =
    record.play === "solo-bots" ? record.seats.findIndex((s) => s.kind === "human") : null;
  const review = (reason: string, config: Record<string, unknown> | null = null): MatchVerdict => ({
    status: "review",
    reason,
    config,
    outcome: null,
    player,
    durationMs,
  });

  // The setup the mode allows: one person and bots, or people only on one device.
  if (!game.modes.includes(record.play)) return review("bad-mode");
  const seatsOk =
    record.seats.length >= game.players.min &&
    record.seats.length <= game.players.max &&
    (record.play === "solo-bots" ? people === 1 : people === record.seats.length);
  if (!seatsOk) return review("bad-seats");
  const config = matchConfig(game.options, record.config);
  if (config === false) return review("bad-config");

  const ticks = unpackActions(record.ticks, game.engine.maxTicks);
  if (!ticks || ticks.length === 0) return review("bad-log", config);
  let replay: ReturnType<typeof replayMatch>;
  try {
    replay = replayMatch(
      game.engine,
      game.bots,
      config ?? undefined,
      record.seats.map((seat, i) => ({
        name: "",
        bot: seat.kind === "bot" ? seat.difficulty : null,
        team: i,
      })),
      play.seed,
      ticks,
    );
  } catch {
    return review("bad-log", config);
  }
  if (!replay || replay.runner.tick !== ticks.length) return review("replay-mismatch", config);
  if (canonicalJson(record.result.outcome) !== canonicalJson(replay.outcome)) {
    return review("replay-mismatch", config);
  }

  // No longer than since the play was issued, and no faster than the match's clock.
  const clock = ((ticks.length * 1000) / game.engine.ticksPerSecond) * CLOCK_SLACK;
  if (record.durationMs > elapsed + TIME_GRACE_MS) return review("time-mismatch", config);
  if (clock > elapsed + TIME_GRACE_MS) return review("too-fast", config);
  if (clock > record.durationMs + TIME_GRACE_MS) return review("time-mismatch", config);

  return { status: "counted", reason: "over", config, outcome: replay.outcome, player, durationMs };
}
