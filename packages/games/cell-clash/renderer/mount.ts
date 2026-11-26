// Cell Clash entry for the player: the arena fills the container, with the
// HUD (React) over it. The player first picks a skin (remembered on this
// device) and the online arena, when this build has one, or the solo arena;
// a new game comes back to that choice.
// Online, a full arena sends the player to another; a refusal or a server
// that can't be reached (down, or past its daily limit) offers the solo
// arena instead. In the solo arena each life is a game of its own, on a
// fresh arena, recorded tick by tick for the server to replay (step 9c).
import { createElement } from "react";
import { createRoot } from "react-dom/client";

import {
  ARENA_REPLAY_SECONDS,
  inputHex,
  NO_PROGRESS,
  packActions,
  type ArenaErrorCode,
  type PlayerProgress,
} from "@kefche/game-sdk";
import {
  arenaSocketUrl,
  connectArena,
  createLocalArena,
  findArena,
  type GameContext,
  type GameInstance,
  type LocalArena,
} from "@kefche/game-sdk/browser";

import {
  arenaHost,
  bots,
  engine,
  LOOKS,
  lookUnlocked,
  type Event,
  type Input,
  type Snapshot,
  type World,
} from "../engine";
import { createCellClient, type CellClient, type CellClientOptions } from "./client";
import { Hud } from "./Hud";
import { Joining, ModeScreen, ProblemScreen, type Problem } from "./Screens";
import { createSounds, playMoments } from "./sounds";
import { CSS } from "./styles";

const GAME_ID = "cell-clash";
/** Where the chosen skin is kept (GameStorage). */
const SKIN_KEY = "skin";
/** The split button: one cell becoming two. */
const SPLIT = "M9 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm15 0a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z";
/** Reconnecting this long means the online arena is out of reach. */
const STALL_MS = 15_000;
/** Other arenas tried when the one handed out filled up first. */
const FULL_RETRIES = 2;

const PROBLEMS: Partial<Record<ArenaErrorCode, Problem>> = {
  suspended: "suspended",
  version: "outdated",
  unknown_game: "outdated",
  game_disabled: "unavailable",
  nickname_required: "nickname",
  replaced: "replaced",
};

function splitIcon(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "30");
  svg.setAttribute("height", "30");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", SPLIT);
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  return svg;
}

export function mount(container: HTMLElement, context: GameContext): GameInstance {
  const { t } = context;
  const root = document.createElement("div");
  Object.assign(root.style, {
    position: "relative",
    width: "100%",
    height: "100%",
    overflow: "hidden",
    borderRadius: "0.75rem",
    background: "#0b1020",
  });
  const style = document.createElement("style");
  style.textContent = CSS;
  const stage = document.createElement("div");
  Object.assign(stage.style, { position: "absolute", inset: "0" });
  const overlay = document.createElement("div");
  root.append(style, stage, overlay);
  container.append(root);
  const react = createRoot(overlay);
  const sounds = createSounds(context);
  sounds.preload();
  let unsound: (() => void) | null = null;

  let client: CellClient | null = null;
  let local: LocalArena<World, Input, Snapshot, Event, undefined> | null = null;
  let unsubscribe: (() => void) | null = null;
  let stall: ReturnType<typeof setTimeout> | null = null;
  let seed = context.seed;
  let paused = false;
  let progress: PlayerProgress = NO_PROGRESS;
  const stored = Number(context.storage.get(SKIN_KEY));
  let chosen = Number.isInteger(stored) && stored >= 0 && stored < LOOKS ? stored : 0;
  /** The skin to play in: the chosen one if it's (still) unlocked, else the first. */
  const look = () => (lookUnlocked(chosen, progress) ? chosen : 0);
  // Each start's number: work for an earlier one (a scene still loading) is dropped.
  let generation = 0;
  /** The solo life being recorded: its arena, skin and input at each tick. */
  let life: {
    arena: LocalArena<World, Input, Snapshot, Event, undefined>;
    look: number;
    actions: (string | null)[];
  } | null = null;

  /** The life's record ends: knocked out, or still in play (left, or the replay's limit). */
  const endLife = (end: "out" | "playing") => {
    const ended = life;
    life = null;
    const result = ended && engine.result(ended.arena.host.world, ended.arena.self);
    if (!ended || !result || ended.actions.length === 0 || !context.lives) return;
    const shown = client;
    void context.lives
      .finish({ end, result, look: ended.look, log: packActions(ended.actions) })
      .then((xp) => {
        if (xp !== null && client === shown) shown?.setEarned(xp);
      });
  };

  const stop = () => {
    endLife("playing");
    generation++;
    unsound?.();
    unsound = null;
    unsubscribe?.();
    unsubscribe = null;
    if (stall) clearTimeout(stall);
    stall = null;
    client?.destroy();
    client = null;
    local = null;
  };

  const base = (): Omit<CellClientOptions, "connect" | "showLatency"> => ({
    stage,
    actionLabel: t("split"),
    actionIcon: splitIcon(),
    reducedMotion: context.settings.reducedMotion,
    onSplit: () => {
      sounds.play("split");
    },
  });

  const show = (made: CellClient) => {
    client = made;
    let before = made.state();
    unsound = made.subscribe(() => {
      const after = made.state();
      playMoments(sounds, context, before, after);
      before = after;
    });
    made.pause(paused);
    react.render(createElement(Hud, { client: made, t, locale: context.locale }));
  };

  const playSolo = async () => {
    stop();
    const mine = generation;
    const lifeSeed = context.lives?.start() ?? seed;
    const wearing = look();
    const maxTicks = ARENA_REPLAY_SECONDS * engine.ticksPerSecond;
    const made = await createCellClient({
      ...base(),
      showLatency: false,
      // Play again is the next life, on a fresh arena.
      onPlayAgain: () => void playSolo(),
      connect: (handlers) => {
        const actions: (string | null)[] = [];
        const arena = createLocalArena({
          engine,
          bots,
          host: { ...arenaHost, seed: lifeSeed, config: undefined },
          player: { name: t("you"), look: wearing },
          handlers,
          onStep: (input) => {
            if (life?.arena !== arena) return;
            if (actions.length === maxTicks) endLife("playing");
            else actions.push(input ? inputHex(input) : null);
          },
          onEvents: (events) => {
            if (life?.arena === arena && events.some((e) => e.victim === arena.self)) {
              endLife("out");
            }
          },
        });
        life = { arena, look: wearing, actions };
        local = arena;
        local.pause(paused);
        return local;
      },
    });
    if (mine !== generation) {
      if (life?.arena === made.connection) life = null;
      made.destroy();
    } else show(made);
  };

  const problem = (which: Problem) => {
    stop();
    react.render(
      createElement(ProblemScreen, {
        t,
        problem: which,
        onRetry: () => void playOnline(0),
        onSolo: () => void playSolo(),
      }),
    );
  };

  const choose = () => {
    stop();
    const mine = generation;
    const render = () => {
      if (mine !== generation) return; // playing, or gone, since
      react.render(
        createElement(ModeScreen, {
          t,
          online: context.arena !== undefined,
          skins: {
            locale: context.locale,
            look: look(),
            progress,
            onLook: (picked) => {
              chosen = picked;
              context.storage.set(SKIN_KEY, String(picked));
              render();
            },
          },
          onPick: (picked) => void (picked === "solo" ? playSolo() : playOnline(0)),
        }),
      );
    };
    render();
    // Free skins until the player's progress is in; then theirs too.
    void context.progress?.().then((loaded) => {
      progress = loaded;
      render();
    });
  };

  const playOnline = async (fullTries: number) => {
    const arena = context.arena;
    if (!arena) return;
    stop();
    const mine = generation;
    react.render(createElement(Joining, { t }));
    let name: string;
    try {
      await arena.token(); // a guest names themselves first
      name = await findArena(arena.url, GAME_ID);
    } catch (e) {
      if (mine !== generation) return;
      if (e instanceof Error && e.message === "cancelled") choose();
      else problem("unavailable");
      return;
    }
    if (mine !== generation) return;
    const made = await createCellClient({
      ...base(),
      showLatency: true,
      connect: (handlers) =>
        connectArena({
          url: arenaSocketUrl(arena.url, GAME_ID, name),
          token: () => arena.token(),
          look: look(),
          engine,
          handlers,
        }),
    });
    if (mine !== generation) {
      made.destroy();
      return;
    }
    show(made);
    unsubscribe = made.subscribe(() => {
      const { status, error } = made.state();
      if (status === "closed" && error) {
        // Not from inside the connection's own callback.
        queueMicrotask(() => {
          if (mine !== generation) return;
          if (error === "arena_full" && fullTries < FULL_RETRIES) void playOnline(fullTries + 1);
          else problem(PROBLEMS[error] ?? "unavailable");
        });
      } else if (status === "reconnecting") {
        stall ??= setTimeout(() => {
          if (mine === generation) problem("unavailable");
        }, STALL_MS);
      } else if (stall) {
        clearTimeout(stall);
        stall = null;
      }
    });
  };

  choose();
  context.report({ type: "start" });

  const setPaused = (next: boolean) => {
    paused = next;
    local?.pause(next);
    client?.pause(next);
  };

  return {
    pause() {
      setPaused(true);
    },
    resume() {
      setPaused(false);
    },
    restart(next) {
      seed = next;
      choose();
    },
    destroy() {
      stop();
      sounds.dispose();
      react.unmount();
      root.remove();
    },
  };
}
