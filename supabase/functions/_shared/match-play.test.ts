// The server's verdict on real-time matches against bots or on one device
// (Phase 14 step 14), on a small tug of war: each tick, each seat pulls the
// rope (−1, 0 or 1); first to drag it 300 their way wins.
// Run: deno test _shared/match-play.test.ts
import type { ServerGame } from "./engines.ts";
import { replayMatch } from "./engines.ts";
import { judgeMatch, type MatchRecord } from "./match-play.ts";
import type { IssuedPlay } from "./solo-play.ts";
import { equal } from "./test-utils.ts";

interface Rope {
  at: number;
  tick: number;
}

const tug = {
  ticksPerSecond: 30,
  maxTicks: 3000,
  createWorld: (): Rope => ({ at: 0, tick: 0 }),
  step(world: Rope, inputs: readonly (number | undefined)[]) {
    world.at += (inputs[0] ?? 0) - (inputs[1] ?? 0);
    world.tick++;
  },
  over: (world: Rope) => Math.abs(world.at) >= 300,
  placings: (world: Rope) => (world.at > 0 ? [1, 2] : world.at < 0 ? [2, 1] : [1, 1]),
  inputCodec: {
    encode: (input: number) => new Uint8Array([input + 1]),
    decode: (bytes: Uint8Array) =>
      bytes.length === 1 && (bytes[0] ?? 9) <= 2 ? (bytes[0] ?? 1) - 1 : null,
  },
};
// The bot pulls two ticks in three (its rng decides which).
const bots = {
  medium: {
    thinkEvery: 1,
    steer: (_world: Rope, _seat: number, { rng }: { rng: { next(): number } }) =>
      rng.next() < 0.67 ? 1 : 0,
  },
};

const game = {
  kind: "match",
  engine: tug,
  bots,
  version: 1,
  modes: ["solo-bots", "hotseat"],
  players: { min: 2, max: 2 },
  timers: [],
  awayPlayers: "skip",
  onlineTimer: null,
  options: [],
  maxActionsPerSecond: null,
  achievements: [],
  leaderboards: [],
  table: false,
  lexicons: [],
  dailyPuzzle: null,
} as unknown as Extract<ServerGame, { kind: "match" }>;

const now = new Date("2026-11-20T12:00:00Z");
const play: IssuedPlay = { seed: "tug", startedAt: new Date(now.getTime() - 60_000), now };
// The person pulls every tick: they win once the rope reaches 300 (their 1 against the bot's two in three).
const pulls = (n: number) => ({ dict: [["02"]], runs: `0*${n.toString(36)}` });

function record(
  ticks: number,
  outcome: (0 | 0.5 | 1)[],
  extra: Partial<MatchRecord> = {},
): MatchRecord {
  return {
    playId: "00000000-0000-4000-8000-000000000000",
    gameId: "tug",
    version: 1,
    mode: "match",
    play: "solo-bots",
    config: null,
    seats: [{ kind: "human" }, { kind: "bot", difficulty: "medium" }],
    ticks: pulls(ticks),
    result: { completed: true, outcome },
    durationMs: 50_000,
    ...extra,
  };
}

// How long the honest match takes: replay until it ends.
function honestTicks(): number {
  for (let n = 300; n < 3000; n++) {
    const v = judgeMatch(game, play, record(n, [1, 0]));
    if (v.status === "counted") return n;
  }
  throw new Error("the tug never ends");
}

Deno.test("an honest match against a bot counts, with the replay's result for the person", () => {
  const n = honestTicks();
  const v = judgeMatch(game, play, record(n, [1, 0]));
  equal(v.status, "counted", "status");
  equal(v.outcome, [1, 0], "outcome");
  equal(v.player, 0, "the person's seat");
});

Deno.test("a result the replay doesn't reach, or a log past the end, is set aside", () => {
  const n = honestTicks();
  equal(judgeMatch(game, play, record(n, [0, 1])).reason, "replay-mismatch", "a claimed loss");
  equal(
    judgeMatch(game, play, record(n + 5, [1, 0])).reason,
    "replay-mismatch",
    "ticks after the end",
  );
  equal(judgeMatch(game, play, record(n - 5, [1, 0])).reason, "replay-mismatch", "not over yet");
});

Deno.test("the seats must fit the mode, and junk is set aside", () => {
  const n = honestTicks();
  const twoPeople = record(n, [1, 0], { seats: [{ kind: "human" }, { kind: "human" }] });
  equal(judgeMatch(game, play, twoPeople).reason, "bad-seats", "two people against bots");
  const config = record(n, [1, 0], { config: { speed: 9 } });
  equal(judgeMatch(game, play, config).reason, "bad-config", "a config the game doesn't offer");
  const junk = record(n, [1, 0], { ticks: { dict: [["zz"]], runs: `0*${n.toString(36)}` } });
  equal(judgeMatch(game, play, junk).reason, "bad-log", "an input that isn't hex");
});

Deno.test("a match faster than its clock is set aside", () => {
  const n = honestTicks();
  const quick: IssuedPlay = { ...play, startedAt: new Date(now.getTime() - 500) };
  equal(
    judgeMatch(game, quick, record(n, [1, 0], { durationMs: 400 })).reason,
    "too-fast",
    "too fast",
  );
});

Deno.test("a team game: both seats of the winning side win", () => {
  // Two a side, seats 0 and 2 against 1 and 3, each side pulling as one.
  const teams = {
    ...tug,
    step(world: Rope, inputs: readonly (number | undefined)[]) {
      world.at += (inputs[0] ?? 0) + (inputs[2] ?? 0) - (inputs[1] ?? 0) - (inputs[3] ?? 0);
      world.tick++;
    },
    placings: (world: Rope) =>
      world.at > 0 ? [1, 2, 1, 2] : world.at < 0 ? [2, 1, 2, 1] : [1, 1, 1, 1],
    teamOf: (seat: number) => seat % 2,
  };
  const seats = [0, 1, 2, 3].map((i) => ({
    name: "",
    bot: i === 0 ? null : ("medium" as const),
    team: i,
  }));
  const ticks = Array.from({ length: 3000 }, () => ["02"]);
  const replay = replayMatch(teams, bots, undefined, seats, "teams", ticks);
  equal(replay?.placings, [1, 2, 1, 2], "placings");
  equal(replay?.outcome, [1, 0, 1, 0], "the winning side's two seats each win");
});
