// One room's real-time match (Phase 14 step 15): a Durable Object per match at
// /matches/<room>/<match seed>. It checks who joins (the room's members, with
// their own access token, through table_entry), builds the match from the
// room's seats, bots and options on the match's seed, and steps it with the
// SDK's MatchRunner, the same code the page and the server's replay run. It
// takes each player's input as it changes, sends everyone a snapshot at the
// game's rate, and at the end sends the placings and reports every tick's
// inputs to submit-match, which replays and records the match once.
//
// It waits for the room's people (or MATCH_WAIT_MS), counts down, and runs
// only while the match lasts; an absent player's side stands still. When
// everyone has left for a while, the match is dropped unreported.
import { DurableObject } from "cloudflare:workers";

import {
  hexInput,
  MATCH_COUNTDOWN_MS,
  MATCH_INPUT_RATE,
  MATCH_PING,
  MATCH_PONG,
  MATCH_TEXT_MAX,
  MATCH_VERSION,
  MATCH_WAIT_MS,
  MatchRunner,
  matchClientText,
  matchOutcome,
  matchTeams,
  packActions,
  parseTableText,
  recordTick,
  type MatchServerText,
  type MatchTick,
  type TableErrorCode,
} from "@kefche/game-sdk";

import { MATCH_GAMES, type MatchGame } from "./matches";
import { tableEntry, type TableEntry } from "./table-entry";

import type { Env } from "./env";

const HELLO_MS = 5000;
/** Most ticks to catch up at once after a stall. */
const MAX_CATCH_UP = 5;
/** With nobody connected this long, the match is dropped. */
const EMPTY_MS = 30_000;
const RETRY_MS = [1_000, 5_000];
const BOT_LEVELS = ["easy", "medium", "hard"] as const;

interface Attachment {
  name: string;
  userId: string | null;
  seat: number | null;
  welcomed: boolean;
}

interface Running {
  game: MatchGame;
  entry: TableEntry;
  runner: MatchRunner<unknown, unknown, unknown>;
  /** Seats that are people, and their current inputs. */
  people: unknown[];
  ticks: MatchTick[];
  /** When the first tick is due (Date.now()), once counting down. */
  startAt: number | null;
  firstHello: number;
}

export class MatchRoom extends DurableObject<Env> {
  private running: Running | null = null;
  private loop: ReturnType<typeof setInterval> | null = null;
  private dueAt = 0;
  private emptySince: number | null = null;
  private ended = false;
  private readonly inputs = new WeakMap<WebSocket, { count: number; since: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(MATCH_PING, MATCH_PONG));
  }

  override fetch(request: Request): Response {
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    const name = new URL(request.url).pathname.split("/").slice(2, 4).join("/");
    setTimeout(() => {
      if (!this.attachment(server).welcomed) this.refuse(server, "hello_timeout");
    }, HELLO_MS);
    server.serializeAttachment({
      name,
      userId: null,
      seat: null,
      welcomed: false,
    } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const me = this.attachment(ws);
    if (typeof message !== "string" || message.length > MATCH_TEXT_MAX) {
      if (!me.welcomed) this.refuse(ws, "hello_expected");
      return;
    }
    const text = parseTableText(matchClientText, message);
    if (text?.t === "hello" && !me.welcomed) {
      await this.hello(ws, me, text.v, text.token, text.room, text.match);
      return;
    }
    if (text?.t !== "input" || !me.welcomed) {
      this.refuse(ws, "hello_expected");
      return;
    }
    if (this.flooding(ws)) {
      this.refuse(ws, "closing");
      return;
    }
    const run = this.running;
    if (!run || me.seat === null) return;
    const bytes = hexInput(text.d);
    const input = bytes ? run.game.engine.inputCodec.decode(bytes) : null;
    if (input !== null) run.people[me.seat] = input;
  }

  override webSocketClose(): void {
    if (this.connected() === 0) this.emptySince ??= Date.now();
  }

  private async hello(
    ws: WebSocket,
    me: Attachment,
    version: number,
    token: string,
    room: string,
    match: string,
  ): Promise<void> {
    if (version !== MATCH_VERSION) {
      this.refuse(ws, "version");
      return;
    }
    if (me.name !== `${room}/${match}`) {
      this.refuse(ws, "not_in_room");
      return;
    }
    const entry = await tableEntry(this.env, token, room, match);
    if (typeof entry === "string") {
      this.refuse(ws, entry);
      return;
    }
    const game = MATCH_GAMES[entry.gameId];
    if (game?.manifest.version !== entry.gameVersion) {
      this.refuse(ws, "unknown_game");
      return;
    }
    this.running ??= this.build(game, entry, match);
    const seat =
      entry.seat !== null && entry.seat < entry.players && !entry.botSeats.includes(entry.seat)
        ? entry.seat
        : null;
    // One socket per player: another tab takes over.
    for (const other of this.ctx.getWebSockets()) {
      const them = this.attachment(other);
      if (other !== ws && them.welcomed && them.userId === entry.userId)
        this.refuse(other, "replaced");
    }
    ws.serializeAttachment({
      ...me,
      userId: entry.userId,
      seat,
      welcomed: true,
    } satisfies Attachment);
    this.emptySince = null;
    this.maybeStart();
    const run = this.running;
    const startsIn =
      run.startAt === null
        ? MATCH_COUNTDOWN_MS + MATCH_WAIT_MS
        : Math.max(0, run.startAt - Date.now());
    this.send(ws, { t: "welcome", seat, startsIn });
    if (this.ended) this.send(ws, this.endText());
  }

  /** The match from the room: its seats (people and bots), options and seed. */
  private build(game: MatchGame, entry: TableEntry, match: string): Running {
    const seats = Array.from({ length: entry.players }, (_, seat) => {
      const bot = entry.botSeats.includes(seat);
      const level = entry.settings.bots?.[String(seat)];
      return {
        name: "",
        bot: bot ? (BOT_LEVELS.find((l) => l === level) ?? "medium") : null,
        team: game.engine.teamOf ? game.engine.teamOf(seat, entry.players) : seat,
      };
    });
    const config = game.manifest.options?.length ? (entry.settings.options ?? {}) : undefined;
    const runner = new MatchRunner(game.engine, game.bots, config, seats, match);
    return {
      game,
      entry,
      runner,
      people: seats.map(() => undefined),
      ticks: [],
      startAt: null,
      firstHello: Date.now(),
    };
  }

  /** Counts down once every person is here, or once the wait for them runs out. */
  private maybeStart(): void {
    const run = this.running;
    if (run?.startAt !== null) return;
    const people = run.runner.seats.flatMap((s, i) => (s.bot === null ? [i] : []));
    const here = new Set(this.ctx.getWebSockets().map((ws) => this.attachment(ws).seat));
    const everyone = people.every((seat) => here.has(seat));
    if (!everyone && Date.now() - run.firstHello < MATCH_WAIT_MS) {
      // Check again when the wait runs out.
      setTimeout(() => {
        this.maybeStart();
      }, MATCH_WAIT_MS);
      return;
    }
    run.startAt = Date.now() + MATCH_COUNTDOWN_MS;
    for (const ws of this.ctx.getWebSockets()) {
      const them = this.attachment(ws);
      if (them.welcomed)
        this.send(ws, { t: "welcome", seat: them.seat, startsIn: MATCH_COUNTDOWN_MS });
    }
    this.dueAt = run.startAt;
    const tickMs = 1000 / run.game.engine.ticksPerSecond;
    this.loop = setInterval(() => {
      const now = Date.now();
      if (now < this.dueAt) return;
      const due = Math.min(MAX_CATCH_UP, 1 + Math.floor((now - this.dueAt) / tickMs));
      for (let i = 0; i < due && !this.ended; i++) {
        this.dueAt += tickMs;
        this.tick();
      }
      if (now - this.dueAt > MAX_CATCH_UP * tickMs) this.dueAt = now;
      // Nobody left for a while: drop the match.
      if (this.emptySince !== null && now - this.emptySince > EMPTY_MS) this.stop();
    }, tickMs / 2);
  }

  private tick(): void {
    const run = this.running;
    if (!run || this.ended) return;
    const { engine } = run.game;
    run.ticks.push(recordTick(engine.inputCodec, run.runner.seats, run.people));
    run.runner.step(run.people);
    if (run.runner.tick % engine.ticksPerSnapshot === 0 || run.runner.over) {
      const frame = JSON.stringify({
        t: "snap",
        k: run.runner.tick,
        w: engine.snapshot(run.runner.world),
      } satisfies MatchServerText);
      for (const ws of this.ctx.getWebSockets()) {
        if (!this.attachment(ws).welcomed) continue;
        try {
          ws.send(frame);
        } catch {
          // Closing.
        }
      }
    }
    if (run.runner.over) this.finish(run);
  }

  private endText(): MatchServerText {
    const run = this.running;
    const placings = run ? run.runner.placings() : [];
    const teams = run ? matchTeams(run.game.engine, placings.length) : [];
    return { t: "end", placings, outcome: matchOutcome(placings, teams) };
  }

  private finish(run: Running): void {
    this.ended = true;
    this.stop();
    const end = JSON.stringify(this.endText());
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(end);
      } catch {
        // Closing.
      }
    }
    void this.report(run);
  }

  private stop(): void {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  /** The match to submit-match (with ARENA_SECRET), which replays and records it once. */
  private async report(run: Running): Promise<void> {
    if (!this.env.ARENA_SECRET) return;
    const body = JSON.stringify({
      roomMatch: {
        roomId: run.entry.roomId,
        match: run.entry.settings.seed,
        gameId: run.entry.gameId,
        version: run.entry.gameVersion,
        ticks: packActions(run.ticks),
      },
    });
    for (let attempt = 0; ; attempt++) {
      let status = 0;
      try {
        const response = await fetch(`${this.env.SUPABASE_URL}/functions/v1/submit-match`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.env.ARENA_SECRET}`,
            "Content-Type": "application/json",
          },
          body,
        });
        status = response.status;
        if (response.ok) return;
      } catch {
        // The network; tried again below.
      }
      const wait = RETRY_MS[attempt];
      if (status === 400 || wait === undefined) {
        console.error("match: not reported", { status, game: run.entry.gameId });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }

  private connected(): number {
    return this.ctx.getWebSockets().filter((ws) => this.attachment(ws).welcomed).length;
  }

  private send(ws: WebSocket, value: MatchServerText): void {
    try {
      ws.send(JSON.stringify(value));
    } catch {
      // Closing.
    }
  }

  private attachment(ws: WebSocket): Attachment {
    const a = ws.deserializeAttachment() as Partial<Attachment> | null;
    return {
      name: a?.name ?? "",
      userId: a?.userId ?? null,
      seat: a?.seat ?? null,
      welcomed: a?.welcomed ?? false,
    };
  }

  private flooding(ws: WebSocket): boolean {
    const now = Date.now();
    const f = this.inputs.get(ws) ?? { count: 0, since: now };
    if (now - f.since >= 1000) {
      f.count = 0;
      f.since = now;
    }
    f.count++;
    this.inputs.set(ws, f);
    return f.count > MATCH_INPUT_RATE;
  }

  private refuse(ws: WebSocket, code: TableErrorCode): void {
    this.send(ws, { t: "error", code });
    try {
      ws.close(4001, code);
    } catch {
      // Already closed.
    }
  }
}
