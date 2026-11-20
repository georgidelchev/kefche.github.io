// The arena Worker:
//   GET /games/<game>/arena     {"arena": "<name>"}: where "Play online" goes (the directory)
//   WS  /arenas/<game>/<name>   the arena's WebSocket, held by its Durable Object
//   WS  /tables/<room>/<match>  a room's match of a game with hidden information (Phase 12)
//   WS  /races/<room>/<match>   a room's race: racers' frames passed to the others (Phase 14)
//   WS  /matches/<room>/<match> a room's real-time match, run here (Phase 14)
//   GET /status                {"games": {"<game>": {"arenas", "people"}}}: open arenas (the admin panel)
//   GET /health                 "ok"
// Only the site's pages may use them (SITE_ORIGINS); browsers always send
// Origin, and other clients still need a valid token to play.
import { Arena } from "./arena";
import { Directory } from "./directory";
import { GAMES } from "./games";
import { MatchRoom } from "./match-room";
import { RaceRelay } from "./race-relay";
import { Table } from "./table";

import type { Env } from "./env";

export { Arena, Directory, MatchRoom, RaceRelay, Table };

const ARENA_PATH = /^\/arenas\/([a-z0-9-]{1,40})\/([a-z0-9-]{1,40})$/;
const DIRECTORY_PATH = /^\/games\/([a-z0-9-]{1,40})\/arena$/;
// A room's id and its match's seed, both UUIDs.
const TABLE_PATH = /^\/tables\/([0-9a-f-]{36})\/([0-9a-f-]{36})$/;
const RACE_PATH = /^\/races\/([0-9a-f-]{36})\/([0-9a-f-]{36})$/;
const MATCH_PATH = /^\/matches\/([0-9a-f-]{36})\/([0-9a-f-]{36})$/;

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") return new Response("ok");
    const origin = request.headers.get("Origin");
    const allowed = env.SITE_ORIGINS.split(",").map((o) => o.trim());
    if (origin !== null && !allowed.includes(origin)) {
      return new Response("forbidden", { status: 403 });
    }

    if (url.pathname === "/status") {
      const cors = { "Access-Control-Allow-Origin": origin ?? "*", Vary: "Origin" };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (request.method !== "GET")
        return new Response("not_found", { status: 404, headers: cors });
      const games = Object.fromEntries(
        await Promise.all(
          Object.keys(GAMES).map(
            async (id) => [id, await env.DIRECTORY.getByName(id).summary()] as const,
          ),
        ),
      );
      return Response.json({ games }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }

    const listing = DIRECTORY_PATH.exec(url.pathname);
    if (listing) {
      const cors = { "Access-Control-Allow-Origin": origin ?? "*", Vary: "Origin" };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      const id = listing[1] ?? "";
      const game = GAMES[id];
      if (!game || request.method !== "GET")
        return new Response("not_found", { status: 404, headers: cors });
      const arena = await env.DIRECTORY.getByName(id).assign(game.host.maxPeople);
      return Response.json({ arena }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }

    const table = TABLE_PATH.exec(url.pathname);
    if (table) {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("upgrade_required", { status: 426 });
      }
      return env.TABLE.getByName(`${table[1] ?? ""}/${table[2] ?? ""}`).fetch(request);
    }

    const race = RACE_PATH.exec(url.pathname);
    if (race) {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("upgrade_required", { status: 426 });
      }
      return env.RACE_RELAY.getByName(`${race[1] ?? ""}/${race[2] ?? ""}`).fetch(request);
    }

    const match = MATCH_PATH.exec(url.pathname);
    if (match) {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("upgrade_required", { status: 426 });
      }
      return env.MATCH_ROOM.getByName(`${match[1] ?? ""}/${match[2] ?? ""}`).fetch(request);
    }

    const arena = ARENA_PATH.exec(url.pathname);
    if (!arena) return new Response("not_found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("upgrade_required", { status: 426 });
    }
    return env.ARENA.getByName(`${arena[1] ?? ""}/${arena[2] ?? ""}`).fetch(request);
  },
} satisfies ExportedHandler<Env>;
