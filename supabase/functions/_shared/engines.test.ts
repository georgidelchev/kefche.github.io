// The bundled engines (engines.gen.js) replay, in Deno, the games recorded in
// Node by `pnpm functions:engines --fixtures` to the same end. Run:
// deno test _shared/engines.test.ts
import {
  canonicalJson,
  GAMES,
  readyLexicons,
  replayArena,
  replayMatch,
  replayRace,
  replayTurn,
  type SeatedAction,
} from "./engines.ts";
import fixtures from "./engines.fixtures.json" with { type: "json" };

interface Fixture {
  id: string;
  version: number;
  config: unknown;
  seed: string;
  /** Turn games: how many seats; matches: each seat, a bot's difficulty or null for a person. */
  seats?: number | (string | null)[];
  /** Matches: the people's inputs at each tick. */
  ticks?: unknown[];
  /** Race games' actions; real-time games' input at each tick of one solo life. */
  actions?: unknown[];
  moves?: SeatedAction[];
  /** Real-time games: the player's look, and how the life ended. */
  look?: number;
  end?: "out" | "playing";
  expected: {
    result?: unknown;
    score?: number | null;
    progress?: number;
    placings?: number[];
    outcome?: number[];
    ticks?: number;
    state: string;
  };
}
const all = fixtures as Fixture[];

async function hash(state: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(state));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function equal(actual: unknown, wanted: unknown, what: string) {
  if (canonicalJson(actual) !== canonicalJson(wanted)) {
    throw new Error(`${what}: ${canonicalJson(actual)}, expected ${canonicalJson(wanted)}`);
  }
}

Deno.test("every game has a fixture, for its current version", () => {
  equal([...GAMES.keys()].sort(), all.map((f) => f.id).sort(), "games");
  for (const f of all) equal(GAMES.get(f.id)?.version, f.version, `${f.id} version`);
});

for (const f of all) {
  Deno.test(`${f.id}: the recorded game replays to the same end`, async () => {
    const game = GAMES.get(f.id);
    if (!game) throw new Error(`no game ${f.id}`);
    await readyLexicons(game);
    const config = f.config ?? undefined;
    if (game.kind === "realtime") {
      const replay = replayArena(game, f.seed, f.look ?? 0, f.actions ?? []);
      equal(replay.result, f.expected.result, "result");
      equal(replay.alive, f.end === "playing", "how the life ended");
      equal(await hash(replay.state), f.expected.state, "final state");
    } else if (game.kind === "match") {
      const seats = (Array.isArray(f.seats) ? f.seats : []).map((bot, i) => ({
        name: "",
        bot,
        team: i,
      }));
      const replay = replayMatch(game.engine, game.bots, config, seats, f.seed, f.ticks ?? []);
      if (!replay) throw new Error("the recorded match doesn't end");
      equal(replay.runner.tick, f.expected.ticks, "ticks");
      equal(replay.placings, f.expected.placings, "placings");
      equal(replay.outcome, f.expected.outcome, "outcome");
      equal(await hash(replay.runner.world), f.expected.state, "final state");
    } else if (game.kind === "race") {
      const replay = replayRace(game.engine, config, f.seed, f.actions ?? []);
      equal(replay.result, f.expected.result, "result");
      equal(replay.score, f.expected.score, "score");
      equal(replay.progress, f.expected.progress, "progress");
      equal(await hash(replay.state), f.expected.state, "final state");
    } else {
      const replay = replayTurn(
        game.engine,
        config,
        typeof f.seats === "number" ? f.seats : 2,
        f.seed,
        f.moves ?? [],
      );
      equal(replay.refused, 0, "refused");
      equal(replay.result, f.expected.result, "result");
      equal(await hash(replay.state), f.expected.state, "final state");
    }
  });
}

Deno.test("turn games: a move out of turn, an illegal one, or after the end is refused", () => {
  const f = all.find((x) => x.id === "four-in-a-row");
  const game = GAMES.get("four-in-a-row");
  if (!f?.moves || game?.kind !== "turn") throw new Error("four-in-a-row fixture");
  const [first, ...rest] = f.moves;
  if (!first) throw new Error("empty fixture");
  const forged: SeatedAction[] = [
    // The second seat before the first has moved.
    { seat: 1, action: first.action },
    // No such column.
    { seat: first.seat, action: { column: 99 } },
    first,
    ...rest,
    // The game is over.
    { seat: 0, action: { column: 0 } },
  ];
  const replay = replayTurn(game.engine, undefined, 2, f.seed, forged);
  equal(replay.refused, 3, "refused");
  equal(replay.result, f.expected.result, "the real game still counts");
});

Deno.test("chess: resigning is a side action, taken out of turn", () => {
  const game = GAMES.get("chess");
  if (game?.kind !== "turn") throw new Error("chess");
  const replay = replayTurn(game.engine, { takebacks: false }, 2, "x", [
    { seat: 0, action: { type: "move", uci: "e2e4" } },
    { seat: 0, action: { type: "resign" } },
  ]);
  equal(replay.refused, 0, "refused");
  equal(replay.result?.outcome, [0, 1], "white resigned");
});
