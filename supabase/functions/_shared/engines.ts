// The games' engines and manifests on the server (Phase 7), bundled from
// packages/games by `pnpm functions:engines` into engines.gen.js, so a result
// is replayed with the code the browser ran. The types mirror
// @kefche/game-sdk's, which Deno can't import (its sources import without file
// extensions).
import {
  ARENA_REPLAY_SECONDS,
  ArenaHost,
  canonicalJson,
  GAMES as BUNDLED,
  hexInput,
  Lexicon,
  lexiconOf,
  levelForXp,
  levelProgress,
  provideLexicon,
  RACE_LOG_LIMITS,
  reachedTiers as bundledReachedTiers,
  replayMatch,
  unpackActions,
  xpForLevel,
} from "./engines.gen.js";

// The SDK's level curve (SPEC §12.6); the database mirrors it in private.level_for_xp.
export {
  ARENA_REPLAY_SECONDS,
  canonicalJson,
  lexiconOf,
  levelForXp,
  levelProgress,
  RACE_LOG_LIMITS,
  replayMatch,
  unpackActions,
  xpForLevel,
};

/** How a game ended (the SDK's GameResult). */
export interface GameResult {
  score?: number;
  timeMs?: number;
  /** Per seat: 1 win, 0.5 draw, 0 loss. */
  outcome?: number[];
  completed: boolean;
}

/** Single-player games, raced or solo, on a seed (the SDK's RaceEngine). */
export interface RaceEngine {
  initialState(config: unknown, seed: string): unknown;
  apply(state: unknown, action: unknown): unknown;
  progress(state: unknown): number;
  result(state: unknown): GameResult | null;
  score?(state: unknown): number;
  /** False for actions a race doesn't allow (hints): they mark a game as assisted. */
  allowedInRace?(action: unknown): boolean;
  /** The least real time an action takes (Snake's ticks). */
  actionMs?(state: unknown, action: unknown): number;
}

/** Turn-based games (the SDK's TurnEngine). */
export interface TurnEngine {
  initialState(config: unknown, seats: number, seed: string): unknown;
  legalActions(state: unknown, seat: number): unknown[];
  applyAction(state: unknown, seat: number, action: unknown): unknown;
  currentSeats(state: unknown): number[];
  result(state: unknown): GameResult | null;
  sideActions?(state: unknown, seat: number): unknown[];
  /** Moves that can't all be listed (a typed word): whether this one is legal now. */
  accepts?(state: unknown, seat: number, action: unknown): boolean;
  /** Side actions that can't all be listed (a typed guess): whether this one is legal now. */
  acceptsSide?(state: unknown, seat: number, action: unknown): boolean;
  /** The result when `seat` runs out of time (chess: a draw if nobody can mate). */
  timeoutResult?(state: unknown, seat: number): GameResult;
}

/** Real-time games (the SDK's RealtimeEngine), as far as a replay needs it. */
export interface RealtimeEngine {
  ticksPerSecond: number;
  inputCodec: { encode(input: unknown): Uint8Array };
  alive(world: unknown, id: number): boolean;
  result(world: unknown, id: number): GameResult | null;
}

/** Real-time matches (the SDK's MatchEngine, Phase 14), as far as a replay needs it. */
export interface MatchEngine {
  ticksPerSecond: number;
  maxTicks: number;
}

/** A setting a game is played with (the manifest's options). */
export interface GameOption {
  key: string;
  values: { value: string | number | boolean }[];
  /** false: rooms only; a game alone plays the first value. */
  solo?: false;
}

/** A timer preset (the manifest's TimerPreset). Values in seconds. */
export type TimerPreset =
  | { kind: "none" }
  | { kind: "per-move"; seconds: number; onExpiry: "pass" | "random-move" | "loss" }
  | { kind: "clock"; base: number; increment: number }
  | { kind: "countdown"; seconds: number };

/** A game's achievement (the SDK's AchievementDef). */
export interface AchievementDef {
  id: string;
  metric: "played" | "wins" | "bestScore" | "bestTime" | "bestStreak" | "rating";
  tiers: readonly [number, number, number];
}

/** A game's leaderboard (the SDK's LeaderboardDef). */
export interface LeaderboardDef {
  id: string;
  metric: "score" | "time";
  order: "asc" | "desc";
  when?: Readonly<Record<string, string | number | boolean>>;
}

/** A player's figures in one game (the SDK's GameFigures). */
export interface GameFigures {
  played: number;
  wins: number;
  bestScore: number | null;
  bestTimeMs: number | null;
  bestStreak: number;
  rating: number | null;
}

/** What achievements are read from (the SDK's PlayerFigures). */
export interface PlayerFigures {
  games: Readonly<Record<string, GameFigures>>;
  matches: number;
  gamesTried: number;
  level: number;
}

/** What the server checks a game's results with, from its manifest. */
interface Rules {
  version: number;
  modes: readonly string[];
  players: { min: number; max: number };
  timers: readonly TimerPreset[];
  /** Online, an away player's clock runs on ("clock"), so rooms use only clocks. */
  awayPlayers: "skip" | "clock";
  /** The timer a new room starts with (an index into `timers`). */
  onlineTimer: number | null;
  options: readonly GameOption[];
  /** The most actions a person makes in a second, when the manifest says. */
  maxActionsPerSecond: number | null;
  /** The game's achievements (the SDK's AchievementDef). */
  achievements: readonly AchievementDef[];
  /** The game's leaderboards (the SDK's LeaderboardDef). */
  leaderboards: readonly LeaderboardDef[];
  /**
   * Online play runs on a table on the arena server (a turn game with hidden
   * information, Phase 12): the table reports the result, not the players.
   */
  table: boolean;
  /** The word lists its engine reads (ADR-0050): provided by readyLexicons before a replay. */
  lexicons: readonly ("all" | "common" | "blocked")[];
  /** A daily puzzle whose config may carry the day's (the manifest's dailyPuzzle). */
  dailyPuzzle: "word" | "crossword" | null;
}

export type ServerGame =
  | (Rules & { kind: "race"; engine: RaceEngine })
  | (Rules & { kind: "turn"; engine: TurnEngine })
  | (Rules & {
      kind: "realtime";
      engine: RealtimeEngine;
      /** Its bots and how its arenas fill (ArenaHost's options without seed and config). */
      bots: unknown;
      host: object;
    })
  | (Rules & {
      kind: "match";
      engine: MatchEngine;
      /** Its bots, stepped by the SDK's MatchRunner in the replay. */
      bots: unknown;
    });

interface BundledManifest {
  kind: "race" | "turn" | "realtime" | "match";
  version: number;
  modes: string[];
  players: { min: number; max: number };
  timers: TimerPreset[];
  awayPlayers?: "skip" | "clock";
  onlineTimer?: number;
  options?: GameOption[];
  hiddenInformation?: boolean;
  scoreValidation: { kind: string; maxActionsPerSecond?: number };
  achievements: AchievementDef[];
  leaderboards: LeaderboardDef[];
  lexicons?: ("all" | "common" | "blocked")[];
  dailyPuzzle?: "word" | "crossword";
}

/** Every game by id. */
export const GAMES: ReadonlyMap<string, ServerGame> = new Map(
  Object.entries(BUNDLED).map(([id, { manifest, engine, bots, host }]) => {
    const m = manifest as BundledManifest;
    const rules: Rules = {
      version: m.version,
      modes: m.modes,
      players: { min: m.players.min, max: m.players.max },
      timers: m.timers,
      awayPlayers: m.awayPlayers ?? "skip",
      onlineTimer: m.onlineTimer ?? null,
      options: m.options ?? [],
      maxActionsPerSecond: m.scoreValidation.maxActionsPerSecond ?? null,
      achievements: m.achievements,
      leaderboards: m.leaderboards,
      table: m.kind === "turn" && m.hiddenInformation === true,
      lexicons: m.lexicons ?? [],
      dailyPuzzle: m.dailyPuzzle ?? null,
    };
    const game: ServerGame =
      m.kind === "race"
        ? { ...rules, kind: "race", engine: engine as RaceEngine }
        : m.kind === "turn"
          ? { ...rules, kind: "turn", engine: engine as TurnEngine }
          : m.kind === "match"
            ? { ...rules, kind: "match", engine: engine as MatchEngine, bots }
            : {
                ...rules,
                kind: "realtime",
                engine: engine as RealtimeEngine,
                bots,
                host: (host ?? {}) as object,
              };
    return [id, game];
  }),
);

export interface ArenaReplay {
  /** What a replay compares: the arena's tick, randomness, worms and orbs. */
  state: unknown;
  /** The life's result where the replay stopped. */
  result: GameResult | null;
  /** Ticks stepped: the record's, or fewer when the player was knocked out first. */
  ticks: number;
  alive: boolean;
}

/**
 * One life in a solo arena, replayed from its seed (Phase 9 step 9c): the
 * same ArenaHost the page ran, with its bots and the player in their look.
 * Each action is the player's input in effect at that tick, as hex
 * (arena-log.ts), null before their first; a tick is stepped per action,
 * until they run out or the player is knocked out. Throws on an input the
 * game can't read.
 */
export function replayArena(
  game: Extract<ServerGame, { kind: "realtime" }>,
  seed: string,
  look: number,
  actions: readonly unknown[],
): ArenaReplay {
  const host = new ArenaHost(game.engine, game.bots, { ...game.host, seed, config: undefined });
  const self = host.join({ name: "replay", look });
  if (self === null) throw new Error("the arena has no room for its player");
  let current: unknown = null;
  let seq = 0;
  let tick = 0;
  for (; tick < actions.length && game.engine.alive(host.world, self); tick++) {
    const action = actions[tick];
    if (action !== current) {
      const bytes = typeof action === "string" ? hexInput(action) : null;
      if (!bytes || !host.input(self, ++seq, bytes)) throw new Error("bad input");
      current = action;
    }
    host.step();
  }
  // The arena's tick, randomness, and each of its maps (Worm Rush's worms
  // and orbs, Cell Clash's players and specks), as the fixtures hash it.
  const world = host.world as { tick: number; rng: unknown } & Record<string, unknown>;
  const maps = Object.entries(world).flatMap(([key, value]) =>
    value instanceof Map ? [[key, [...value.values()]] as const] : [],
  );
  return {
    state: { tick: world.tick, rng: world.rng, ...Object.fromEntries(maps) },
    result: game.engine.result(host.world, self),
    ticks: tick,
    alive: game.engine.alive(host.world, self),
  };
}

export interface RaceReplay {
  state: unknown;
  result: GameResult | null;
  score: number | null;
  progress: number;
  /** The least real time the actions took (the sum of `actionMs`). */
  minMs: number;
  /** Actions the player chose (the game's own timed ones, like Snake's ticks, left out). */
  choices: number;
  /** Some action wasn't allowed in a race (a hint). */
  assisted: boolean;
}

/** A single-player game replayed from its seed, every action in order. */
export function replayRace(
  engine: RaceEngine,
  config: unknown,
  seed: string,
  actions: readonly unknown[],
): RaceReplay {
  let state = engine.initialState(config, seed);
  let minMs = 0;
  let choices = 0;
  let assisted = false;
  for (const action of actions) {
    const ms = engine.actionMs?.(state, action) ?? 0;
    minMs += ms;
    if (ms === 0) choices++;
    if (engine.allowedInRace?.(action) === false) assisted = true;
    state = engine.apply(state, action);
  }
  return {
    state,
    result: engine.result(state),
    score: engine.score?.(state) ?? null,
    progress: engine.progress(state),
    minMs,
    choices,
    assisted,
  };
}

export interface SeatedAction {
  seat: number;
  action: unknown;
}

export interface TurnReplay {
  state: unknown;
  result: GameResult | null;
  /** Actions that weren't the seat's to take when they came, or came after the end. */
  refused: number;
}

/**
 * A turn game replayed from its start. Each action must be one the engine
 * offers that seat then: a move on its turn, or a side action (resign, a draw
 * offer) at any time. Anything else is refused and skipped.
 */
export function replayTurn(
  engine: TurnEngine,
  config: unknown,
  seats: number,
  seed: string,
  moves: readonly SeatedAction[],
): TurnReplay {
  let state = engine.initialState(config, seats, seed);
  let refused = 0;
  for (const { seat, action } of moves) {
    const offered =
      engine.result(state) === null
        ? [
            ...(engine.currentSeats(state).includes(seat) ? engine.legalActions(state, seat) : []),
            ...(engine.sideActions?.(state, seat) ?? []),
          ]
        : [];
    const wanted = canonicalJson(action);
    // A move that can't be listed (a typed word) counts when the engine accepts it.
    // So does a side action that can't be listed (a guess), at any time.
    const typed =
      engine.result(state) === null &&
      ((engine.currentSeats(state).includes(seat) &&
        engine.accepts?.(state, seat, action) === true) ||
        engine.acceptsSide?.(state, seat, action) === true);
    const legal = offered.find((a) => canonicalJson(a) === wanted) ?? (typed ? action : undefined);
    if (legal === undefined) refused++;
    else state = engine.applyAction(state, seat, legal);
  }
  return { state, result: engine.result(state), refused };
}

/**
 * Every achievement tier the player has reached, site-wide and in every game
 * (the SDK's reachedTiers, with each game's definitions).
 */
export function reachedTiers(
  figures: PlayerFigures,
): { achievement: string; tier: "bronze" | "silver" | "gold" }[] {
  const definitions = Object.fromEntries([...GAMES].map(([id, game]) => [id, game.achievements]));
  return bundledReachedTiers(definitions, figures);
}

// ------------------------------------------------------------- word lists

const ready = new Set<string>();

/** Gunzips bytes with the platform's DecompressionStream. */
async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Provides the word lists a game's engine reads, in every language there's
 * a file for, before it's replayed (ADR-0050). The files come with the
 * function (lexicons.gen.ts, written by `pnpm words:build`), are checked
 * against their hashes, and are read once per instance. Games without lists
 * cost nothing: the module is imported only when one is needed.
 */
export async function readyLexicons(game: ServerGame): Promise<void> {
  const wanted = game.lexicons.filter((name) => !ready.has(name));
  if (wanted.length === 0) return;
  const { LEXICON_FILES } = await import("./lexicons.gen.ts");
  for (const name of wanted) {
    for (const file of Object.values(LEXICON_FILES)) {
      if (file.name !== name) continue;
      const bytes = await gunzip(Uint8Array.from(atob(file.gz), (c) => c.charCodeAt(0)));
      if ((await sha256(bytes)) !== file.sha256) throw new Error(`lexicon ${file.file}: bad hash`);
      provideLexicon(name, Lexicon.decode(bytes));
    }
    ready.add(name);
  }
}
