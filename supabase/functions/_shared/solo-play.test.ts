// The server's verdict on single-player games, on the recorded fixtures.
// Run: deno test _shared/solo-play.test.ts
import { readyLexicons } from "./engines.ts";
import { dailyClaimOf, judgeSolo, type IssuedPlay, type SoloRecord } from "./solo-play.ts";
import { equal, fixture, pack } from "./test-utils.ts";

function setup(id: string, playedForMs = 600_000) {
  const { f, game } = fixture(id, "race");
  if (!f.actions) throw new Error(`${id} actions`);
  const now = new Date("2026-10-25T12:00:00Z");
  const play: IssuedPlay = { seed: f.seed, startedAt: new Date(now.getTime() - playedForMs), now };
  const record: SoloRecord = {
    playId: "00000000-0000-4000-8000-000000000000",
    gameId: id,
    version: f.version,
    mode: "solo",
    config: f.config,
    log: pack(f.actions),
    result: f.expected.result,
    durationMs: playedForMs - 10_000,
  };
  return { game, play, record, fixture: f };
}

Deno.test("honest games count, with the replay's score", () => {
  for (const id of ["2048", "snake", "sudoku"]) {
    const { game, play, record, fixture } = setup(id);
    const v = judgeSolo(game, play, record);
    equal(
      [v.status, v.reason],
      ["counted", fixture.expected.result.completed ? "completed" : "over"],
      id,
    );
    equal(v.score, fixture.expected.result.score ?? null, `${id} score`);
  }
});

Deno.test("a claimed score the moves don't reach is set aside", () => {
  const { game, play, record } = setup("2048");
  const v = judgeSolo(game, play, { ...record, result: { ...record.result, score: 99_999 } });
  equal([v.status, v.reason], ["review", "replay-mismatch"], "verdict");
});

Deno.test("a hint marks a game as assisted, and it still counts", () => {
  const { game, play, record, fixture } = setup("sudoku");
  // A hint fills the last cell instead of the player.
  const moves = fixture.actions ?? [];
  const last = moves.at(-1) as { cell: number };
  const actions = [...moves.slice(0, -1), { type: "hint", cell: last.cell }];
  const v = judgeSolo(game, play, { ...record, log: pack(actions) });
  equal([v.status, v.assisted, v.completed], ["counted", true, true], "verdict");
});

Deno.test("too fast: Snake's ticks in less time than they take, moves faster than hands", () => {
  // 194 ticks at 115 ms or so can't fit in the second since the play was issued.
  const snake = setup("snake", 1000);
  equal(
    judgeSolo(snake.game, snake.play, { ...snake.record, durationMs: 900 }).reason,
    "too-fast",
    "snake",
  );
  // 158 moves of 2048 in 2 s.
  const quick = setup("2048", 2000);
  equal(
    judgeSolo(quick.game, quick.play, { ...quick.record, durationMs: 1900 }).reason,
    "too-fast",
    "2048",
  );
});

Deno.test("too fast: a short claimed time, sent long after the play was issued", () => {
  // The whole easy puzzle in 2 s of solve time, sent 10 minutes later.
  const { game, play, record } = setup("sudoku");
  const v = judgeSolo(game, play, {
    ...record,
    result: { ...record.result, timeMs: 2000 },
    durationMs: 2000,
  });
  equal([v.status, v.reason], ["review", "too-fast"], "verdict");
});

Deno.test("a play time longer than since the play was issued is set aside", () => {
  const { game, play, record } = setup("2048", 60_000);
  equal(
    judgeSolo(game, play, { ...record, durationMs: 3_600_000 }).reason,
    "time-mismatch",
    "verdict",
  );
});

Deno.test("a config the game doesn't offer, or junk, is set aside", () => {
  const sudoku = setup("sudoku");
  equal(
    judgeSolo(sudoku.game, sudoku.play, { ...sudoku.record, config: { difficulty: "impossible" } })
      .reason,
    "bad-config",
    "difficulty",
  );
  equal(
    judgeSolo(sudoku.game, sudoku.play, {
      ...sudoku.record,
      config: { difficulty: "easy", extra: 1 },
    }).reason,
    "bad-config",
    "extra key",
  );
  const g2048 = setup("2048");
  equal(
    judgeSolo(g2048.game, g2048.play, { ...g2048.record, config: { size: 3 } }).reason,
    "bad-config",
    "2048 has none",
  );
  equal(
    judgeSolo(g2048.game, g2048.play, { ...g2048.record, log: { dict: [], runs: "zz" } }).reason,
    "bad-log",
    "junk log",
  );
  // Falling Blocks' garbage lines are a rooms-only option: alone, garbage
  // could be made up to clear rows the easy way.
  // Its fixture stops before the game ends, so claim the score it reached.
  const setupBlocks = setup("falling-blocks");
  const blocks = {
    ...setupBlocks,
    record: { ...setupBlocks.record, result: { score: 4762, completed: false } },
  };
  equal(
    judgeSolo(blocks.game, blocks.play, { ...blocks.record, config: { garbage: true } }).reason,
    "bad-config",
    "garbage alone",
  );
  equal(
    judgeSolo(blocks.game, blocks.play, blocks.record).reason !== "bad-config",
    true,
    "no garbage alone is fine",
  );
});

Deno.test("a daily puzzle's day rides in its config, well formed or set aside", async () => {
  const { game, play, record } = setup("word-of-the-day");
  await readyLexicons(game);
  const v = judgeSolo(game, play, record);
  equal([v.status, v.reason], ["counted", "completed"], "the day's word");
  equal(
    dailyClaimOf("word", v.config),
    { kind: "word", pack: "bg", day: "2026-11-14", word: "котка" },
    "its claim",
  );
  const config = record.config as Record<string, unknown>;
  for (const daily of [{ day: "today", word: "котка" }, { day: "2026-11-14" }, "котка", null]) {
    equal(
      judgeSolo(game, play, { ...record, config: { ...config, daily } }).reason,
      "bad-config",
      `junk ${JSON.stringify(daily)}`,
    );
  }
  // Other games can't carry one.
  const sudoku = setup("sudoku");
  const extra = {
    ...(sudoku.record.config as Record<string, unknown>),
    daily: { day: "2026-11-14", word: "x" },
  };
  equal(
    judgeSolo(sudoku.game, sudoku.play, { ...sudoku.record, config: extra }).reason,
    "bad-config",
    "sudoku",
  );
});

Deno.test("a daily crossword carries its puzzle's id", () => {
  const { game, play, record } = setup("crossword");
  const v = judgeSolo(game, play, record);
  equal([v.status, v.reason], ["counted", "completed"], "the day's puzzle");
  equal(
    dailyClaimOf("crossword", v.config),
    { kind: "crossword", pack: "bg", day: "2026-11-15", puzzle: "d001" },
    "its claim",
  );
  const config = record.config as Record<string, unknown>;
  for (const daily of [
    { day: "2026-11-15", puzzle: "p001" },
    { day: "2026-11-15", puzzle: "d1" },
    { day: "2026-11-15", word: "котка" },
    { day: "2026-11-15", puzzle: "d001", extra: 1 },
  ]) {
    equal(
      judgeSolo(game, play, { ...record, config: { ...config, daily } }).reason,
      "bad-config",
      `junk ${JSON.stringify(daily)}`,
    );
  }
});
