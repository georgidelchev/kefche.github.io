// The contract between the site's game player and a game (SPEC §9.1). The
// player owns the page chrome (pause menu, results, settings); the game owns
// everything inside its container and renders it however it likes (React,
// Canvas, Pixi). Games never import app code.

import type { PlayerProgress } from "../achievements";
import type { MatchLog } from "./match-session";
import type { GameResult, TurnMove } from "../engines";
import type { TimerPreset } from "../manifest";
import type { PackedLog } from "../race-log";
import type { Seat } from "../seats";
import type { Transport } from "../transport";

export interface GameSettings {
  /** 0–1: the player's master × effects volume. */
  volume: number;
  haptics: boolean;
  reducedMotion: boolean;
}

/** Small per-game storage on this device (best scores, unfinished games). */
export interface GameStorage {
  get(key: string): string | null;
  set(key: string, value: string | null): void;
}

/** A turn-based match as set up in the player: who sits where, and the timer. */
export interface MatchSetup {
  mode: "solo-bots" | "hotseat" | "online";
  seats: Seat[];
  /** Display names per seat in the page's language, for the game's own announcements. */
  names: string[];
  timer: TimerPreset;
  /**
   * The game's options as chosen (manifest `options`), every one set: the
   * engine config. Absent for a game without options.
   */
  config?: Readonly<Record<string, string | number | boolean>>;
  /** Online: the seat this browser plays, if any (spectators have none). */
  localSeat?: number;
}

/**
 * The seat that is "you" for sounds and results: the person's seat against
 * bots, your own seat online, none on one shared device.
 */
export function yourSeat(match: MatchSetup | undefined): number {
  if (!match) return -1;
  if (match.mode === "online") return match.localSeat ?? -1;
  if (match.mode === "solo-bots") return match.seats.findIndex((s) => s.kind === "human");
  return -1;
}

/**
 * An online match: the room's transport (already connected), who sits where,
 * and who hosts, as the database says (SPEC §10.4).
 */
export interface OnlineMatch {
  transport: Transport;
  roomId: string;
  /** This browser's member id. */
  self: string;
  /** The member in each seat; null for bots and empty seats. */
  seatMembers: readonly (string | null)[];
  /** The host's member id now (from the rooms row). */
  host: () => string | null;
  /** Makes this member host if `from` still is; false when someone else got there first. */
  claimHost: (from: string | null) => Promise<boolean>;
  /** Called when the rooms row names a new host. */
  onHostChange: (handler: (host: string | null) => void) => () => void;
  /** A rated match: the server decides the result, so casual extras (takebacks) are off. */
  rated?: boolean;
  /**
   * Rated rooms: every action this browser's player takes, for the server's
   * own record, from which it works out the result (SPEC §12.5).
   */
  recordAction?: (seat: number, action: unknown) => void;
  /**
   * Games with hidden information (Phase 12): the arena server's table holds
   * the match, so no browser sees anyone else's secrets. Set when the game
   * plays on the table and this build has an arena server.
   */
  table?: TableAccess;
}

/** The arena server and the player's way in, for a table (like ArenaAccess). */
export interface TableAccess {
  /** The arena server's base URL (http or https). */
  url: string;
  /** A fresh access token for this player. */
  token(): Promise<string>;
}

/**
 * A race (SPEC §10, Phase 5): everyone in the room plays the same seed with
 * the same options, and the room keeps the live standings. The game plays
 * as usual, without its own menus, new-game buttons or solo-only help.
 */
export interface RaceContext {
  /** The game's engine config for this race (e.g. Sudoku's difficulty), from the room. */
  config: unknown;
  /**
   * Frames to and from the other racers (Phase 14, ADR-0055), in a game whose
   * manifest asks for them (`raceRelay`) on a site with an arena server.
   */
  relay?: RaceRelay;
}

/**
 * A race's relay: small frames passed between the racers through the arena
 * server, never stored or checked (ghosts, Falling Blocks' garbage lines).
 */
export interface RaceRelay {
  /** This player's seat in the race (null: watching, and can't send). */
  readonly seat: number | null;
  /** Each racer's seat and name, for drawing ghosts. */
  readonly racers: readonly { seat: number; name: string }[];
  /**
   * Sends a frame to the other racers: JSON, at most RACE_RELAY_MAX
   * characters, and no more than a few a second (RACE_RELAY_RATE closes the
   * connection). Dropped while disconnected.
   */
  send(data: unknown): void;
  /** Frames from the other racers, as they come, with who sent them. Returns the way to stop. */
  listen(fn: (seat: number, data: unknown) => void): () => void;
}

/**
 * A single-player game's record (games of kind "race", in every mode), so
 * its result can be checked by replaying it (SPEC §12.5): solo results go to
 * the server, and a race's standings and the host's check use it too.
 */
export interface PlayLog {
  /** A new game starts on the context's seed (or the last restart's) with this engine config. */
  begin(config: unknown): void;
  /** Every action the game applies, in order. */
  record(action: unknown): void;
}

/**
 * A finished turn game's engine config and moves as played (after any undo),
 * and the seat that ran out of time, if one did: enough to replay it (Phase 7).
 */
export interface TurnRecord {
  config: unknown;
  moves: TurnMove<unknown>[];
  timedOut?: number;
  /** False when this browser took the match over midway (online): earlier moves are missing. */
  complete: boolean;
}

/** What the player's HUD shows for a turn-based match. */
export interface TurnReport {
  type: "turn";
  /** Seats to move; empty once the match is over. */
  toMove: readonly number[];
  /** Milliseconds left per seat, or null without a timer. */
  clocks: readonly (number | null)[];
  lowTime: readonly boolean[];
  /** A bot is choosing its move. */
  thinking: boolean;
  /**
   * One device, hidden information: the seat to hand the device to. The
   * player covers the screen until that person says they have it, then
   * calls the instance's `reveal()`.
   */
  handoff?: number;
}

export type GameEvent =
  | { type: "start" }
  | { type: "score"; score: number }
  /** Online: the server couldn't be reached for a while, and the game has stopped trying. */
  | { type: "unreachable" }
  | TurnReport
  | {
      type: "finish";
      result: GameResult;
      turns?: TurnRecord;
      /** A real-time match against bots or on one device: what the server replays (match-session.ts). */
      matchLog?: MatchLog;
      /** One line about the finish for the results screen (a word puzzle's answer). */
      note?: string;
    };

/**
 * The online arena, for real-time games (Phase 9), when this build has one:
 * the arena server and the player's way in. Accounts and guests alike.
 */
export interface ArenaAccess {
  /** The arena server's base URL (http or https). */
  url: string;
  /**
   * A fresh access token for this player. A guest identity is made the
   * first time, and a guest without a name is asked for one first; rejects
   * with an Error "cancelled" when they decline.
   */
  token(): Promise<string>;
}

/** A solo arena life, as the player sends it for the server to replay (Phase 9 step 9c). */
export interface ArenaLife {
  /**
   * "out": knocked out at the log's last tick. "playing": still in play after
   * it (the player left, or ARENA_REPLAY_SECONDS were recorded).
   */
  end: "out" | "playing";
  /** The life's result at that point (the engine's). */
  result: GameResult;
  look: number;
  /** The player's input in effect at each tick (arena-log.ts), packed with packActions. */
  log: PackedLog;
}

/**
 * Real-time games' solo lives (Phase 9 step 9c): each life is a game of its
 * own, on a fresh arena. For an account it runs on a seed the server issued,
 * and its record goes back to be replayed and counted.
 */
export interface ArenaLives {
  /** A new life: the seed its arena starts from (a local one when it won't be recorded). */
  start(): string;
  /** The life is over for its record; resolves with the XP it earned, or null (not recorded, or not counted). */
  finish(life: ArenaLife): Promise<number | null>;
}

/** A player's streak in a daily puzzle and language (Phase 13). */
export interface DailyStreak {
  /** Days in a row solved, up to yesterday or today. */
  current: number;
  best: number;
  played: number;
  won: number;
  /** Wins by tries ([0] in one, [1] in two, …) or by time, as the game counts them. */
  spread: readonly number[];
  /** The last day played (UTC, YYYY-MM-DD), or null. */
  lastDay: string | null;
}

/**
 * A daily puzzle's server side, the same for everyone each UTC day: the
 * day's puzzle in a content language, and the player's streak. The puzzle
 * comes as the server keeps it, so the game checks it. Never rejects:
 * anything that goes wrong is null (no puzzle today, a guest, offline).
 */
export interface DailyAccess {
  today(lang: string): Promise<{ day: string; data: unknown } | null>;
  /** Records today's finish (only the day's first counts); the streak after it. */
  finish(lang: string, answer: unknown): Promise<DailyStreak | null>;
  streak(lang: string): Promise<DailyStreak | null>;
}

export interface GameContext {
  locale: string;
  dir: "ltr" | "rtl";
  seed: string;
  /** The game's own UI strings (i18n/<locale>.json "ui"), with {placeholders}. */
  t: (key: string, values?: Record<string, string | number>) => string;
  settings: GameSettings;
  storage: GameStorage;
  /** Set for turn-based games (manifest kind "turn"). */
  match?: MatchSetup;
  /** Set when the match is played online, in a room (Phase 5). */
  online?: OnlineMatch;
  /** Set for a race in a room (games of kind "race"). */
  race?: RaceContext;
  /** Single-player games: where they record each game they play. */
  log?: PlayLog;
  /** Real-time games: the online arena, when this build has one. */
  arena?: ArenaAccess;
  /** Real-time games: where their solo lives go. */
  lives?: ArenaLives;
  /** Daily puzzles (Word of the Day): the day's puzzle and the player's streak. */
  daily?: DailyAccess;
  /**
   * The player's level and this game's unlocked tiers, for cosmetic unlocks
   * (SPEC §12.6). Never makes a guest; resolves with no progress when
   * signed out or offline.
   */
  progress?: () => Promise<PlayerProgress>;
  /** Tells the player about progress; "finish" opens the results screen. */
  report: (event: GameEvent) => void;
}

export interface GameInstance {
  pause(): void;
  resume(): void;
  /** The person the device was handed to has it (TurnReport `handoff`). */
  reveal?(): void;
  /** Starts a new game in the same container. */
  restart(seed: string): void;
  destroy(): void;
}

/** What a game's index.ts exports (as `game`). Loaded lazily by the player. */
export interface GameModule {
  mount(container: HTMLElement, context: GameContext): GameInstance;
}

/** What a finished game's analysis view gets: the stored record and the page's language. */
export interface AnalysisContext {
  /** The game as stored with the match (chess: PGN). */
  record: string;
  locale: string;
  dir: "ltr" | "rtl";
  /** The game's own UI strings, as for play. */
  t: (key: string, values?: Record<string, string | number>) => string;
  storage: GameStorage;
}

/**
 * A game's analysis view for its finished games (chess: step through the
 * moves with Stockfish's evaluation), exported as `analysis` from
 * `analysis/index.ts` and loaded lazily by a finished game's page.
 */
export interface AnalysisModule {
  mount(container: HTMLElement, context: AnalysisContext): { destroy(): void };
}
