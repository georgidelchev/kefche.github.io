// Real-time matches (Phase 14 Part 2): a duel, a team game or a battle between
// a room's seats, with a start, an end and placings. Unlike an arena (drop-in,
// lives, no end), a match has fixed seats from the setup or the room.
//
// One authority steps the world in fixed ticks: the page (against bots, or
// two people on one device) or the arena server (online, step 15). The
// world changes in place, as an arena's does, and stays deterministic: no
// clocks, no Math.random, no Math.sin (det-math), so the same seed, seats and
// inputs give the same match everywhere. That is how the server replays a
// match played against bots: the person's input at every tick is recorded
// (arena-log's hex), and MatchRunner, the same code here and in Deno, steps
// the world with the same bots thinking on the same ticks from the same Rng.

import { hexInput, inputHex } from "./arena-log";
import { Rng } from "./prng";

import type { BotDifficulty } from "./manifest";
import type { InputCodec } from "./realtime";

/** Who sits in a match. */
export interface MatchSeat {
  /** Shown beside them. */
  name: string;
  /** The bot's difficulty, or null for a person. */
  bot: BotDifficulty | null;
  /** Their team (seats on a team share a place); in a free-for-all, their seat. */
  team: number;
}

export interface MatchEngine<World, Input, Config = undefined, Snapshot = unknown> {
  readonly ticksPerSecond: number;
  /** Ticks between the snapshots an online match sends (a divisor of ticksPerSecond). */
  readonly ticksPerSnapshot: number;
  /** A match ends by this tick at the latest (the server replays no further). */
  readonly maxTicks: number;
  createWorld(config: Config, seats: readonly MatchSeat[], seed: string): World;
  /** Advances one tick, in place, with each seat's input (undefined: keeps doing what it did). */
  step(world: World, inputs: readonly (Input | undefined)[]): void;
  over(world: World): boolean;
  /** Each seat's place once over: 1 is first, and seats level (or on a team) share a place. */
  placings(world: World): number[];
  /**
   * What the players see of the world now: small and plain (JSON), the same
   * shape the page draws whether the match runs here or on the server.
   */
  snapshot(world: World): Snapshot;
  readonly inputCodec: InputCodec<Input>;
  /**
   * A team game's sides (seats on a side share their result), which may
   * depend on the match's options (a co-op or versus option); without it
   * each seat plays for itself.
   */
  teamOf?(seat: number, seats: number, config: Config): number;
}

/** Each seat's team for an engine with `count` seats and this config. */
export function matchTeams<Config>(
  engine: { teamOf?(seat: number, seats: number, config: Config): number },
  count: number,
  config: Config,
): number[] {
  return Array.from({ length: count }, (_, i) =>
    engine.teamOf ? engine.teamOf(i, count, config) : i,
  );
}

/** A match bot: like an arena's, it thinks every few ticks (its reaction time) inside the world. */
export interface MatchBot<World, Input> {
  readonly thinkEvery: number;
  steer(world: World, seat: number, context: { rng: Rng }): Input;
}

export type MatchBots<World, Input> = Readonly<
  Partial<Record<BotDifficulty, MatchBot<World, Input>>>
>;

/**
 * A seat's result from the placings: 1 when its side alone is in first
 * place, 0.5 sharing it with another side, 0 otherwise. A side is the seat's
 * team (`teams`), or the seat itself.
 */
export function matchOutcome(placings: readonly number[], teams?: readonly number[]): number[] {
  const firsts = new Set(placings.flatMap((p, i) => (p === 1 ? [teams?.[i] ?? i] : []))).size;
  return placings.map((p) => (p !== 1 ? 0 : firsts === 1 ? 1 : 0.5));
}

/**
 * Steps a match: the people's inputs as given, the bots' from their own
 * thinking. The same in the page, on the arena server and in the server's
 * replay, so a match against bots replays exactly.
 */
export class MatchRunner<World, Input, Config> {
  readonly world: World;
  private readonly rng: Rng;
  private readonly botInputs: (Input | undefined)[];
  private ticks = 0;
  /** Each seat's side, from the engine and the config. */
  readonly teams: readonly number[];

  constructor(
    private readonly engine: MatchEngine<World, Input, Config>,
    private readonly bots: MatchBots<World, Input>,
    config: Config,
    readonly seats: readonly MatchSeat[],
    seed: string,
  ) {
    this.world = engine.createWorld(config, seats, seed);
    this.teams = matchTeams(engine, seats.length, config);
    this.rng = Rng.fromSeed(`${seed}:match-bots`);
    this.botInputs = seats.map(() => undefined);
  }

  get tick(): number {
    return this.ticks;
  }

  get over(): boolean {
    return this.engine.over(this.world) || this.ticks >= this.engine.maxTicks;
  }

  /** One tick, with the people's inputs by seat (bots' seats are ignored there). */
  step(people: readonly (Input | undefined)[]): void {
    if (this.over) return;
    const inputs = this.seats.map((seat, i) => {
      if (seat.bot === null) return people[i];
      const bot = this.bots[seat.bot];
      // Bots think on ticks spread by seat, so they don't all react at once.
      if (bot && (this.ticks + i) % bot.thinkEvery === 0) {
        this.botInputs[i] = bot.steer(this.world, i, { rng: this.rng });
      }
      return this.botInputs[i];
    });
    this.engine.step(this.world, inputs);
    this.ticks++;
  }

  /** Placings once over (a match stopped at maxTicks is placed as it stands). */
  placings(): number[] {
    return this.engine.placings(this.world);
  }
}

/** A tick of the record: each person's input in effect, as hex (null before their first), in seat order. */
export type MatchTick = (string | null)[];

/** A tick's record from the people's inputs (bots' seats are left out). */
export function recordTick<Input>(
  codec: InputCodec<Input>,
  seats: readonly MatchSeat[],
  people: readonly (Input | undefined)[],
): MatchTick {
  return seats.flatMap((seat, i) => {
    if (seat.bot !== null) return [];
    const input = people[i];
    return [input === undefined ? null : inputHex(codec.encode(input))];
  });
}

/**
 * Replays a match from its record: throws when a tick doesn't read (wrong
 * length, bad hex, an input that doesn't decode), and is null when the
 * record ends before the match does. The engine's rules decide the rest.
 */
export function replayMatch<World, Input, Config>(
  engine: MatchEngine<World, Input, Config>,
  bots: MatchBots<World, Input>,
  config: Config,
  seats: readonly MatchSeat[],
  seed: string,
  ticks: readonly unknown[],
): { runner: MatchRunner<World, Input, Config>; placings: number[]; outcome: number[] } | null {
  const runner = new MatchRunner(engine, bots, config, seats, seed);
  const people = seats.flatMap((seat, i) => (seat.bot === null ? [i] : []));
  const current: (Input | undefined)[] = seats.map(() => undefined);
  for (const tick of ticks) {
    if (runner.over) break;
    if (!Array.isArray(tick) || tick.length !== people.length) throw new Error("bad tick");
    for (let k = 0; k < people.length; k++) {
      const hex: unknown = tick[k];
      const seat = people[k];
      if (seat === undefined) throw new Error("bad tick");
      if (hex === null) {
        current[seat] = undefined;
        continue;
      }
      if (typeof hex !== "string") throw new Error("bad tick");
      const bytes = hexInput(hex);
      const input = bytes ? engine.inputCodec.decode(bytes) : null;
      if (input === null) throw new Error("bad input");
      current[seat] = input;
    }
    runner.step(current);
  }
  if (!runner.over) return null;
  const placings = runner.placings();
  return { runner, placings, outcome: matchOutcome(placings, runner.teams) };
}
