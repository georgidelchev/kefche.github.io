// The real-time match games (Phase 14, kind "match") whose rooms' matches the
// arena server runs, by id: each its engine, bots and manifest. The match
// room is the same code for all of them.
import { bots as airBots, engine as airEngine } from "@kefche/game-air-hockey/engine";
import { manifest as airManifest } from "@kefche/game-air-hockey/manifest";
import { bots as rockBots, engine as rockEngine } from "@kefche/game-asteroid-blaster/engine";
import { manifest as rockManifest } from "@kefche/game-asteroid-blaster/manifest";
import { bots as volleyBots, engine as volleyEngine } from "@kefche/game-beach-volley/engine";
import { manifest as volleyManifest } from "@kefche/game-beach-volley/manifest";
import { bots as blastBots, engine as blastEngine } from "@kefche/game-blast-arena/engine";
import { manifest as blastManifest } from "@kefche/game-blast-arena/manifest";
import { bots as brickBots, engine as brickEngine } from "@kefche/game-brick-breaker/engine";
import { manifest as brickManifest } from "@kefche/game-brick-breaker/manifest";
import { bots as bumperBots, engine as bumperEngine } from "@kefche/game-bumper-cars/engine";
import { manifest as bumperManifest } from "@kefche/game-bumper-cars/manifest";
import { bots as dogBots, engine as dogEngine } from "@kefche/game-dogfight/engine";
import { manifest as dogManifest } from "@kefche/game-dogfight/manifest";
import { bots as lavaBots, engine as lavaEngine } from "@kefche/game-floor-is-lava/engine";
import { manifest as lavaManifest } from "@kefche/game-floor-is-lava/manifest";
import { bots as kartBots, engine as kartEngine } from "@kefche/game-kart-race/engine";
import { manifest as kartManifest } from "@kefche/game-kart-race/manifest";
import { bots as soccerBots, engine as soccerEngine } from "@kefche/game-mini-soccer/engine";
import { manifest as soccerManifest } from "@kefche/game-mini-soccer/manifest";
import { bots as paddleBots, engine as paddleEngine } from "@kefche/game-paddle-duel/engine";
import { manifest as paddleManifest } from "@kefche/game-paddle-duel/manifest";
import { bots as riverBots, engine as riverEngine } from "@kefche/game-river-cross/engine";
import { manifest as riverManifest } from "@kefche/game-river-cross/manifest";
import type { GameManifest, MatchBots, MatchEngine } from "@kefche/game-sdk";
import { bots as spaceBots, engine as spaceEngine } from "@kefche/game-space-defenders/engine";
import { manifest as spaceManifest } from "@kefche/game-space-defenders/manifest";
import { bots as tankBots, engine as tankEngine } from "@kefche/game-tank-battle/engine";
import { manifest as tankManifest } from "@kefche/game-tank-battle/manifest";
import { bots as tennisBots, engine as tennisEngine } from "@kefche/game-tennis/engine";
import { manifest as tennisManifest } from "@kefche/game-tennis/manifest";
import { bots as towerBots, engine as towerEngine } from "@kefche/game-tower-defense/engine";
import { manifest as towerManifest } from "@kefche/game-tower-defense/manifest";

export interface MatchGame {
  manifest: GameManifest;
  engine: MatchEngine<unknown, unknown, unknown>;
  bots: MatchBots<unknown, unknown>;
}

// The engine's types are its own; the match room only passes worlds and inputs along.
const matchGame = <World, Input, Config, Snapshot>(
  manifest: GameManifest,
  engine: MatchEngine<World, Input, Config, Snapshot>,
  bots: MatchBots<World, Input>,
): MatchGame => ({
  manifest,
  engine: engine,
  bots: bots,
});

export const MATCH_GAMES: Readonly<Record<string, MatchGame>> = {
  "air-hockey": matchGame(airManifest, airEngine, airBots),
  "asteroid-blaster": matchGame(rockManifest, rockEngine, rockBots),
  "beach-volley": matchGame(volleyManifest, volleyEngine, volleyBots),
  "blast-arena": matchGame(blastManifest, blastEngine, blastBots),
  "brick-breaker": matchGame(brickManifest, brickEngine, brickBots),
  "bumper-cars": matchGame(bumperManifest, bumperEngine, bumperBots),
  dogfight: matchGame(dogManifest, dogEngine, dogBots),
  "floor-is-lava": matchGame(lavaManifest, lavaEngine, lavaBots),
  "kart-race": matchGame(kartManifest, kartEngine, kartBots),
  "mini-soccer": matchGame(soccerManifest, soccerEngine, soccerBots),
  "paddle-duel": matchGame(paddleManifest, paddleEngine, paddleBots),
  "river-cross": matchGame(riverManifest, riverEngine, riverBots),
  "space-defenders": matchGame(spaceManifest, spaceEngine, spaceBots),
  "tank-battle": matchGame(tankManifest, tankEngine, tankBots),
  tennis: matchGame(tennisManifest, tennisEngine, tennisBots),
  "tower-defense": matchGame(towerManifest, towerEngine, towerBots),
};
