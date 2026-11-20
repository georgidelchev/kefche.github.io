// Game manifest types (SPEC §9.3). Games declare theirs with `defineManifest`,
// which only type-checks; the Zod schema in `./manifest-schema` validates every
// manifest at build time, so no validation code ships to players.

/** Catalog categories (SPEC §20); each has an accent color in tokens.css (`--cat-*`). */
export const GAME_CATEGORIES = [
  "board",
  "cards",
  "logic",
  "arcade",
  "arenas",
  "party",
  "word",
  "speed",
  "strategy",
  "sports",
] as const;
export type GameCategory = (typeof GAME_CATEGORIES)[number];

export const ENGINE_KINDS = ["turn", "realtime", "simultaneous", "race", "match"] as const;
export type EngineKind = (typeof ENGINE_KINDS)[number];

export const GAME_MODES = [
  "solo",
  "solo-bots",
  "hotseat",
  "online-private",
  "online-public",
  "quick-match",
  "race",
] as const;
export type GameMode = (typeof GAME_MODES)[number];

export type BotDifficulty = "easy" | "medium" | "hard";
export type Control = "tap" | "drag" | "swipe" | "joystick" | "keyboard" | "mouse";

/** SPEC §11. Values in seconds. */
export type TimerPreset =
  | { kind: "none" }
  | { kind: "per-move"; seconds: number; onExpiry: "pass" | "random-move" | "loss" }
  | { kind: "clock"; base: number; increment: number }
  | { kind: "countdown"; seconds: number };

/** A rating pool (chess: bullet, blitz, rapid, classical) and its clock presets. */
export interface RatedPool {
  id: string;
  /** Indexes into the manifest's `timers`, each a clock. */
  timers: number[];
  /**
   * The options the pool plays with, where they differ from the game's
   * defaults (Checkers' International pool: `{ variant: "international" }`).
   * The database lists the same (private.rated_clocks.config).
   */
  config?: Record<string, string | number | boolean>;
}

/**
 * A game's leaderboard (SPEC §12.4): each player's best score or time in
 * games played alone on the server's seeds. Its name lives in the game's
 * i18n files under `leaderboards.<id>`. Rated games have boards per pool
 * from their ratings, with no entry here.
 */
export interface LeaderboardDef {
  id: string;
  metric: "score" | "time";
  /** "desc": higher is better (score); "asc": lower is better (time). */
  order: "asc" | "desc";
  /** Only games played with these settings (Sudoku's difficulty) count on it. */
  when?: Readonly<Record<string, string | number | boolean>>;
  /**
   * Its values are times the player's own device measured (a reaction, taps
   * in 5 s), which a faster screen can help (Phase 13): the board says so.
   */
  device?: boolean;
  /** A score that's a time in milliseconds (a reaction): boards show it as one. */
  unit?: "ms";
}

/**
 * A game's achievement (SPEC §12.6): a figure from the player's stats in that
 * game, with the goal for each tier. Its name and description live in the
 * game's i18n files under `achievements.<id>`. See achievements.ts.
 */
export interface AchievementDef {
  id: string;
  icon: AchievementIcon;
  metric: GameAchievementMetric;
  /** Bronze, silver and gold: rising goals, or falling ones for "bestTime". */
  tiers: readonly [number, number, number];
}

/** The icons achievements can show (the site maps each to a drawing). */
export const ACHIEVEMENT_ICONS = [
  "trophy",
  "crown",
  "flame",
  "timer",
  "target",
  "compass",
  "gamepad",
  "star",
  "medal",
  "repeat",
] as const;
export type AchievementIcon = (typeof ACHIEVEMENT_ICONS)[number];

/**
 * What a game's achievement counts: games finished, wins, the best score, the
 * best score in a game where lower is better ("lowestScore": a reaction time,
 * for games with a score board ordered "asc"), the best time in milliseconds
 * (lower is better), the longest win streak, or the best established rating
 * (10 or more rated games) in any of its pools.
 */
export const GAME_ACHIEVEMENT_METRICS = [
  "played",
  "wins",
  "bestScore",
  "lowestScore",
  "bestTime",
  "bestStreak",
  "rating",
] as const;
export type GameAchievementMetric = (typeof GAME_ACHIEVEMENT_METRICS)[number];

/** SPEC §12.5: how a submitted result is checked server-side (Phase 7). */
export type ScoreValidationRule =
  | { kind: "none" }
  | { kind: "plausibility"; maxScorePerSecond?: number; minSeconds?: number }
  | {
      kind: "replay";
      /** The most actions a person makes in a second (ones the game's own clock times don't count). */
      maxActionsPerSecond?: number;
    };

/**
 * A setting a game is played with: a race's, which the host of a room picks
 * for everyone (Phase 5), or a turn game's, picked in its setup or by the
 * room's host (Checkers' variant). The chosen values form the engine config:
 * `{ [key]: value }` for every option.
 */
export interface GameOptionDef {
  key: string;
  /** Key of the option's name in the game's i18n "ui" strings. */
  label: string;
  /**
   * The first is the default; `label` is a "ui" key as well. `defaultIn`
   * makes a value the default on pages in those locales instead (a content
   * pack's language: Who's the Spy starts in Bulgarian on Bulgarian pages).
   */
  values: { value: string | number | boolean; label: string; defaultIn?: string[] }[];
  /**
   * false: picked only in the game's own menu (Box Pusher's fixed levels).
   * Rooms and setups don't show it and always play its first value.
   */
  rooms?: false;
  /**
   * false: picked only in rooms (Falling Blocks' garbage lines, which other
   * racers send). A game alone always plays its first value, and the server
   * refuses another one from a game played alone.
   */
  solo?: false;
}

export interface GameManifest {
  /** Stable, kebab-case, never changes: also the DB key and the URL. */
  id: string;
  /** Bump on rule changes; stored with matches. */
  version: number;
  category: GameCategory;
  kind: EngineKind;
  players: { min: number; max: number; default: number };
  modes: GameMode[];
  bots: {
    supported: boolean;
    difficulties: BotDifficulty[];
    canFillSeats: boolean;
    /** A strength players can pick besides the difficulties (chess: Stockfish's 0–20). */
    levels?: { min: number; max: number };
  };
  timers: TimerPreset[];
  /**
   * Online, what becomes of a player who is away (SPEC §10.5): their turns
   * are skipped ("skip", the default; the engine's `skipTurn`), or their
   * clock keeps running until they lose on time ("clock", chess), so online
   * rooms offer only the clock presets.
   */
  awayPlayers?: "skip" | "clock";
  /** Index into `timers` that a new online room starts with (default: the first it may use). */
  onlineTimer?: number;
  /** The settings a game is played with (none when the engine takes no config). */
  options?: GameOptionDef[];
  /**
   * Rated play (SPEC §12.3): a rating per pool, each pool a set of clock
   * presets (indexes into `timers`). Rated matchmaking offers exactly these;
   * the database lists the same clocks (private.rated_clocks), so a client
   * can't make up its own.
   */
  rated: false | { system: "glicko2"; pools: RatedPool[] };
  hiddenInformation: boolean;
  orientation: "any" | "portrait" | "landscape";
  controls: Control[];
  renderer: "dom" | "canvas" | "pixi";
  estimatedMinutes: [number, number];
  /** Locales with content packs (word and party games). */
  contentPacks?: string[];
  leaderboards: LeaderboardDef[];
  /**
   * The word lists its engine reads (`lexiconOf`, Phase 13, ADR-0050), in
   * each language it's offered in: loaded before it starts, and before the
   * server replays it.
   */
  lexicons?: ("all" | "common" | "blocked")[];
  /**
   * A daily puzzle (Phase 13): played alone, its config may also carry the
   * day's puzzle as `daily`, which the server checks against its own.
   * "word": `{ day, word }`, the day's word in the config's `pack`
   * (words_of_the_day). "crossword": `{ day, puzzle }`, the id of the day's
   * puzzle in the bank of the config's `pack` (daily_crosswords).
   */
  dailyPuzzle?: "word" | "crossword";
  /**
   * A race whose racers pass frames to each other while they play (Phase 14,
   * ADR-0055): ghosts, or Falling Blocks' garbage lines. Races in rooms then
   * get `context.race.relay`, on a site with an arena server.
   */
  raceRelay?: true;
  achievements: AchievementDef[];
  scoreValidation: ScoreValidationRule;
  tags: string[];
}

/** Declares a manifest with full type checking; returns it unchanged. */
export const defineManifest = <const M extends GameManifest>(manifest: M): M => manifest;
