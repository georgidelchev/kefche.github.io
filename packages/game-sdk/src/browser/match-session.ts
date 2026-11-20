// A real-time match in the page (Phase 14 step 14): against bots, or two
// people on one device. The setup screen gives the seats (context.match);
// this runs the match on the SDK's fixed-step loop with MatchRunner, takes
// each local person's input, records every tick for the server's replay,
// and reports the finish with the placings. Online matches (the arena
// server as the authority) come in step 15.

import {
  MatchRunner,
  matchOutcome,
  recordTick,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type MatchTick,
} from "../match";
import { packActions, type PackedLog } from "../race-log";
import { createLoop, type Loop } from "./loop";

import type { GameContext } from "./game-module";

/** What a match against bots or on one device sends for the server to replay. */
export interface MatchLog {
  config: unknown;
  /** Each seat: a person, or a bot and its difficulty. */
  seats: ({ kind: "human" } | { kind: "bot"; difficulty: string })[];
  /** The people's inputs at every tick, packed (match.ts recordTick). */
  ticks: PackedLog;
}

export interface MatchSessionOptions<World, Input, Config> {
  engine: MatchEngine<World, Input, Config>;
  bots: MatchBots<World, Input>;
  config: Config;
  /** A seat's team (seats on a team share a place); by default each seat is its own. */
  teamOf?: (seat: number, seats: number) => number;
  /** Draws the match each frame: `alpha` (0–1) is how far the clock is towards the next tick. */
  render: (alpha: number) => void;
  /** After each tick (sounds, the HUD). */
  onTick?: () => void;
  /** At the end, with each seat's place and result. */
  onEnd?: (placings: number[], outcome: number[]) => void;
}

export interface MatchSession<World, Input, Config> {
  readonly runner: MatchRunner<World, Input, Config>;
  readonly seats: readonly MatchSeat[];
  /** The seats this device's people play, in seat order (one, or two on one device). */
  readonly local: readonly number[];
  /** A person's input from now on. */
  setInput(seat: number, input: Input): void;
  /** Starts the clock; the match runs to its end. */
  start(): void;
  pause(): void;
  resume(): void;
  readonly started: boolean;
  dispose(): void;
}

export function createMatchSession<World, Input, Config>(
  context: GameContext,
  options: MatchSessionOptions<World, Input, Config>,
): MatchSession<World, Input, Config> {
  const { engine, bots, config } = options;
  const match = context.match;
  const setup = match?.seats ?? [
    { kind: "human" as const },
    { kind: "bot" as const, difficulty: "medium" as const },
  ];
  const names = match?.names ?? [];
  const seats: MatchSeat[] = setup.map((seat, i) => ({
    name: names[i] ?? "",
    bot: seat.kind === "bot" ? seat.difficulty : null,
    team: options.teamOf ? options.teamOf(i, setup.length) : i,
  }));
  const runner = new MatchRunner(engine, bots, config, seats, context.seed);
  const local = seats.flatMap((seat, i) => (seat.bot === null ? [i] : []));
  const people: (Input | undefined)[] = seats.map(() => undefined);
  const ticks: MatchTick[] = [];
  let started = false;
  let ended = false;
  // Paused by the player (the loop also pauses itself while the tab is hidden).
  let held = false;
  const onVisibility = () => {
    if (!document.hidden && started && !ended && !held) loop.resume();
  };
  document.addEventListener("visibilitychange", onVisibility);

  const finish = () => {
    if (ended) return;
    ended = true;
    loop.stop();
    options.render(1);
    const placings = runner.placings();
    const outcome = matchOutcome(placings);
    options.onEnd?.(placings, outcome);
    const log: MatchLog = {
      config,
      seats: setup.map((seat) =>
        seat.kind === "human" ? { kind: "human" } : { kind: "bot", difficulty: seat.difficulty },
      ),
      ticks: packActions(ticks),
    };
    context.report({ type: "finish", result: { completed: true, outcome }, matchLog: log });
  };

  const loop: Loop = createLoop({
    stepMs: 1000 / engine.ticksPerSecond,
    step: () => {
      ticks.push(recordTick(engine.inputCodec, seats, people));
      runner.step(people);
      options.onTick?.();
      if (runner.over) finish();
    },
    render: (alpha) => {
      options.render(alpha);
    },
  });

  return {
    runner,
    seats,
    local,
    setInput(seat, input) {
      if (seats[seat]?.bot === null) people[seat] = input;
    },
    start() {
      if (started || ended) return;
      started = true;
      loop.start();
    },
    pause() {
      held = true;
      if (started && !ended) loop.pause();
    },
    resume() {
      held = false;
      if (started && !ended) loop.resume();
    },
    get started() {
      return started;
    },
    dispose() {
      ended = true;
      loop.stop();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
