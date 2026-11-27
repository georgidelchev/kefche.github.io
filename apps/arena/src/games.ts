// The games the arena server runs, by id (their manifests' ids). Each is the
// game's own engine and bots, with how its arenas are filled and how its
// events tell that a life ended.
import {
  arenaHost as cellHost,
  bots as cellBots,
  engine as cellEngine,
  lookUnlocked as cellLookUnlocked,
  type Event as CellEvent,
} from "@kefche/game-cell-clash/engine";
import { manifest as cellManifest } from "@kefche/game-cell-clash/manifest";
import type { ArenaBots, ArenaHostOptions, PlayerProgress, RealtimeEngine } from "@kefche/game-sdk";
import {
  arenaHost as turfHost,
  bots as turfBots,
  engine as turfEngine,
  lookUnlocked as turfLookUnlocked,
  type Event as TurfEvent,
} from "@kefche/game-turf-painter/engine";
import { manifest as turfManifest } from "@kefche/game-turf-painter/manifest";
import {
  arenaHost as wormHost,
  bots as wormBots,
  engine as wormEngine,
  lookUnlocked as wormLookUnlocked,
  type Event as WormEvent,
} from "@kefche/game-worm-rush/engine";
import { manifest as wormManifest } from "@kefche/game-worm-rush/manifest";

/** A participant's life ended; `by` is who did it (null: the arena itself, like an edge). */
export interface LifeEnd {
  victim: number;
  by: number | null;
}

export interface ArenaGame {
  /** The rules' version, stored with results. */
  version: number;
  engine: RealtimeEngine<unknown, unknown, unknown, unknown>;
  bots: ArenaBots<unknown, unknown>;
  host: Omit<ArenaHostOptions<undefined>, "seed" | "config">;
  /** Whether a player with this progress may wear `look` (the skins they've unlocked). */
  lookUnlocked(look: number, progress: PlayerProgress): boolean;
  /** The lives a tick's events ended. */
  lifeEnds(events: readonly unknown[]): LifeEnd[];
}

// The engine's types are its own; the server only moves bytes between it and the sockets.
const erase = <World, Input, Snapshot, Event>(
  engine: RealtimeEngine<World, Input, Snapshot, Event>,
  bots: ArenaBots<World, Input>,
) => ({
  engine: engine as unknown as RealtimeEngine<unknown, unknown, unknown, unknown>,
  bots: bots as unknown as ArenaBots<unknown, unknown>,
});

export const GAMES: Readonly<Record<string, ArenaGame>> = {
  "cell-clash": {
    version: cellManifest.version,
    ...erase(cellEngine, cellBots),
    host: cellHost,
    lookUnlocked: cellLookUnlocked,
    // Cell Clash's only events are knockouts (a player's last cell swallowed).
    lifeEnds: (events) =>
      (events as readonly CellEvent[]).map(({ victim, by }) => ({ victim, by })),
  },
  "turf-painter": {
    version: turfManifest.version,
    ...erase(turfEngine, turfBots),
    host: turfHost,
    lookUnlocked: turfLookUnlocked,
    // Turf Painter's only events are knockouts (cut off, or into a trail or the edge).
    lifeEnds: (events) =>
      (events as readonly TurfEvent[]).map(({ victim, by }) => ({ victim, by })),
  },
  "worm-rush": {
    version: wormManifest.version,
    ...erase(wormEngine, wormBots),
    host: wormHost,
    lookUnlocked: wormLookUnlocked,
    // Worm Rush's only events are knockouts.
    lifeEnds: (events) =>
      (events as readonly WormEvent[]).map(({ victim, by }) => ({ victim, by })),
  },
};
