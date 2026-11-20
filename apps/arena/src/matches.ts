// The real-time match games (Phase 14, kind "match") whose rooms' matches the
// arena server runs, by id: each its engine, bots and manifest. The match
// room is the same code for all of them.
import type { GameManifest, MatchBots, MatchEngine } from "@kefche/game-sdk";

export interface MatchGame {
  manifest: GameManifest;
  engine: MatchEngine<unknown, unknown, unknown>;
  bots: MatchBots<unknown, unknown>;
}

export const MATCH_GAMES: Readonly<Record<string, MatchGame>> = {};
