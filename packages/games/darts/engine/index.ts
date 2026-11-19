// Darts rules (SPEC §20.10 #95): 501 or 301 with a double to finish, and
// Around the Clock, for 1–4 players, three darts a visit. Pure and
// deterministic (SPEC §9.1).
//
// A throw is the point the player aimed at when they let go (their aim and
// its sway, measured in the browser), in tenths of a millimetre from the
// bull. The engine adds a small scatter from the match's Rng, as a hand
// never throws exactly where it means to, and scores where the dart lands.
// Angles come from det-math, so every browser and the server score a
// landing the same way.
import {
  Rng,
  detAtan2,
  detCos,
  detSin,
  type GameResult,
  type RngState,
  type TurnEngine,
} from "@kefche/game-sdk";

export type Variant = "501" | "301" | "clock";

export interface Config {
  variant: Variant;
}

export const configFrom = (raw: unknown): Config => {
  const v = (raw ?? {}) as { variant?: unknown };
  return { variant: v.variant === "301" || v.variant === "clock" ? v.variant : "501" };
};

/** Board radii in millimetres (a regulation board's). */
export const RADII = {
  bull: 6.35,
  outerBull: 15.9,
  tripleIn: 99,
  tripleOut: 107,
  doubleIn: 162,
  doubleOut: 170,
} as const;

/** The numbers clockwise from the top. */
export const NUMBERS = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const;

/** How far from the bull a throw may be aimed, in tenths of a millimetre (the board's surround). */
export const REACH = 2200;
/** The scatter's spread, in tenths of a millimetre (about 3 mm either way). */
const SCATTER = 60;
/** Visits each player may take before the match ends on points (no endless matches). */
export const MAX_VISITS = 30;

export type Ring = "miss" | "single" | "double" | "triple" | "outer" | "bull";

export interface Hit {
  ring: Ring;
  /** The segment's number (25 for the bull rings, 0 for a miss). */
  number: number;
  score: number;
}

export interface Throw extends Hit {
  /** Where it landed, in tenths of a millimetre. */
  x: number;
  y: number;
}

export interface State {
  variant: Variant;
  seats: number;
  rng: RngState;
  /** Per seat: points left (501, 301), or the target's index (Around the Clock: 0–19 for 1–20, 20 the bull, 21 done). */
  left: number[];
  /** Per seat: visits started. */
  visits: number[];
  /** Per seat: darts thrown. */
  darts: number[];
  turn: number;
  /** This visit's throws, in order (up to three). */
  visit: Throw[];
  /** The seat's points at the start of this visit (a bust goes back to it). */
  visitStart: number;
  /** The last throw, for the board and the announcement. */
  last: { seat: number; dart: Throw; bust: boolean; checkout: boolean } | null;
  moves: number;
  /** Who finished first; null while playing, or after the visits ran out. */
  winner: number | null;
  over: boolean;
}

export interface Action {
  /** The aim at release, in tenths of a millimetre from the bull (+x right, +y down). */
  x: number;
  y: number;
}

const SECTOR = Math.PI / 10;

/** What a dart scores where it lands (tenths of a millimetre). */
export function scoreAt(x: number, y: number): Hit {
  const mx = x / 10;
  const my = y / 10;
  const r = Math.sqrt(mx * mx + my * my);
  if (r <= RADII.bull) return { ring: "bull", number: 25, score: 50 };
  if (r <= RADII.outerBull) return { ring: "outer", number: 25, score: 25 };
  if (r > RADII.doubleOut) return { ring: "miss", number: 0, score: 0 };
  // Clockwise from the top, with y down.
  const angle = detAtan2(mx, -my);
  const index = (Math.floor((angle + SECTOR / 2) / SECTOR) + 20) % 20;
  const number = NUMBERS[index] ?? 20;
  if (r >= RADII.tripleIn && r <= RADII.tripleOut)
    return { ring: "triple", number, score: 3 * number };
  if (r >= RADII.doubleIn) return { ring: "double", number, score: 2 * number };
  return { ring: "single", number, score: number };
}

/** The point at the middle of a segment's ring (tenths of a millimetre), for aiming. */
export function aimAt(number: number, ring: Ring): Action {
  if (ring === "bull" || ring === "outer" || number === 25) {
    return ring === "outer" ? { x: 0, y: -110 } : { x: 0, y: 0 };
  }
  const index = NUMBERS.indexOf(number as (typeof NUMBERS)[number]);
  const radius =
    ring === "triple"
      ? (RADII.tripleIn + RADII.tripleOut) / 2
      : ring === "double"
        ? (RADII.doubleIn + RADII.doubleOut) / 2
        : (RADII.tripleOut + RADII.doubleIn) / 2;
  const angle = Math.max(0, index) * SECTOR;
  return {
    x: Math.round(detSin(angle) * radius * 10),
    y: Math.round(-detCos(angle) * radius * 10),
  };
}

const START: Record<Variant, number> = { "501": 501, "301": 301, clock: 0 };
/** Around the Clock: the bull is the last target, and 21 means done. */
export const CLOCK_BULL = 20;
export const CLOCK_DONE = 21;

/** What a seat aims at next in Around the Clock: 1–20, then 25 (the bull). */
export const clockTarget = (index: number): number => (index >= CLOCK_BULL ? 25 : index + 1);

const finishing = (variant: Variant, left: number) =>
  variant === "clock" ? left === CLOCK_DONE : left === 0;

// The aims a clock running out (or a stand-in) may throw: each single area and the bull.
const STAND_IN_AIMS: Action[] = [...NUMBERS.map((n) => aimAt(n, "single")), aimAt(25, "bull")];

function validAim(action: unknown): action is Action {
  if (typeof action !== "object" || action === null) return false;
  const keys = Object.keys(action);
  const { x, y } = action as Partial<Action>;
  const within = (v: unknown) =>
    typeof v === "number" && Number.isInteger(v) && Math.abs(v) <= REACH;
  return keys.length === 2 && within(x) && within(y);
}

// The visit passes to the next seat.
function nextVisit(state: State, left: number[]): State {
  const turn = (state.turn + 1) % state.seats;
  // Seats take visits in order, so when the next seat has had its last,
  // everyone has.
  if ((state.visits[turn] ?? 0) >= MAX_VISITS) return { ...state, left, visit: [], over: true };
  const visits = state.visits.map((v, i) => (i === turn ? v + 1 : v));
  return {
    ...state,
    left,
    turn,
    visits,
    visit: [],
    visitStart: left[turn] ?? 0,
  };
}

export const engine: TurnEngine<State, Action, Config | undefined> = {
  initialState(config, seats, seed) {
    const { variant } = configFrom(config);
    const start = START[variant];
    return {
      variant,
      seats,
      rng: Rng.fromSeed(`${seed}:darts`).state,
      left: Array.from({ length: seats }, () => start),
      visits: Array.from({ length: seats }, (_, i) => (i === 0 ? 1 : 0)),
      darts: Array.from({ length: seats }, () => 0),
      turn: 0,
      visit: [],
      visitStart: start,
      last: null,
      moves: 0,
      winner: null,
      over: false,
    };
  },

  legalActions: (state, seat) => (state.over || seat !== state.turn ? [] : STAND_IN_AIMS),

  accepts: (state, seat, action): action is Action =>
    !state.over && seat === state.turn && validAim(action),

  applyAction(state, seat, action) {
    if (state.over || seat !== state.turn || !validAim(action)) return state;
    // The scatter: three draws a side, about 3 mm either way at most often.
    const rng = new Rng(state.rng);
    const spread = () => Math.round((rng.next() + rng.next() + rng.next() - 1.5) * SCATTER);
    const x = Math.max(-REACH, Math.min(REACH, action.x + spread()));
    const y = Math.max(-REACH, Math.min(REACH, action.y + spread()));
    const dart: Throw = { x, y, ...scoreAt(x, y) };
    const before = state.left[seat] ?? 0;
    let after = before;
    let bust = false;
    if (state.variant === "clock") {
      const target = clockTarget(before);
      if (dart.number === target) after = before + 1;
    } else {
      after = before - dart.score;
      // A double (or the bull) must take the score to exactly 0.
      const closing = dart.ring === "double" || dart.ring === "bull";
      if (after < 0 || after === 1 || (after === 0 && !closing)) bust = true;
    }
    const checkout = !bust && finishing(state.variant, after);
    const darts = state.darts.map((d, i) => (i === seat ? d + 1 : d));
    const visit = [...state.visit, dart];
    const left = state.left.map((l, i) => (i === seat ? (bust ? state.visitStart : after) : l));
    const base: State = {
      ...state,
      rng: rng.state,
      darts,
      visit,
      left,
      moves: state.moves + 1,
      last: { seat, dart, bust, checkout },
    };
    if (checkout) return { ...base, winner: seat, over: true };
    if (bust || visit.length >= 3) return nextVisit(base, left);
    return base;
  },

  currentSeats: (state) => (state.over ? [] : [state.turn]),

  // An absent player's visit passes (SPEC §10.5).
  skipTurn: (state, seat) =>
    state.over || seat !== state.turn ? state : nextVisit({ ...state, last: null }, state.left),

  result(state): GameResult | null {
    if (!state.over) return null;
    const outcome = standings(state);
    return {
      completed: state.winner !== null,
      outcome,
      // The darts the winner (or a lone player) needed.
      ...(state.winner !== null ? { score: state.darts[state.winner] ?? 0 } : {}),
    };
  },
};

/** Per seat: 1 for the winner, else shared by who got furthest when the visits ran out. */
export function standings(state: State): number[] {
  if (state.winner !== null) {
    return Array.from({ length: state.seats }, (_, i) => (i === state.winner ? 1 : 0));
  }
  if (state.seats === 1) return [0];
  // Furthest along: fewest points left, or the furthest target.
  const progress = state.left.map((l) => (state.variant === "clock" ? l : -l));
  const best = Math.max(...progress);
  const leaders = progress.filter((p) => p === best).length;
  return progress.map((p) => (p === best ? (leaders === 1 ? 1 : 0.5) : 0));
}
