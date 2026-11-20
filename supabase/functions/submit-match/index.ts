// submit-match: the server's result for every game that counts (SPEC §12.5).
// No client says who won or what it scored.
//
// - Rated games (Phase 6, chess; Phase 11, other turn games): the function
//   replays the actions the players recorded (rated_action: their own seat,
//   the server's time) with chess.js or the game's own engine, runs both
//   clocks from those times and works the result out itself
//   (_shared/chess-rated.ts, _shared/turn-rated.ts). It stores the match and
//   both players' new Glicko-2 ratings once (_shared/glicko2.ts).
// - An account's own games (Phase 7): the player sends the record of a game
//   played on a seed the server issued (start_play). The function replays it
//   with the game's own engine (_shared/engines.ts), checks the result and
//   the times (_shared/solo-play.ts, _shared/turn-play.ts), and stores the
//   match and the stats once. A real-time game's solo arena sends each life
//   (Phase 9), replayed tick by tick (_shared/arena-solo.ts).
// - Rooms (Phase 7): each account in an online casual game reports the
//   result it saw, and the match counts when the reports agree. Each racer's
//   moves are replayed on the room's seed (_shared/room-play.ts).
// - Online arenas (Phase 9): the arena server ran the game, so it reports
//   each account's life as it ends (_shared/arena-play.ts), with its own
//   secret; each life is a match, counted for the stats and XP, and goes on
//   the game's score boards.
// A game that doesn't replay is stored for review and counts for nothing.
// After a counted game, every account in it gets the achievements its stats
// now reach (_shared/achievements.ts), and each answer below also carries
// "rewards" for the asking player (match_rewards): the XP that game earned
// them, their total since, the achievements it unlocked and their best in
// that game; null while there's no match yet. A game played alone also goes
// on its leaderboards (_shared/leaderboards.ts), and its first answer says
// the player's places on them ("places").
// Guests send nothing (Phase 7 Q2): they're refused with account_required.
//
// POST, Authorization: Bearer <a player's access token>
//   Body: { "roomId": "<uuid>", "seed": "<the match's seed>" }: a rated game.
//   → { "pending": true, "retryInMs": n } while the game is still on, or
//     { "matchId", "status", "reason", "outcome", "ratings": [{ "before", "after" }] }
//   Body: { "play": <record> }: an account's own game (apps/web/src/features/games/plays.ts),
//   alone ("solo"), against bots ("solo-bots"), on one device ("hotseat"), or a
//   life in a real-time game's solo arena ("arena", _shared/arena-solo.ts).
//   → { "matchId", "status", "reason", "score", "timeMs", "assisted", "outcome" }
//   Body: { "room": { roomId, seed, result } }: an online casual game's result.
//   → { "matchId" } once decided, or { "matchId": null } while others may still report
//   Body: { "race": { roomId, seed, log } }: a racer's moves.
//   → { "matchId", "status", "reason", "score", "timeMs" }
//   Body: { "tableResult": { roomId, seed } }: the player's record of a table's match.
//   → { "matchId", "rewards" } once the table has reported, or { "matchId": null, "pending": true }
// POST, Authorization: Bearer <ARENA_SECRET>, from the arena server
//   Body: { "arena": { gameId, version, lives: [{ life, userId, arena, score, kills, durationMs, end }] } }
//   → { "recorded": n } (guests' lives aren't recorded)
//   Body: { "table": { roomId, match, gameId, version, seed, moves, timedOut } }: a
//   table's finished match (Phase 12), replayed from its seed (_shared/table-play.ts).
//   → { "matchId" }
//   Body: { "roomMatch": { roomId, match, gameId, version, ticks } }: a room's real-time
//   match (Phase 14), replayed tick by tick (_shared/match-play.ts).
//   → { "matchId" }
// POST, Authorization: Bearer <SUBMIT_MATCH_SECRET>, from pg_cron
//   Body: { "sweep": true }: decides rated games whose room is gone.
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import * as z from "zod";

import { rewardsFor, unlockForMatch } from "../_shared/achievements.ts";
import { arenaBoardEntries, arenaReportSchema } from "../_shared/arena-play.ts";
import { arenaLifeRecordSchema, judgeArena } from "../_shared/arena-solo.ts";
import {
  judgeMatch,
  judgeRoomMatch,
  matchRecordSchema,
  roomMatchReportSchema,
  type MatchRoom,
} from "../_shared/match-play.ts";
import { judgeTable, tableReportSchema, tableRoomSchema } from "../_shared/table-play.ts";
import { decide, type Verdict } from "../_shared/chess-rated.ts";
import { GAMES, readyLexicons } from "../_shared/engines.ts";
import { rate } from "../_shared/glicko2.ts";
import { decideTurn } from "../_shared/turn-rated.ts";
import { bearer, env, fail, json, log } from "../_shared/http.ts";
import {
  judgeRace,
  RACE_COUNTDOWN_MS,
  raceConfig,
  raceLogSchema,
  roomResultSchema,
  roomSettingsSchema,
  roomTimer,
} from "../_shared/room-play.ts";
import {
  boardEntries,
  type BoardEntry,
  playedAsDaily,
  submitDaily,
  submitToBoards,
} from "../_shared/leaderboards.ts";
import { dailyClaimOf, judgeSolo, soloRecordSchema, type DailyKind } from "../_shared/solo-play.ts";
import { judgeTurn, turnRecordSchema } from "../_shared/turn-play.ts";

const playerBody = z.object({ roomId: z.uuid(), seed: z.string().min(1).max(64) });
const sweepBody = z.object({ sweep: z.literal(true) });
const playBody = z.object({
  play: z.discriminatedUnion("mode", [
    soloRecordSchema,
    turnRecordSchema,
    arenaLifeRecordSchema,
    matchRecordSchema,
  ]),
});
const roomBody = z.object({ room: roomResultSchema });
const raceBody = z.object({ race: raceLogSchema });
const tableResultBody = z.object({
  tableResult: z.object({ roomId: z.uuid(), seed: z.string().min(1).max(64) }),
});

const roomSchema = z.object({
  roomId: z.uuid(),
  gameId: z.string(),
  gameVersion: z.number().int(),
  rated: z.boolean(),
  settings: z.unknown(),
  seat: z.number().int(),
  seats: z.array(
    z.object({ seat: z.number().int(), userId: z.uuid().nullable(), bot: z.string().nullable() }),
  ),
  now: z.string(),
});

const playSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  gameId: z.string(),
  gameVersion: z.number().int(),
  seed: z.string(),
  startedAt: z.string(),
  matchId: z.uuid().nullable(),
  /** The day of the daily challenge it was issued for, or null. */
  daily: z.string().nullable(),
  now: z.string(),
});

const ratingSchema = z.object({
  rating: z.number(),
  rd: z.number(),
  volatility: z.number(),
  games: z.number().int(),
});
const loadedSchema = z.object({
  id: z.uuid(),
  gameId: z.string(),
  pool: z.string(),
  seed: z.string(),
  /** The room's options: the engine config, for games other than chess. */
  config: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).catch({}),
  timer: z.object({ kind: z.literal("clock"), base: z.number(), increment: z.number() }),
  players: z.array(z.uuid()).length(2),
  names: z.array(z.string()).length(2),
  startedAt: z.string(),
  matchId: z.uuid().nullable(),
  now: z.string(),
  ratings: z.array(ratingSchema).length(2),
  moves: z.array(z.object({ seat: z.number().int(), action: z.unknown(), at: z.string() })),
});
type Loaded = z.infer<typeof loadedSchema>;

type Settled =
  | { pending: true; retryInMs: number }
  | {
      matchId: string;
      status: "counted" | "review";
      reason: string;
      outcome: [number, number];
      ratings: { before: number; after: number | null }[];
    };

/** Constant-time comparison, so the secret can't be guessed byte by byte. */
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function load(
  admin: SupabaseClient,
  key: { game: string } | { room: string; seed: string },
): Promise<Loaded | null> {
  const { data, error } = await admin.rpc("rated_game_load", {
    p_game: "game" in key ? key.game : null,
    p_room: "room" in key ? key.room : null,
    p_seed: "seed" in key ? key.seed : null,
  });
  if (error) throw new Error(`rated_game_load: ${error.message}`);
  if (data === null) return null;
  return loadedSchema.parse(data);
}

/** The result already stored for a match (the other player asked first). */
async function stored(admin: SupabaseClient, matchId: string): Promise<Settled> {
  const [match, players] = await Promise.all([
    admin.from("matches").select("status, reason").eq("id", matchId).single(),
    admin
      .from("match_participants")
      .select("seat, outcome, rating_before, rating_after")
      .eq("match_id", matchId)
      .order("seat"),
  ]);
  if (match.error || players.error) {
    throw new Error(`stored match: ${(match.error ?? players.error)?.message ?? ""}`);
  }
  const rows = players.data;
  return {
    matchId,
    // A result an admin rejected or annulled (Phase 10) counts as little as one in review.
    status: match.data.status === "counted" ? "counted" : "review",
    reason: match.data.reason,
    outcome: [Number(rows[0]?.outcome ?? 0), Number(rows[1]?.outcome ?? 0)],
    ratings: rows.map((r) => ({ before: r.rating_before ?? 1500, after: r.rating_after })),
  };
}

/**
 * A daily puzzle's day in a config (Word of the Day's word, the Mini
 * Crossword's puzzle) is the real one: the server's for that language and
 * day, today or yesterday (UTC), so a game begun before midnight can still
 * finish. No day in it holds too.
 */
async function dailyPuzzleHolds(
  admin: SupabaseClient,
  kind: DailyKind | null,
  config: Record<string, unknown> | null,
  now: Date,
): Promise<boolean> {
  if (config === null || !("daily" in config)) return true;
  const claim = kind ? dailyClaimOf(kind, config) : null;
  if (!claim) return false;
  const today = now.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
  if (claim.day !== today && claim.day !== yesterday) return false;
  if (claim.kind === "word") {
    const row = await admin
      .from("words_of_the_day")
      .select("word")
      .eq("locale", claim.pack)
      .eq("day", claim.day)
      .maybeSingle();
    if (row.error) throw new Error(`word of the day: ${row.error.message}`);
    return row.data?.word === claim.word;
  }
  const row = await admin
    .from("daily_crosswords")
    .select("puzzle")
    .eq("locale", claim.pack)
    .eq("day", claim.day)
    .maybeSingle();
  if (row.error) throw new Error(`daily crossword: ${row.error.message}`);
  return row.data?.puzzle === claim.puzzle;
}

/** Decides the game and, once it's over, stores the result (retrying if a rating moved meanwhile). */
async function settle(admin: SupabaseClient, game: Loaded, attempt = 0): Promise<Settled> {
  if (game.matchId) return stored(admin, game.matchId);
  const rated = {
    clock: { base: game.timer.base, increment: game.timer.increment },
    startedAt: new Date(game.startedAt),
    names: [game.names[0] ?? "?", game.names[1] ?? "?"] as const,
    pool: game.pool,
  };
  const recorded = game.moves.map((m) => ({ seat: m.seat, action: m.action, at: new Date(m.at) }));
  const now = new Date(game.now);
  const engine = GAMES.get(game.gameId);
  if (engine) await readyLexicons(engine);
  let verdict: Verdict;
  if (game.gameId === "chess") verdict = decide(rated, recorded, now);
  else if (engine?.kind === "turn") {
    const config = raceConfig(engine.options, game.config);
    verdict = decideTurn(engine.engine, config ?? undefined, game.seed, rated, recorded, now);
  } else throw new Error(`rated game of ${game.gameId}, which has no turn engine`);
  if (!verdict.over) {
    return {
      pending: true,
      retryInMs: Math.max(1000, verdict.flagAt.getTime() - new Date(game.now).getTime()),
    };
  }
  const status = verdict.refused > 0 ? "review" : "counted";
  const [white, black] = game.ratings as [Loaded["ratings"][0], Loaded["ratings"][0]];
  const next = [
    rate(white, [{ opponent: black, score: verdict.outcome[0] }]),
    rate(black, [{ opponent: white, score: verdict.outcome[1] }]),
  ];
  const { data, error } = await admin.rpc("rated_game_record", {
    p_game: game.id,
    p_result: {
      status,
      reason: verdict.reason,
      pgn: verdict.pgn,
      endedAt: verdict.endedAt.toISOString(),
      outcome: verdict.outcome,
      ratings: next.map((r, seat) => ({ ...r, gamesBefore: game.ratings[seat]?.games ?? 0 })),
    },
  });
  if (error?.message === "ratings_changed" && attempt < 2) {
    const fresh = await load(admin, { game: game.id });
    if (fresh) return settle(admin, fresh, attempt + 1);
  }
  if (error) throw new Error(`rated_game_record: ${error.message}`);
  log("info", "rated_game", { game: game.id, match: data, status, reason: verdict.reason });
  const matchId = z.uuid().parse(data);
  if (status === "counted") await unlockForMatch(admin, matchId);
  return {
    matchId,
    status,
    reason: verdict.reason,
    outcome: verdict.outcome,
    ratings: game.ratings.map((r, seat) => ({
      before: r.rating,
      after: status === "counted" ? (next[seat]?.rating ?? null) : null,
    })),
  };
}

/** What a play's player hears back: the verdict and their own part in it. */
interface PlayAnswer {
  matchId: string;
  status: string;
  reason: string;
  score: number | null;
  timeMs: number | null;
  assisted: boolean;
  /** Their result in a turn game (1 win, 0.5 draw, 0 loss); null alone or on one device. */
  outcome: number | null;
}

/** A stored match's answer for this player (their record was sent again). */
async function storedAnswer(
  admin: SupabaseClient,
  user: User,
  matchId: string,
): Promise<PlayAnswer> {
  const { data, error } = await admin
    .from("matches")
    .select("status, reason, match_participants(user_id, score, time_ms, assisted, outcome)")
    .eq("id", matchId)
    .single();
  if (error) throw new Error(`stored match: ${error.message}`);
  const own = data.match_participants.find((p) => p.user_id === user.id);
  return {
    matchId,
    status: data.status === "counted" ? "counted" : "review",
    reason: data.reason,
    score: own?.score ?? null,
    timeMs: own?.time_ms ?? null,
    assisted: own?.assisted ?? false,
    outcome: own?.outcome === null || own?.outcome === undefined ? null : Number(own.outcome),
  };
}

/** An account's own game: replayed, judged and stored once. */
async function submitPlay(admin: SupabaseClient, user: User, body: unknown): Promise<Response> {
  const parsed = playBody.safeParse(body);
  if (!parsed.success) return fail("bad_request", 400);
  const record = parsed.data.play;
  if (user.is_anonymous) return fail("account_required", 403);
  const loaded = await admin.rpc("play_load", { p_play: record.playId });
  if (loaded.error) throw new Error(`play_load: ${loaded.error.message}`);
  if (loaded.data === null) return fail("play_not_found", 404);
  const play = playSchema.parse(loaded.data);
  if (play.userId !== user.id) return fail("play_not_found", 404);
  if (play.matchId) {
    return json({
      ...(await storedAnswer(admin, user, play.matchId)),
      rewards: await rewardsFor(admin, play.matchId, user.id),
    });
  }
  const game = GAMES.get(play.gameId);
  if (!game || record.gameId !== play.gameId) return fail("bad_request", 400);
  await readyLexicons(game);
  // A game updated since the play began is played to its old rules: it can't be judged.
  if (record.version !== play.gameVersion || game.version !== play.gameVersion) {
    return fail("game_updated", 409);
  }
  const issued = { seed: play.seed, startedAt: new Date(play.startedAt), now: new Date(play.now) };
  // The daily challenge: its day's settings (step 11).
  let daily: { day: string; config: Record<string, unknown> } | null = null;
  if (play.daily) {
    const row = await admin
      .from("daily_challenges")
      .select("config")
      .eq("day", play.daily)
      .single();
    if (row.error) throw new Error(`daily challenge: ${row.error.message}`);
    daily = { day: play.daily, config: (row.data.config ?? {}) as Record<string, unknown> };
  }

  let result: Record<string, unknown>;
  let answer: Omit<PlayAnswer, "matchId">;
  // Only games played alone reach leaderboards (Phase 7 Q1).
  let boards: BoardEntry[] = [];
  if (record.mode === "solo") {
    if (game.kind !== "race") return fail("bad_request", 400);
    const judged = judgeSolo(game, issued, record);
    // A daily game played with other settings than the day's is set aside,
    // as is a daily puzzle whose day isn't the real one.
    const v =
      daily && judged.status === "counted" && !playedAsDaily(daily.config, judged.config)
        ? { ...judged, status: "review" as const, reason: "bad-config" }
        : judged.status === "counted" &&
            !(await dailyPuzzleHolds(admin, game.dailyPuzzle, judged.config, issued.now))
          ? { ...judged, status: "review" as const, reason: "bad-daily" }
          : judged;
    const counted = { score: v.score, timeMs: v.timeMs, assisted: v.assisted };
    result = {
      status: v.status,
      reason: v.reason,
      mode: daily ? "daily" : "solo",
      config: v.config,
      timer: null,
      durationMs: v.durationMs,
      log: record.log,
      participants: [{ seat: 0, self: true, ...counted }],
      count: { outcome: v.completed ? 1 : 0, ...counted },
    };
    answer = { status: v.status, reason: v.reason, ...counted, outcome: null };
    if (v.status === "counted") {
      boards = boardEntries(play.gameId, game.leaderboards, {
        ...counted,
        config: v.config,
        completed: v.completed,
      });
    }
  } else if (record.mode === "arena") {
    // A life in a real-time game's solo arena: stats and XP, no leaderboard (Phase 9 Q5).
    if (game.kind !== "realtime" || !game.modes.includes("solo-bots") || daily) {
      return fail("bad_request", 400);
    }
    const v = judgeArena(game, issued, record);
    const counted = { score: v.score, timeMs: null, assisted: false };
    result = {
      status: v.status,
      reason: v.reason,
      mode: "solo-bots",
      config: null,
      timer: null,
      durationMs: v.durationMs,
      log: { end: record.end, look: record.look, log: record.log },
      participants: [{ seat: 0, self: true, ...counted }],
      count: { outcome: null, ...counted },
    };
    answer = { status: v.status, reason: v.reason, ...counted, outcome: null };
  } else if (record.mode === "match") {
    // A real-time match against bots or on one device (Phase 14): replayed tick by tick.
    if (game.kind !== "match" || daily) return fail("bad_request", 400);
    const v = judgeMatch(game, issued, record);
    const own = v.player === null ? null : (v.outcome?.[v.player] ?? null);
    result = {
      status: v.status,
      reason: v.reason,
      mode: record.play,
      config: v.config,
      timer: null,
      durationMs: v.durationMs,
      log: { ticks: record.ticks },
      participants: record.seats.map((seat, i) => ({
        seat: i,
        self: i === v.player,
        outcome: v.outcome?.[i] ?? null,
        bot: seat.kind === "bot" ? seat.difficulty : null,
      })),
      // Against bots, the account's result; on one device, played only.
      count: { outcome: own, score: null, timeMs: null, assisted: false },
    };
    answer = {
      status: v.status,
      reason: v.reason,
      score: null,
      timeMs: null,
      assisted: false,
      outcome: own,
    };
  } else {
    if (game.kind !== "turn" || daily) return fail("bad_request", 400);
    const v = judgeTurn(game, issued, record);
    const own = v.player === null ? null : (v.outcome?.[v.player] ?? null);
    result = {
      status: v.status,
      reason: v.reason,
      mode: record.mode,
      config: v.config,
      timer: v.timer,
      durationMs: v.durationMs,
      log: {
        moves: record.moves,
        ...(record.timedOut === undefined ? {} : { timedOut: record.timedOut }),
      },
      participants: record.seats.map((seat, i) => ({
        seat: i,
        self: i === v.player,
        outcome: v.outcome?.[i] ?? null,
        bot: seat.kind === "bot" ? seat.difficulty : null,
      })),
      // Against bots, the account's result; on one device, played only.
      count: { outcome: own, score: null, timeMs: null, assisted: false },
    };
    answer = {
      status: v.status,
      reason: v.reason,
      score: null,
      timeMs: null,
      assisted: false,
      outcome: own,
    };
  }

  const stored = await admin.rpc("play_record", { p_play: play.id, p_result: result });
  if (stored.error) throw new Error(`play_record: ${stored.error.message}`);
  log("info", "play", { play: play.id, game: play.gameId, mode: record.mode, ...answer });
  const matchId = z.uuid().parse(stored.data);
  // Everyone knows the daily seed: a daily game goes on its day's board only.
  const places = daily ? [] : await submitToBoards(admin, user.id, matchId, boards);
  if (daily && answer.status === "counted") {
    const [first] = boards;
    const place = await submitDaily(
      admin,
      user.id,
      matchId,
      daily.day,
      first ? { ...first, board: `daily.${play.gameId}` } : null,
    );
    if (place) places.push(place);
  }
  if (answer.status === "counted") await unlockForMatch(admin, matchId);
  const rewards = await rewardsFor(admin, matchId, user.id);
  return json({ matchId, ...answer, rewards: rewards && { ...rewards, places } });
}

/** Lives the arena server reports: each account's is recorded once, as its own match. */
async function submitArena(admin: SupabaseClient, body: unknown): Promise<Response> {
  const parsed = arenaReportSchema.safeParse(body);
  if (!parsed.success) return fail("bad_request", 400);
  const { gameId, version, lives } = parsed.data.arena;
  // The game's boards and achievements come from its manifest, once it has one.
  const game = GAMES.get(gameId);
  let recorded = 0;
  for (const life of lives) {
    const stored = await admin.rpc("arena_life_record", {
      p_game: gameId,
      p_version: version,
      p_life: life,
    });
    if (stored.error) throw new Error(`arena_life_record: ${stored.error.message}`);
    const matchId = z.uuid().nullable().parse(stored.data);
    if (matchId === null) continue;
    recorded++;
    if (game) {
      await submitToBoards(
        admin,
        life.userId,
        matchId,
        arenaBoardEntries(gameId, game.leaderboards, life),
      );
    }
    await unlockForMatch(admin, matchId);
  }
  log("info", "arena_lives", { game: gameId, lives: lives.length, recorded });
  return json({ recorded });
}

/** A table's finished match: replayed from the table's seed, then recorded once. */
async function submitTable(admin: SupabaseClient, body: unknown): Promise<Response> {
  const parsed = tableReportSchema.safeParse(body);
  if (!parsed.success) return fail("bad_request", 400);
  const report = parsed.data.table;
  const loaded = await admin.rpc("table_match_load", {
    p_room: report.roomId,
    p_match: report.match,
  });
  if (loaded.error) throw new Error(`table_match_load: ${loaded.error.message}`);
  if (loaded.data === null) return fail("game_not_found", 404);
  const room = tableRoomSchema.parse(loaded.data);
  const game = GAMES.get(room.gameId);
  if (game?.kind !== "turn" || !game.table || game.version !== room.gameVersion) {
    return fail("bad_request", 400);
  }
  await readyLexicons(game);
  const verdict = judgeTable(game, room, report, Date.now());
  if (!verdict.ok) {
    log("error", "table_refused", { room: room.roomId, game: room.gameId, reason: verdict.reason });
    return fail("bad_request", 400);
  }
  const stored = await admin.rpc("table_match_record", {
    p_room: room.roomId,
    p_seed: report.match,
    p_match: {
      gameId: room.gameId,
      gameVersion: room.gameVersion,
      seats: verdict.seats,
      outcome: verdict.outcome,
      reason: verdict.reason,
      timer: verdict.timer ?? { kind: "none" },
      config: verdict.config,
      startedAt: room.settings.startedAt,
      durationMs: verdict.durationMs,
    },
  });
  if (stored.error) throw new Error(`table_match_record: ${stored.error.message}`);
  const matchId = z.uuid().parse(stored.data);
  await unlockForMatch(admin, matchId);
  log("info", "table_match", { room: room.roomId, game: room.gameId, match: matchId });
  return json({ matchId });
}

/** A room's real-time match the arena server ran (Phase 14 step 15): replayed and recorded once, for every account seated. */
async function submitRoomMatch(admin: SupabaseClient, body: unknown): Promise<Response> {
  const parsed = roomMatchReportSchema.safeParse(body);
  if (!parsed.success) return fail("bad_request", 400);
  const report = parsed.data.roomMatch;
  const loaded = await admin.rpc("table_match_load", {
    p_room: report.roomId,
    p_match: report.match,
  });
  if (loaded.error) throw new Error(`table_match_load: ${loaded.error.message}`);
  if (loaded.data === null) return fail("game_not_found", 404);
  const room: MatchRoom = tableRoomSchema.parse(loaded.data);
  const game = GAMES.get(room.gameId);
  if (game?.kind !== "match" || game.version !== room.gameVersion) return fail("bad_request", 400);
  const verdict = judgeRoomMatch(game, room, report);
  if (!verdict.ok) {
    log("error", "room_match_refused", {
      room: room.roomId,
      game: room.gameId,
      reason: verdict.reason,
    });
    return fail("bad_request", 400);
  }
  const stored = await admin.rpc("table_match_record", {
    p_room: room.roomId,
    p_seed: report.match,
    p_match: {
      gameId: room.gameId,
      gameVersion: room.gameVersion,
      seats: verdict.seats,
      outcome: verdict.outcome,
      reason: "completed",
      timer: { kind: "none" },
      config: verdict.config,
      startedAt: room.settings.startedAt,
      durationMs: verdict.durationMs,
    },
  });
  if (stored.error) throw new Error(`table_match_record: ${stored.error.message}`);
  const matchId = z.uuid().parse(stored.data);
  await unlockForMatch(admin, matchId);
  log("info", "room_match", { room: room.roomId, game: room.gameId, match: matchId });
  return json({ matchId });
}

/** A player asking for their record of a table's match, and what it earned them. */
async function submitTableResult(
  admin: SupabaseClient,
  user: User,
  body: unknown,
): Promise<Response> {
  const parsed = tableResultBody.safeParse(body);
  if (!parsed.success) return fail("bad_request", 400);
  const found = await admin.rpc("table_match_of", {
    p_seed: parsed.data.tableResult.seed,
    p_user: user.id,
  });
  if (found.error) throw new Error(`table_match_of: ${found.error.message}`);
  const matchId = z.uuid().nullable().parse(found.data);
  // Not recorded yet (the table reports as the match ends), or a guest's seat.
  if (matchId === null) return json({ matchId: null, pending: true });
  return json({ matchId, rewards: await rewardsFor(admin, matchId, user.id) });
}

/** The room's current match as the reporting player sits in it, or a refusal. */
async function loadRoom(
  admin: SupabaseClient,
  user: User,
  report: { roomId: string; seed: string },
  kind: "turn" | "race",
) {
  if (user.is_anonymous) return fail("account_required", 403);
  const loaded = await admin.rpc("room_report_load", {
    p_room: report.roomId,
    p_seed: report.seed,
    p_user: user.id,
  });
  if (loaded.error) throw new Error(`room_report_load: ${loaded.error.message}`);
  // Not a seated player, or the room has moved on to another match (or is gone).
  if (loaded.data === null) return fail("game_not_found", 404);
  const room = roomSchema.parse(loaded.data);
  const game = GAMES.get(room.gameId);
  const settings = roomSettingsSchema.safeParse(room.settings);
  // Rated games have their own way (above).
  // Rated games have their own way (above), and a table reports its own matches.
  if (room.rated || game?.kind !== kind || game.table || !settings.success) {
    return fail("bad_request", 400);
  }
  await readyLexicons(game);
  if (kind === "race" && !game.modes.includes("race")) return fail("bad_request", 400);
  if (game.version !== room.gameVersion) return fail("game_updated", 409);
  const timer = roomTimer(game, settings.data.timer);
  return {
    room,
    game,
    settings: settings.data,
    timer,
    report: {
      roomId: room.roomId,
      gameId: room.gameId,
      gameVersion: room.gameVersion,
      seat: room.seat,
      match: { seats: room.seats, timer, startedAt: settings.data.startedAt },
    },
  };
}

async function recordReport(admin: SupabaseClient, user: User, seed: string, report: unknown) {
  const { data, error } = await admin.rpc("room_report_record", {
    p_seed: seed,
    p_user: user.id,
    p_report: report,
  });
  if (error) throw new Error(`room_report_record: ${error.message}`);
  return z.object({ matchId: z.uuid().nullable(), again: z.boolean() }).parse(data);
}

/** An online casual game's result, as one player saw it. */
async function submitRoom(admin: SupabaseClient, user: User, body: unknown): Promise<Response> {
  const parsed = roomBody.safeParse(body);
  if (!parsed.success) return fail("bad_request", 400);
  const { seed, result } = parsed.data.room;
  const loaded = await loadRoom(admin, user, parsed.data.room, "turn");
  if (loaded instanceof Response) return loaded;
  const outcome = result.outcome;
  if (outcome !== undefined && outcome.length !== loaded.room.seats.length) {
    return fail("bad_request", 400);
  }
  const { matchId, again } = await recordReport(admin, user, seed, {
    kind: "turn",
    ...loaded.report,
    result: { completed: result.completed, ...(outcome === undefined ? {} : { outcome }) },
  });
  log("info", "room_result", {
    room: loaded.room.roomId,
    game: loaded.room.gameId,
    match: matchId,
  });
  if (!matchId) return json({ matchId, rewards: null });
  // Decided by this report: every account in it may have unlocked something.
  if (!again) await unlockForMatch(admin, matchId);
  return json({ matchId, rewards: await rewardsFor(admin, matchId, user.id) });
}

/** A racer's moves, replayed on the room's seed with the room's options. */
async function submitRace(admin: SupabaseClient, user: User, body: unknown): Promise<Response> {
  const parsed = raceBody.safeParse(body);
  if (!parsed.success) return fail("bad_request", 400);
  const { seed, log: moves } = parsed.data.race;
  const loaded = await loadRoom(admin, user, parsed.data.race, "race");
  if (loaded instanceof Response) return loaded;
  const { game, settings, timer, room } = loaded;
  if (game.kind !== "race") return fail("bad_request", 400);
  const verdict = judgeRace(
    game,
    {
      seed,
      config: raceConfig(game.options, settings.options),
      timer,
      startsAt: new Date(settings.startedAt + RACE_COUNTDOWN_MS),
      now: new Date(room.now),
    },
    moves,
  );
  const { matchId, again } = await recordReport(admin, user, seed, {
    kind: "race",
    ...loaded.report,
    verdict,
    log: moves,
  });
  // Sent again: the race as it was stored the first time.
  if (again && matchId) {
    const { status, reason, score, timeMs } = await storedAnswer(admin, user, matchId);
    const rewards = await rewardsFor(admin, matchId, user.id);
    return json({ matchId, status, reason, score, timeMs, rewards });
  }
  log("info", "race", { room: room.roomId, game: room.gameId, match: matchId, ...verdict });
  if (matchId && verdict.status === "counted") await unlockForMatch(admin, matchId);
  return json({
    matchId,
    status: verdict.status,
    reason: verdict.reason,
    score: verdict.score,
    timeMs: verdict.timeMs,
    rewards: matchId ? await rewardsFor(admin, matchId, user.id) : null,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(null);
  if (req.method !== "POST") return fail("method_not_allowed", 405);
  const token = bearer(req);
  if (!token) return fail("unauthorized", 401);
  const body: unknown = await req.json().catch(() => null);
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // The arena server, reporting lives.
    const arenaSecret = Deno.env.get("ARENA_SECRET");
    if (arenaSecret && sameSecret(token, arenaSecret)) {
      const fromTable = typeof body === "object" && body !== null && "table" in body;
      const fromMatch = typeof body === "object" && body !== null && "roomMatch" in body;
      if (fromMatch) return await submitRoomMatch(admin, body);
      return await (fromTable ? submitTable(admin, body) : submitArena(admin, body));
    }

    // The scheduled job: games nobody is left to ask about.
    const secret = Deno.env.get("SUBMIT_MATCH_SECRET");
    if (secret && sameSecret(token, secret)) {
      if (!sweepBody.safeParse(body).success) return fail("bad_request", 400);
      const due = await admin.rpc("due_rated_games", { p_limit: 20 });
      if (due.error) throw new Error(`due_rated_games: ${due.error.message}`);
      let settled = 0;
      for (const id of z.array(z.uuid()).parse(due.data ?? [])) {
        const game = await load(admin, { game: id });
        if (game && !("pending" in (await settle(admin, game)))) settled++;
      }
      return json({ settled });
    }

    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError) return fail("unauthorized", 401);
    // An account's own game, or its report of a room's match.
    if (typeof body === "object" && body !== null) {
      if ("play" in body) return await submitPlay(admin, auth.user, body);
      if ("room" in body) return await submitRoom(admin, auth.user, body);
      if ("race" in body) return await submitRace(admin, auth.user, body);
      if ("tableResult" in body) return await submitTableResult(admin, auth.user, body);
    }

    // A player asking for their rated game's result.
    const parsed = playerBody.safeParse(body);
    if (!parsed.success) return fail("bad_request", 400);
    const game = await load(admin, { room: parsed.data.roomId, seed: parsed.data.seed });
    if (!game) return fail("game_not_found", 404);
    if (!game.players.includes(auth.user.id)) return fail("not_a_player", 403);
    const settled = await settle(admin, game);
    if ("pending" in settled) return json(settled);
    return json({
      ...settled,
      rewards: await rewardsFor(admin, settled.matchId, auth.user.id),
    });
  } catch (e) {
    log("error", "submit_match_failed", { error: e instanceof Error ? e.message : String(e) });
    return fail("submit_failed", 500);
  }
});
