// Word Builder bots (SPEC §9.5). They see only the view (their own rack),
// find every play their rack can make (`findMoves`, within their time), and
// never play a blocked word.
// - Easy plays the best-scoring word one time in six, otherwise any it found.
// - Medium plays the best half the time, otherwise one of the best third.
// - Hard always plays the best, counting what its play leaves on the rack
//   while there are tiles to draw: a blank is worth keeping, and so is a
//   mix of vowels and consonants without repeats.
// Easy and medium play words people know (the common list, where a language
// has one) when they can, so a bot's word reads like a person's. With no play, a bot
// swaps its tiles (keeping blanks) while the bag allows, or passes.
import {
  hasLexicon,
  lexiconOf,
  type Bot,
  type BotContext,
  type GameBots,
  type Rng,
} from "@kefche/game-sdk";

import { BLANK, canExchange, tileOf, type Action, type Pack, type State } from "../engine";
import { findMoves, type Move } from "../engine/moves";

type Level = "easy" | "medium" | "hard";

const VOWELS: Readonly<Record<Pack, string>> = {
  en: "aeiou",
  bg: "аеиоуъюя",
  de: "aeiouäöü",
  es: "aeiou",
  fr: "aeiouy",
  pt: "aeiou",
  ru: "аеиоуыэюя",
  // Arabic's long vowels, which also stand for consonants.
  ar: "اوي",
};

/** What a rack left after a play is worth to its next turn. */
function leaveValue(pack: Pack, kept: readonly string[]): number {
  let value = 0;
  const seen = new Set<string>();
  let vowels = 0;
  for (const t of kept) {
    if (t === BLANK) {
      value += 8;
      continue;
    }
    if (seen.has(t)) value -= 3;
    seen.add(t);
    if (VOWELS[pack].includes(t)) vowels++;
  }
  const letters = kept.filter((t) => t !== BLANK).length;
  return value - 2 * Math.abs(vowels - Math.round(letters * 0.4));
}

/** The rack after a play. */
function keptAfter(rack: readonly string[], move: Move): string[] {
  const left = [...rack];
  for (const p of move.tiles) {
    const at = left.indexOf(tileOf(p));
    if (at >= 0) left.splice(at, 1);
  }
  return left;
}

/** No play: swap everything but blanks while the bag allows, or pass. */
function noPlay(s: State, rack: readonly string[]): Action {
  const swap = rack.filter((t) => t !== BLANK);
  return canExchange(s) && swap.length > 0 ? { exchange: swap } : { pass: true };
}

function pickMove(s: State, rack: readonly string[], moves: Move[], level: Level, rng: Rng): Move {
  const byScore = [...moves].sort((a, b) => b.score - a.score);
  const best = moves.reduce((a, b) => (b.score > a.score ? b : a));
  if (level === "hard") {
    if (s.bag.length === 0) return best;
    const worth = (m: Move) => m.score + leaveValue(s.config.pack, keptAfter(rack, m));
    return moves.reduce((a, b) => (worth(b) > worth(a) ? b : a), best);
  }
  if (level === "medium") {
    return rng.next() < 0.5
      ? best
      : rng.pick(byScore.slice(0, Math.max(1, Math.ceil(byScore.length / 3))));
  }
  return rng.next() < 1 / 6 ? best : rng.pick(byScore);
}

const bot = (level: Level): Bot<State, Action> => ({
  choose(s: State, seat: number, { rng, now, deadline }: BotContext): Action {
    const pack = s.config.pack;
    const rack = s.racks[seat] ?? [];
    const blocked = lexiconOf(pack, "blocked");
    let moves = findMoves(pack, s.board, s.blanks, rack, {
      lexicon: lexiconOf(pack, "all"),
      now,
      deadline,
    }).filter((m) => !m.words.some((w) => blocked.has(w)));
    if (level !== "hard" && hasLexicon(pack, "common")) {
      const common = lexiconOf(pack, "common");
      const known = moves.filter((m) => common.has(m.words[0] ?? ""));
      if (known.length > 0) moves = known;
    }
    if (moves.length === 0) return noPlay(s, rack);
    return { place: pickMove(s, rack, moves, level, rng).tiles };
  },
});

export const bots: GameBots<State, Action> = {
  easy: bot("easy"),
  medium: bot("medium"),
  hard: bot("hard"),
};
