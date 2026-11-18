// Draw & Guess has no bots (the manifest says so): a bot can't draw, and
// guessing a drawing needs eyes. A table playing for a player who has gone
// (a stand-in) finds no bot here and takes a random legal move instead: a
// word chosen at random, or the turn ended.
import type { GameBots } from "@kefche/game-sdk";

import type { Action, State } from "../engine";

export const bots: GameBots<State, Action> = {};
