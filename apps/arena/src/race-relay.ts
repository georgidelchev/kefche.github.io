// One race relay (Phase 14, ADR-0055): a Durable Object per room's race,
// passing each racer's small frames to the others (ghosts, garbage lines).
// It checks who joins (the room's members, with their own access token,
// through table_entry), lets only seated racers send, and keeps nothing:
// no storage, no record, no report. It sleeps between frames (the WebSocket
// Hibernation API): sockets keep who they are in their attachments, and
// pings are answered without waking it.
import { DurableObject } from "cloudflare:workers";

import {
  RACE_RELAY_MAX,
  RACE_RELAY_PING,
  RACE_RELAY_PONG,
  RACE_RELAY_RATE,
  RACE_RELAY_VERSION,
  parseTableText,
  raceRelayClientText,
  type RaceRelayServerText,
  type TableErrorCode,
} from "@kefche/game-sdk";

import { tableEntry } from "./table-entry";

import type { Env } from "./env";

const HELLO_MS = 5000;

/** Who a socket is, kept across hibernation. */
interface Attachment {
  /** "<room>/<room's match seed>", the object's name. */
  name: string;
  userId: string | null;
  /** null: watching (or not welcomed yet). */
  seat: number | null;
  welcomed: boolean;
}

export class RaceRelay extends DurableObject<Env> {
  private readonly frames = new WeakMap<WebSocket, { count: number; since: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair(RACE_RELAY_PING, RACE_RELAY_PONG),
    );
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
    if (this.flooding(ws)) {
      this.refuse(ws, "closing");
      return;
    }
    const me = this.attachment(ws);
    // Too long to be a racer's frame (a hello's token makes it the longest).
    if (typeof message !== "string" || (me.welcomed && message.length > RACE_RELAY_MAX)) {
      if (!me.welcomed) this.refuse(ws, "hello_expected");
      return;
    }
    const text = parseTableText(raceRelayClientText, message);
    if (text?.t === "hello" && !me.welcomed) {
      await this.hello(ws, me, text.v, text.token, text.room, text.match);
      return;
    }
    if (text?.t !== "relay" || !me.welcomed) {
      this.refuse(ws, "hello_expected");
      return;
    }
    if (me.seat === null) return;
    const frame = JSON.stringify({
      t: "relay",
      seat: me.seat,
      d: text.d,
    } satisfies RaceRelayServerText);
    for (const other of this.ctx.getWebSockets()) {
      if (other === ws || !this.attachment(other).welcomed) continue;
      try {
        other.send(frame);
      } catch {
        // Closing; nothing to clean up.
      }
    }
  }

  private async hello(
    ws: WebSocket,
    me: Attachment,
    version: number,
    token: string,
    room: string,
    match: string,
  ): Promise<void> {
    if (version !== RACE_RELAY_VERSION) {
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
    const seat = entry.seat !== null && entry.seat < entry.players ? entry.seat : null;
    // One socket per player: another tab takes over.
    for (const other of this.ctx.getWebSockets()) {
      const them = this.attachment(other);
      if (other !== ws && them.welcomed && them.userId === entry.userId) {
        this.refuse(other, "replaced");
      }
    }
    ws.serializeAttachment({
      ...me,
      userId: entry.userId,
      seat,
      welcomed: true,
    } satisfies Attachment);
    this.send(ws, { t: "welcome", seat });
  }

  private send(ws: WebSocket, value: RaceRelayServerText): void {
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
    const f = this.frames.get(ws) ?? { count: 0, since: now };
    if (now - f.since >= 1000) {
      f.count = 0;
      f.since = now;
    }
    f.count++;
    this.frames.set(ws, f);
    return f.count > RACE_RELAY_RATE;
  }

  /** An error frame, then the socket closes. */
  private refuse(ws: WebSocket, code: TableErrorCode): void {
    this.send(ws, { t: "error", code });
    try {
      ws.close(4001, code);
    } catch {
      // Already closed.
    }
  }
}
