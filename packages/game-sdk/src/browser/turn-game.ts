// The common `mount()` of a turn-based game: one turn session per match, a
// store of its latest view for the renderer (React's useSyncExternalStore
// fits it), and restart, pause and teardown wired to the player. The game
// only says how to render.

import { createOnlineTurnSession } from "./online-session";
import { createTableSession } from "./table-session";
import {
  createTurnSession,
  type TurnSession,
  type TurnSessionOptions,
  type TurnView,
} from "./turn-session";

import type { GameContext, GameInstance } from "./game-module";

/** The latest view of the match, for `useSyncExternalStore(store.subscribe, store.get)`. */
export interface TurnViewStore<State, Action> {
  subscribe: (listener: () => void) => () => void;
  get: () => TurnView<State, Action> | null;
}

export interface TurnGameOptions<State, Action, Config> extends Omit<
  TurnSessionOptions<State, Action, Config>,
  "context" | "onChange"
> {
  /** Draws a new match; called again with a new seed on every restart. */
  render: (match: {
    seed: string;
    session: TurnSession<Action>;
    store: TurnViewStore<State, Action>;
  }) => void;
  /** Frees what `render` set up (a React root, sounds) when the game closes. */
  dispose: () => void;
  /**
   * Something to wait for before the first match: a word game's lists, which
   * its engine reads (Phase 13). Until it settles there's no session and
   * nothing is rendered; `waiting` says why. A function can be asked again
   * when the player retries after it fails.
   */
  ready?: Promise<unknown> | (() => Promise<unknown>);
  /**
   * Shows that `ready` is still loading (only once it has taken a moment, so
   * a cached load doesn't flash), or that it failed, with a retry. Word
   * games render the kit's `WordsWaiting`.
   */
  waiting?: (status: "loading" | "failed", retry: () => void) => void;
}

/** How long `ready` may take before `waiting` shows it loading. */
const WAITING_DELAY_MS = 250;

export function runTurnGame<State, Action, Config>(
  context: GameContext,
  options: TurnGameOptions<State, Action, Config>,
): GameInstance {
  const { render, dispose, ready, waiting, ...sessionOptions } = options;
  let destroyed = false;
  let prepared = ready === undefined;
  let view: TurnView<State, Action> | null = null;
  const listeners = new Set<() => void>();
  const store: TurnViewStore<State, Action> = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get: () => view,
  };

  let session: TurnSession<Action> | null = null;
  const start = (seed: string) => {
    session?.destroy();
    view = null;
    // Online, a table on the arena server holds a match with hidden
    // information; otherwise the room's host runs it and everyone mirrors it.
    const create = context.online?.table
      ? createTableSession
      : context.online
        ? createOnlineTurnSession
        : createTurnSession;
    session = create({
      ...sessionOptions,
      context: { ...context, seed },
      onChange(next) {
        view = next;
        for (const listener of listeners) listener();
      },
    });
    render({ seed, session, store });
  };
  const prepare = () => {
    const pending = typeof ready === "function" ? ready() : ready;
    if (!pending) {
      prepared = true;
      start(context.seed);
      return;
    }
    let settled = false;
    const slow = setTimeout(() => {
      if (!settled && !destroyed) waiting?.("loading", prepare);
    }, WAITING_DELAY_MS);
    pending.then(
      () => {
        settled = true;
        clearTimeout(slow);
        prepared = true;
        if (!destroyed) start(context.seed);
      },
      () => {
        settled = true;
        clearTimeout(slow);
        if (!destroyed) waiting?.("failed", prepare);
      },
    );
  };
  prepare();

  return {
    pause() {
      session?.pause();
    },
    resume() {
      session?.resume();
    },
    reveal() {
      session?.reveal();
    },
    restart(seed) {
      // Not before what the match needs is there.
      if (prepared) start(seed);
    },
    destroy() {
      destroyed = true;
      session?.destroy();
      session = null;
      listeners.clear();
      dispose();
    },
  };
}
