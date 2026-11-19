// Archery rules (SPEC §20.10 #96): 1–4 archers shoot ends of three arrows
// at a ten-ring target, in a crosswind that changes every end. Highest
// total wins; tens in the inner ring (X) break ties. Pure and deterministic
// (SPEC §9.1).
//
// An arrow is the point the archer aimed at when they let go (their aim and
// its sway as they held the draw, measured in the browser), in millimetres
// on the target face. The engine adds the end's wind and a small scatter
// from the match's Rng, and scores where the arrow lands.
import { Rng, type GameResult, type RngState, type TurnEngine } from "@kefche/game-sdk";

export interface Config {
  /** Ends of three arrows each archer shoots. */
  ends: number;
}

export const ENDS = [6, 3, 10] as const;

export const configFrom = (raw: unknown): Config => {
  const e = (raw ?? {}) as { ends?: unknown };
  return { ends: e.ends === 3 || e.ends === 10 ? e.ends : 6 };
};

/** The face's rings are this wide (millimetres): ten of them make a 122 cm face. */
export const RING = 61;
/** The inner ten (X), for ties. */
export const X_RING = RING / 2;
export const FACE = RING * 10;
/** How far off the face an arrow may be aimed (millimetres). */
export const REACH = 800;
/** Arrows an archer shoots each end. */
export const ARROWS = 3;
/** Drift per metre a second of wind (millimetres). */
export const DRIFT = 26;
/** The strongest wind (metres a second). */
const MAX_WIND = 6;
/** The scatter's spread (millimetres, about this much either way). */
const SCATTER = 40;

export interface Arrow {
  /** Where it landed (millimetres, +x right, +y down). */
  x: number;
  y: number;
  score: number;
  /** In the inner ten. */
  x10: boolean;
}

export interface State {
  seats: number;
  ends: number;
  rng: RngState;
  /** This end's crosswind, metres a second (+ blows to the right). */
  wind: number;
  /** The end being shot (0-based). */
  end: number;
  turn: number;
  /** Per seat: total, and tens in the inner ring. */
  totals: number[];
  xs: number[];
  /** This end's arrows by the archer shooting now. */
  volley: Arrow[];
  last: { seat: number; arrow: Arrow } | null;
  moves: number;
  over: boolean;
}

export interface Action {
  /** The aim at release, millimetres from the centre (+x right, +y down). */
  x: number;
  y: number;
}

/** What an arrow scores where it lands: 10 in the middle ring down to 1 on the edge. */
export function scoreAt(x: number, y: number): { score: number; x10: boolean } {
  const r = Math.sqrt(x * x + y * y);
  if (r > FACE) return { score: 0, x10: false };
  return { score: Math.max(1, 10 - Math.floor(r / RING)), x10: r <= X_RING };
}

const windFor = (rng: Rng) => rng.int(-MAX_WIND, MAX_WIND);

// Aims a clock running out (or a stand-in) may loose: the middle, or a ring's width round it.
const STAND_IN_AIMS: Action[] = [
  { x: 0, y: 0 },
  { x: RING, y: 0 },
  { x: -RING, y: 0 },
  { x: 0, y: RING },
  { x: 0, y: -RING },
];

function validAim(action: unknown): action is Action {
  if (typeof action !== "object" || action === null) return false;
  const { x, y } = action as Partial<Action>;
  const within = (v: unknown) =>
    typeof v === "number" && Number.isInteger(v) && Math.abs(v) <= REACH;
  return Object.keys(action).length === 2 && within(x) && within(y);
}

// The next archer shoots; after the last one, the next end starts with a new wind.
function nextArcher(state: State, rng: Rng): State {
  const turn = (state.turn + 1) % state.seats;
  if (turn !== 0) return { ...state, turn, volley: [] };
  const end = state.end + 1;
  if (end >= state.ends) return { ...state, volley: [], over: true };
  return { ...state, turn, end, volley: [], wind: windFor(rng), rng: rng.state };
}

export const engine: TurnEngine<State, Action, Config | undefined> = {
  initialState(config, seats, seed) {
    const { ends } = configFrom(config);
    const rng = Rng.fromSeed(`${seed}:archery`);
    const wind = windFor(rng);
    return {
      seats,
      ends,
      rng: rng.state,
      wind,
      end: 0,
      turn: 0,
      totals: Array.from({ length: seats }, () => 0),
      xs: Array.from({ length: seats }, () => 0),
      volley: [],
      last: null,
      moves: 0,
      over: false,
    };
  },

  legalActions: (state, seat) => (state.over || seat !== state.turn ? [] : STAND_IN_AIMS),

  accepts: (state, seat, action): action is Action =>
    !state.over && seat === state.turn && validAim(action),

  applyAction(state, seat, action) {
    if (state.over || seat !== state.turn || !validAim(action)) return state;
    const rng = new Rng(state.rng);
    const spread = () => Math.round(((rng.next() + rng.next() + rng.next()) / 1.5 - 1) * SCATTER);
    const x = action.x + state.wind * DRIFT + spread();
    const y = action.y + spread();
    const arrow: Arrow = { x, y, ...scoreAt(x, y) };
    const totals = state.totals.map((t, i) => (i === seat ? t + arrow.score : t));
    const xs = state.xs.map((n, i) => (i === seat && arrow.x10 ? n + 1 : n));
    const base: State = {
      ...state,
      rng: rng.state,
      totals,
      xs,
      volley: [...state.volley, arrow],
      last: { seat, arrow },
      moves: state.moves + 1,
    };
    return base.volley.length >= ARROWS ? nextArcher(base, rng) : base;
  },

  currentSeats: (state) => (state.over ? [] : [state.turn]),

  // An absent archer's end passes, scoring nothing (SPEC §10.5).
  skipTurn: (state, seat) =>
    state.over || seat !== state.turn
      ? state
      : nextArcher({ ...state, last: null }, new Rng(state.rng)),

  result(state): GameResult | null {
    if (!state.over) return null;
    // Alone, the total is the result.
    return {
      completed: true,
      outcome: standings(state),
      ...(state.seats === 1 ? { score: state.totals[0] ?? 0 } : {}),
    };
  },
};

/** Per seat: the highest total wins, tens in the inner ring break a tie, then it's shared. */
export function standings(state: State): number[] {
  if (state.seats === 1) return [1];
  const key = state.totals.map((t, i) => t * 1000 + (state.xs[i] ?? 0));
  const best = Math.max(...key);
  const leaders = key.filter((k) => k === best).length;
  return key.map((k) => (k === best ? (leaders === 1 ? 1 : 0.5) : 0));
}
