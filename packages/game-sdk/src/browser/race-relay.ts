// A racer's side of the race relay (Phase 14, ADR-0055): connects to the
// room's race on the arena server, sends this racer's frames, passes on the
// others', and reconnects after a drop. Frames are fire-and-forget: one sent
// while disconnected is dropped, as a ghost's next position replaces it.
import {
  RACE_RELAY_MAX,
  RACE_RELAY_PING,
  RACE_RELAY_VERSION,
  raceRelayServerText,
} from "../race-relay-protocol";
import { TABLE_ERRORS, parseTableText } from "../table-protocol";

import type { RaceRelay } from "./game-module";

const PING_MS = 20_000;
const RECONNECT_MS = [500, 1000, 2000, 4000, 8000];

export interface RaceRelayOptions {
  /** The arena server's base URL (http or https). */
  url: string;
  room: string;
  /** The room's match seed. */
  match: string;
  /** A fresh access token for this player. */
  token(): Promise<string>;
  /** Each racer's seat and name, for drawing ghosts. */
  racers: readonly { seat: number; name: string }[];
  /** This player's seat (null: watching). */
  seat: number | null;
}

export interface RaceRelayConnection extends RaceRelay {
  close(): void;
}

export function connectRaceRelay(options: RaceRelayOptions): RaceRelayConnection {
  const url = `${options.url.replace(/^http/, "ws")}/races/${options.room}/${options.match}`;
  const listeners = new Set<(seat: number, data: unknown) => void>();
  let socket: WebSocket | null = null;
  let welcomed = false;
  let closed = false;
  let attempt = 0;
  let retry: ReturnType<typeof setTimeout> | null = null;

  const again = () => {
    if (closed || retry !== null) return;
    const wait = RECONNECT_MS[Math.min(attempt, RECONNECT_MS.length - 1)] ?? 8000;
    attempt++;
    retry = setTimeout(() => {
      retry = null;
      void open();
    }, wait);
  };

  const open = async () => {
    let token: string;
    try {
      token = await options.token();
    } catch {
      again();
      return;
    }
    if (closed) return;
    const ws = new WebSocket(url);
    socket = ws;
    welcomed = false;
    let fatal = false;
    ws.addEventListener("open", () => {
      ws.send(
        JSON.stringify({
          t: "hello",
          v: RACE_RELAY_VERSION,
          token,
          room: options.room,
          match: options.match,
        }),
      );
    });
    ws.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      const message = parseTableText(raceRelayServerText, event.data);
      if (!message) return;
      if (message.t === "welcome") {
        welcomed = true;
        attempt = 0;
      } else if (message.t === "relay") {
        for (const fn of listeners) fn(message.seat, message.d);
      } else if (message.t === "error") {
        fatal = TABLE_ERRORS[message.code].fatal;
      }
    });
    ws.addEventListener("close", () => {
      if (socket === ws) {
        socket = null;
        welcomed = false;
      }
      if (!fatal) again();
    });
  };

  void open();
  const ping = setInterval(() => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(RACE_RELAY_PING);
  }, PING_MS);

  return {
    seat: options.seat,
    racers: options.racers,
    send(data) {
      if (options.seat === null || !welcomed || socket?.readyState !== WebSocket.OPEN) return;
      const text = JSON.stringify({ t: "relay", d: data });
      if (text.length <= RACE_RELAY_MAX) socket.send(text);
    },
    listen(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    close() {
      closed = true;
      listeners.clear();
      if (retry !== null) clearTimeout(retry);
      clearInterval(ping);
      socket?.close(1000);
      socket = null;
    },
  };
}

export interface GhostOptions<T> {
  relay: RaceRelay;
  /** A frame from another racer, checked (null: not a ghost's frame, ignored). */
  parse(data: unknown): T | null;
  /** Between two of a ghost's frames, `t` of the way (0–1). */
  lerp(a: T, b: T, t: number): T;
  /** Ghosts are drawn this far behind, so there's usually a next frame to move towards. */
  delayMs?: number;
  /** A racer not heard from for this long isn't drawn (they left, or their game ended). */
  staleMs?: number;
}

export interface Ghost<T> {
  seat: number;
  name: string;
  value: T;
}

export interface Ghosts<T> {
  /** Every other racer's ghost now (`performance.now()`), for drawing. */
  at(now: number): Ghost<T>[];
  stop(): void;
}

/**
 * The other racers' ghosts from their relayed frames (Phase 14): each one
 * drawn `delayMs` behind, between the two frames around that moment, and
 * held at its last frame until a newer one comes.
 */
export function createGhosts<T>(options: GhostOptions<T>): Ghosts<T> {
  const delay = options.delayMs ?? 250;
  const stale = options.staleMs ?? 3000;
  const names = new Map(options.relay.racers.map((r) => [r.seat, r.name]));
  const frames = new Map<number, { at: number; value: T }[]>();
  const stop = options.relay.listen((seat, data) => {
    const value = options.parse(data);
    if (value === null || seat === options.relay.seat) return;
    const list = frames.get(seat) ?? [];
    list.push({ at: performance.now(), value });
    // Enough to cover the delay at any sensible rate.
    if (list.length > 16) list.shift();
    frames.set(seat, list);
  });
  return {
    at(now) {
      const ghosts: Ghost<T>[] = [];
      const when = now - delay;
      for (const [seat, list] of frames) {
        const last = list.at(-1);
        if (!last || now - last.at > stale) continue;
        let value = list[0]?.value ?? last.value;
        for (let i = list.length - 1; i > 0; i--) {
          const a = list[i - 1];
          const b = list[i];
          if (a && b && a.at <= when) {
            value =
              when >= b.at
                ? b.value
                : options.lerp(a.value, b.value, (when - a.at) / (b.at - a.at));
            break;
          }
        }
        ghosts.push({ seat, name: names.get(seat) ?? "", value });
      }
      return ghosts.sort((a, b) => a.seat - b.seat);
    },
    stop,
  };
}
