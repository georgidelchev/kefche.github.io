// A real-time match in the page (Phase 14 steps 14 and 15). One shape for the
// game whoever runs the match:
//
// - **Here** (against bots, or two people on one device): the seats come from
//   the setup screen (context.match), MatchRunner steps the world on the SDK's
//   fixed-step loop, every tick is recorded for the server's replay, and the
//   finish reports the placings and the record.
// - **On the arena server** (a room's match, context.online.table): the page
//   sends its player's input when it changes and draws the server's
//   snapshots, a little behind, between the last two. The server reports the
//   result; the finish here only shows it.
//
// The game draws from `frame()`: the snapshots either side of now and how
// far between them, whichever runs the match. Its own paddle or car can be
// drawn from its own input straight away (prediction), the rest from frames.

import { inputHex } from "../arena-log";
import {
  MatchRunner,
  matchOutcome,
  recordTick,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type MatchTick,
} from "../match";
import {
  MATCH_PING,
  MATCH_VERSION,
  matchServerText,
  type MatchClientText,
} from "../match-protocol";
import { packActions, type PackedLog } from "../race-log";
import { parseTableText } from "../table-protocol";
import { createLoop, type Loop } from "./loop";

import type { BotDifficulty } from "../manifest";
import type { GameContext } from "./game-module";

/** What a match against bots or on one device sends for the server to replay. */
export interface MatchLog {
  config: unknown;
  /** Each seat: a person, or a bot and its difficulty. */
  seats: ({ kind: "human" } | { kind: "bot"; difficulty: string })[];
  /** The people's inputs at every tick, packed (match.ts recordTick). */
  ticks: PackedLog;
}

/** A seat as a match needs it: a person, or a bot and its difficulty. */
type SeatKind = { kind: "human" } | { kind: "bot"; difficulty: BotDifficulty };

export interface MatchFrame<Snapshot> {
  previous: Snapshot;
  current: Snapshot;
  /** 0–1: how far now is from `previous` towards `current`. */
  alpha: number;
}

export interface MatchSessionOptions<World, Input, Config, Snapshot> {
  engine: MatchEngine<World, Input, Config, Snapshot>;
  bots: MatchBots<World, Input>;
  config: Config;
  /** A seat's team (seats on a team share a place); by default each seat is its own. */
  teamOf?: (seat: number, seats: number, config: Config) => number;
  /** After each new frame (sounds, the HUD). */
  onFrame?: () => void;
  /** At the end, with each seat's place and result. */
  onEnd?: (placings: number[], outcome: number[]) => void;
}

export interface MatchSession<Input, Snapshot> {
  readonly seats: readonly MatchSeat[];
  /** The seats this device's people play, in seat order (one, two on one device, none watching). */
  readonly local: readonly number[];
  readonly online: boolean;
  /** A person's input from now on (online: sent to the server). */
  setInput(seat: number, input: Input): void;
  /** What to draw now; null until the first snapshot. */
  frame(): MatchFrame<Snapshot> | null;
  /** Starts the match here (online: the server starts it). */
  start(): void;
  pause(): void;
  resume(): void;
  readonly started: boolean;
  readonly over: boolean;
  dispose(): void;
}

/** Online, snapshots are drawn this far behind the newest, so there's usually one either side. */
const BEHIND_MS = 100;
/** Online, an input goes at most this often (the latest one): ten a second, as the cost allows. */
const INPUT_MS = 100;
const PING_MS = 20_000;
/**
 * Online, after this long without reaching the server (past the free plan's
 * daily limit, or no network), the session stops trying and reports
 * "unreachable": the page then offers to try again or play bots here.
 */
const GIVE_UP_MS = 15_000;

export function createMatchSession<World, Input, Config, Snapshot>(
  context: GameContext,
  options: MatchSessionOptions<World, Input, Config, Snapshot>,
): MatchSession<Input, Snapshot> {
  const match = context.match;
  // Without a setup (not expected), a person against a medium bot.
  const setup: SeatKind[] = (
    match?.seats ?? [{ kind: "human" }, { kind: "bot", difficulty: "medium" }]
  ).map((seat) =>
    seat.kind === "human" ? { kind: "human" } : { kind: "bot", difficulty: seat.difficulty },
  );
  const names = match?.names ?? [];
  const seats: MatchSeat[] = setup.map((seat, i) => ({
    name: names[i] ?? "",
    bot: seat.kind === "bot" ? seat.difficulty : null,
    team: options.teamOf
      ? options.teamOf(i, setup.length, options.config)
      : options.engine.teamOf
        ? options.engine.teamOf(i, setup.length, options.config)
        : i,
  }));
  const table = context.online?.table;
  return match?.mode === "online" && table
    ? onlineSession(context, options, seats, table)
    : localSession(context, options, seats, setup);
}

function localSession<World, Input, Config, Snapshot>(
  context: GameContext,
  options: MatchSessionOptions<World, Input, Config, Snapshot>,
  seats: MatchSeat[],
  setup: readonly SeatKind[],
): MatchSession<Input, Snapshot> {
  const { engine, bots, config } = options;
  const runner = new MatchRunner(engine, bots, config, seats, context.seed);
  const local = seats.flatMap((seat, i) => (seat.bot === null ? [i] : []));
  const people: (Input | undefined)[] = seats.map(() => undefined);
  const ticks: MatchTick[] = [];
  let previous = engine.snapshot(runner.world);
  let current = previous;
  let alpha = 1;
  let started = false;
  let ended = false;
  // Paused by the player (the loop also pauses itself while the tab is hidden).
  let held = false;

  const finish = () => {
    if (ended) return;
    ended = true;
    loop.stop();
    alpha = 1;
    const placings = runner.placings();
    const outcome = matchOutcome(
      placings,
      seats.map((s) => s.team),
    );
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
      previous = current;
      current = engine.snapshot(runner.world);
      options.onFrame?.();
      if (runner.over) finish();
    },
    render: (a) => {
      alpha = a;
    },
  });
  const onVisibility = () => {
    if (!document.hidden && started && !ended && !held) loop.resume();
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    seats,
    local,
    online: false,
    setInput(seat, input) {
      // As the replay will read it: through the codec (targets are rounded there).
      if (seats[seat]?.bot === null) {
        people[seat] = engine.inputCodec.decode(engine.inputCodec.encode(input)) ?? undefined;
      }
    },
    frame: () => ({ previous, current, alpha }),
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
    get over() {
      return ended;
    },
    dispose() {
      ended = true;
      loop.stop();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

function onlineSession<World, Input, Config, Snapshot>(
  context: GameContext,
  options: MatchSessionOptions<World, Input, Config, Snapshot>,
  seats: MatchSeat[],
  table: NonNullable<NonNullable<GameContext["online"]>["table"]>,
): MatchSession<Input, Snapshot> {
  const { engine } = options;
  const online = context.online;
  const snapshotMs = (1000 * engine.ticksPerSnapshot) / engine.ticksPerSecond;
  // Snapshots as they came, with when: drawn BEHIND_MS late, between the two around then.
  const received: { at: number; tick: number; snapshot: Snapshot }[] = [];
  let mySeat: number | null = context.match?.localSeat ?? null;
  let socket: WebSocket | null = null;
  let closed = false;
  let ended = false;
  let started = false;
  let lastSent = "";
  let pending: string | null = null;
  let sentAt = 0;
  let later: ReturnType<typeof setTimeout> | null = null;
  let ping: ReturnType<typeof setInterval> | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let attempts = 0;
  // Since when the server has been out of reach (null while connected).
  let downSince: number | null = performance.now();

  const send = (text: MatchClientText) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(text));
  };
  const flushInput = () => {
    if (pending === null || pending === lastSent || later !== null) return;
    const wait = sentAt + INPUT_MS - performance.now();
    if (wait > 0) {
      later = setTimeout(() => {
        later = null;
        flushInput();
      }, wait);
      return;
    }
    send({ t: "input", d: pending });
    lastSent = pending;
    sentAt = performance.now();
  };

  const connect = async () => {
    if (closed || !online) return;
    let token: string;
    try {
      token = await table.token();
    } catch {
      return;
    }
    const url = new URL(`/matches/${online.roomId}/${context.seed}`, table.url);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    socket = ws;
    ws.addEventListener("open", () => {
      send({ t: "hello", v: MATCH_VERSION, token, room: online.roomId, match: context.seed });
      ping = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send(MATCH_PING);
      }, PING_MS);
    });
    ws.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      const text = parseTableText(matchServerText, event.data);
      if (!text) return;
      if (text.t === "welcome") {
        attempts = 0;
        downSince = null;
        mySeat = text.seat;
        started = true;
        lastSent = "";
        flushInput();
      } else if (text.t === "snap") {
        received.push({ at: performance.now(), tick: text.k, snapshot: text.w as Snapshot });
        if (received.length > 8) received.shift();
        options.onFrame?.();
      } else if (text.t === "end" && !ended) {
        ended = true;
        options.onEnd?.(text.placings, text.outcome);
        context.report({ type: "finish", result: { completed: true, outcome: text.outcome } });
      } else if (text.t === "error" && (text.code === "not_in_room" || text.code === "replaced")) {
        closed = true;
      }
    });
    ws.addEventListener("close", () => {
      if (ping) clearInterval(ping);
      ping = null;
      if (closed || ended) return;
      const now = performance.now();
      downSince ??= now;
      if (now - downSince >= GIVE_UP_MS) {
        closed = true;
        context.report({ type: "unreachable" });
        return;
      }
      // Back in a moment: the match goes on without us meanwhile.
      attempts++;
      retry = setTimeout(() => void connect(), Math.min(5000, 500 * attempts));
    });
  };
  void connect();

  return {
    seats,
    get local() {
      return mySeat === null ? [] : [mySeat];
    },
    online: true,
    setInput(seat, input) {
      if (seat !== mySeat) return;
      pending = inputHex(engine.inputCodec.encode(input));
      flushInput();
    },
    frame() {
      const first = received[0];
      if (!first) return null;
      const now = performance.now() - BEHIND_MS;
      for (let i = received.length - 1; i > 0; i--) {
        const a = received[i - 1];
        const b = received[i];
        if (a && b && a.at <= now) {
          const span = Math.max(1, Math.min(b.at - a.at, snapshotMs * 3));
          return {
            previous: a.snapshot,
            current: b.snapshot,
            alpha: Math.min(1, (now - a.at) / span),
          };
        }
      }
      return { previous: first.snapshot, current: first.snapshot, alpha: 1 };
    },
    start() {
      // The server starts the match.
    },
    pause() {
      // A room's match doesn't stop for one player.
    },
    resume() {
      // Nor resume.
    },
    get started() {
      return started;
    },
    get over() {
      return ended;
    },
    dispose() {
      closed = true;
      if (ping) clearInterval(ping);
      if (retry) clearTimeout(retry);
      if (later) clearTimeout(later);
      socket?.close();
    },
  };
}
