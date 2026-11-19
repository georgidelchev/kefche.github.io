// Falling Blocks: a Canvas well with the held piece on one side and the next
// five on the other. Keys, or the buttons under the well (touch and mouse),
// move, turn, drop and hold. Holding a direction or soft drop is a state the
// engine repeats, so a held button or key needs no timers here. Alone, the
// game starts at once and pauses with the player; in a race everyone sets
// off together, and with the room's garbage option, rows cleared two or more
// at a time go to another racer through the race relay (ADR-0055) and rise
// under their stack. Every action is recorded (context.log) for the replay.
import { useEffect, useRef, useState } from "react";

import {
  createCanvasStage,
  createLoop,
  HAPTICS,
  vibrate,
  type GameContext,
  type GameStorage,
} from "@kefche/game-sdk/browser";

import {
  COLS,
  GARBAGE,
  HIDDEN,
  ROWS,
  TICK_MS,
  cells,
  engine,
  landing,
  upcoming,
  type Action,
  type Config,
  type PieceKind,
  type State,
} from "../engine";

import type { Sounds } from "./sounds";

export interface GameHandle {
  paused: boolean;
}

interface Props {
  context: GameContext;
  seed: string;
  handle: GameHandle;
  sounds: Sounds;
}

const BEST_KEY = "best";
/** The canvas, in cells: the hold box, the well, and the next five. */
const SIDE = 4.6;
const WIDTH = SIDE + COLS + SIDE;
const VISIBLE = ROWS - HIDDEN;
const NEXT = 5;
/** A racer's stack height goes to the others this often (ticks). */
const STATUS_EVERY = 30;

type Control = "left" | "right" | "soft" | "cw" | "ccw" | "drop" | "hold";

interface Attack {
  to: number;
  n: number;
  h: number;
}

function parseFrame(data: unknown): { attack?: Attack; over?: boolean } | null {
  if (typeof data !== "object" || data === null) return null;
  const { k, to, n, h, o } = data as Record<string, unknown>;
  if (k === "a" && typeof to === "number" && typeof n === "number" && typeof h === "number") {
    return { attack: { to, n, h } };
  }
  if (k === "s" && typeof o === "boolean") return { over: o };
  return null;
}

const bestScore = (storage: GameStorage) => Math.max(0, Number(storage.get(BEST_KEY)) || 0);

export function Game({ context, seed, handle, sounds }: Props) {
  const { t, storage } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wellRef = useRef<HTMLDivElement>(null);
  // The game's input, for the buttons (set by the game's effect).
  const pressRef = useRef<((control: Control, down: boolean) => void) | null>(null);
  const [figures, setFigures] = useState({ score: 0, lines: 0, level: 1 });
  const [said, setSaid] = useState("");
  const [best] = useState(() => bestScore(storage));

  useEffect(() => {
    const canvas = canvasRef.current;
    const well = wellRef.current;
    if (!canvas || !well) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const raced = context.race?.config as Partial<Config> | undefined;
    const config: Config = { garbage: raced?.garbage === true };
    let state: State = engine.initialState(config, seed);
    context.log?.begin(config);
    const relay = config.garbage ? context.race?.relay : undefined;
    // Who's still playing (for whom garbage goes to), and the next in turn.
    const out = new Set<number>();
    let turn = 0;
    let lastSent = 0;
    let finished = false;

    const readColors = () => {
      const css = getComputedStyle(well);
      const color = (name: string) => css.getPropertyValue(name).trim();
      return {
        well: color("--surface-2"),
        grid: color("--border"),
        edge: color("--border-strong"),
        text: color("--text"),
        muted: color("--text-muted"),
        garbage: color("--text-muted"),
        danger: color("--danger"),
        surface: color("--surface"),
        kinds: Array.from({ length: 7 }, (_, i) => color(`--player-${String(i + 1)}`)),
      };
    };
    let colors = readColors();
    const fill = (kind: number) =>
      kind === GARBAGE ? colors.garbage : (colors.kinds[kind - 1] ?? colors.text);

    const square = (x: number, y: number, kind: number, ghost = false) => {
      if (ghost) {
        ctx.strokeStyle = fill(kind);
        ctx.lineWidth = 0.12;
        ctx.strokeRect(x + 0.1, y + 0.1, 0.8, 0.8);
        return;
      }
      ctx.fillStyle = fill(kind);
      ctx.fillRect(x + 0.04, y + 0.04, 0.92, 0.92);
      // A lighter top edge, so pieces read as blocks without colour.
      ctx.fillStyle = colors.surface;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x + 0.04, y + 0.04, 0.92, 0.14);
      ctx.globalAlpha = 1;
    };

    const preview = (kind: PieceKind, cx: number, cy: number, dim = false) => {
      const squares = cells({ kind, rot: 0, x: 0, y: 0 });
      const xs = squares.map(([x]) => x);
      const ys = squares.map(([, y]) => y);
      const w = Math.max(...xs) - Math.min(...xs) + 1;
      const h = Math.max(...ys) - Math.min(...ys) + 1;
      const scale = 0.8;
      ctx.save();
      ctx.globalAlpha = dim ? 0.4 : 1;
      ctx.translate(cx - (w * scale) / 2, cy - (h * scale) / 2);
      ctx.scale(scale, scale);
      for (const [x, y] of squares) square(x - Math.min(...xs), y - Math.min(...ys), kind);
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, WIDTH, VISIBLE);
      // The well.
      ctx.fillStyle = colors.well;
      ctx.fillRect(SIDE, 0, COLS, VISIBLE);
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      for (let x = 1; x < COLS; x++) {
        ctx.moveTo(SIDE + x, 0);
        ctx.lineTo(SIDE + x, VISIBLE);
      }
      for (let y = 1; y < VISIBLE; y++) {
        ctx.moveTo(SIDE, y);
        ctx.lineTo(SIDE + COLS, y);
      }
      ctx.stroke();
      for (let y = HIDDEN; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const kind = state.board[y * COLS + x] ?? 0;
          if (kind !== 0) square(SIDE + x, y - HIDDEN, kind);
        }
      }
      const piece = state.piece;
      if (piece) {
        for (const [x, y] of cells(landing(state.board, piece))) {
          if (y >= HIDDEN) square(SIDE + x, y - HIDDEN, piece.kind, true);
        }
        for (const [x, y] of cells(piece)) {
          if (y >= HIDDEN) square(SIDE + x, y - HIDDEN, piece.kind);
        }
      }
      ctx.strokeStyle = colors.edge;
      ctx.lineWidth = 0.1;
      ctx.strokeRect(SIDE, 0, COLS, VISIBLE);
      // Garbage on its way: a bar up the well's left edge.
      if (state.pending.length > 0) {
        ctx.fillStyle = colors.danger;
        const h = Math.min(VISIBLE, state.pending.length);
        ctx.fillRect(SIDE - 0.45, VISIBLE - h, 0.35, h);
      }
      // Hold and next.
      ctx.fillStyle = colors.muted;
      ctx.font = "0.75px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(t("holdLabel"), SIDE / 2, 0.9);
      ctx.fillText(t("nextLabel"), SIDE + COLS + SIDE / 2, 0.9);
      if (state.hold !== null) preview(state.hold, SIDE / 2, 2.6, state.held);
      upcoming(state, NEXT).forEach((kind, i) => {
        preview(kind, SIDE + COLS + SIDE / 2, 2.6 + i * 3);
      });
    };

    const stage = createCanvasStage(canvas, WIDTH, VISIBLE, draw);

    const stackHeight = () => {
      const top = state.board.findIndex((c) => c !== 0);
      return top < 0 ? 0 : ROWS - Math.floor(top / COLS);
    };
    const status = () => {
      relay?.send({ k: "s", h: stackHeight(), o: state.over });
    };
    // Rows to send go to the racers still playing, one after another.
    const attack = (n: number) => {
      const seat = relay?.seat ?? null;
      if (!relay || seat === null) return;
      const others = relay.racers.filter((r) => r.seat !== seat && !out.has(r.seat));
      if (others.length === 0) return;
      const target = others[turn % others.length];
      turn += 1;
      if (target) relay.send({ k: "a", to: target.seat, n, h: Math.floor(Math.random() * COLS) });
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      loop.stop();
      status();
      draw();
      if (state.score > bestScore(storage)) storage.set(BEST_KEY, String(state.score));
      setSaid(t("over", { score: state.score, lines: state.lines }));
      sounds.play("over");
      vibrate(HAPTICS.lose, context.settings.haptics);
      context.report({ type: "finish", result: { score: state.score, completed: false } });
    };

    // Applies and records an action, with what follows from it.
    const act = (action: Action) => {
      if (state.over) return;
      const before = state;
      const next = engine.apply(state, action);
      if (next === before) return;
      context.log?.record(action);
      state = next;
      const locked = state.drawn !== before.drawn || state.over;
      if (state.cleared > 0 && locked) {
        sounds.play(state.cleared >= 4 ? "four" : "clear");
        vibrate(HAPTICS.hit, context.settings.haptics);
        setSaid(t("cleared", { rows: state.cleared }));
      } else if (locked && action.type !== "hold") sounds.play("lock");
      if (state.sent > lastSent) {
        attack(state.sent - lastSent);
        lastSent = state.sent;
      }
      if (
        state.score !== before.score ||
        state.lines !== before.lines ||
        state.level !== before.level
      ) {
        setFigures({ score: state.score, lines: state.lines, level: state.level });
        if (state.score !== before.score) context.report({ type: "score", score: state.score });
      }
      if (state.over) finish();
    };

    const stopListening = relay?.listen((from, data) => {
      const frame = parseFrame(data);
      if (!frame) return;
      if (frame.over === true) out.add(from);
      const hit = frame.attack;
      if (hit?.to === relay.seat && !state.over) {
        act({ type: "garbage", lines: Math.max(1, Math.min(4, hit.n)), hole: hit.h });
        sounds.play("garbage");
      }
    });

    const loop = createLoop({
      stepMs: TICK_MS,
      step: () => {
        if (handle.paused) {
          loop.pause();
          return;
        }
        act({ type: "tick" });
        if (relay && state.ticks % STATUS_EVERY === 0) status();
      },
      render: () => {
        if (handle.paused) loop.pause();
        else draw();
      },
      background: context.race !== undefined,
    });
    loop.start();

    // Held directions: the newest wins, and letting go falls back to the other.
    const sides: ("left" | "right")[] = [];
    const press = (control: Control, down: boolean) => {
      if (handle.paused || state.over) return;
      if (control === "left" || control === "right") {
        const i = sides.indexOf(control);
        if (i >= 0) sides.splice(i, 1);
        if (down) sides.push(control);
        const held = sides.at(-1);
        act({ type: "shift", dir: held === "left" ? -1 : held === "right" ? 1 : 0 });
        if (down) sounds.play("move");
        return;
      }
      if (control === "soft") {
        act({ type: "soft", on: down });
        return;
      }
      if (!down) return;
      if (control === "cw" || control === "ccw") {
        const before = state.piece;
        act({ type: "rotate", dir: control === "cw" ? 1 : -1 });
        if (state.piece !== before) sounds.play("move");
      } else if (control === "drop") act({ type: "drop" });
      else act({ type: "hold" });
    };
    pressRef.current = press;

    const KEYS: Record<string, Control> = {
      ArrowLeft: "left",
      a: "left",
      A: "left",
      ArrowRight: "right",
      d: "right",
      D: "right",
      ArrowDown: "soft",
      s: "soft",
      S: "soft",
      ArrowUp: "cw",
      x: "cw",
      X: "cw",
      w: "cw",
      W: "cw",
      z: "ccw",
      Z: "ccw",
      q: "ccw",
      Q: "ccw",
      " ": "drop",
      c: "hold",
      C: "hold",
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const control = KEYS[event.key];
      if (!control) return;
      event.preventDefault();
      if (!event.repeat) press(control, true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const control = KEYS[event.key];
      if (control === "left" || control === "right" || control === "soft") press(control, false);
    };
    const onBlur = () => {
      sides.length = 0;
      act({ type: "shift", dir: 0 });
      act({ type: "soft", on: false });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    const resumer = setInterval(() => {
      if (!state.over && !handle.paused && !loop.running) loop.resume();
    }, 100);
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const recolor = () => {
      colors = readColors();
      draw();
    };
    const theme = new MutationObserver(recolor);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    scheme.addEventListener("change", recolor);

    return () => {
      clearInterval(resumer);
      pressRef.current = null;
      stopListening?.();
      loop.stop();
      stage.dispose();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [seed, handle, context, storage, sounds, t]);

  // A button: pressed and released like a key (held ones repeat in the engine).
  const button = (control: Control, label: string, glyph: string, wide = false) => (
    <button
      type="button"
      className={wide ? "gfb-btn gfb-wide" : "gfb-btn"}
      aria-label={label}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        pressRef.current?.(control, true);
      }}
      onPointerUp={() => pressRef.current?.(control, false)}
      onPointerCancel={() => pressRef.current?.(control, false)}
      onKeyDown={(event) => {
        // Enter or Space on a focused button: a press and release.
        if (event.key === "Enter") {
          event.preventDefault();
          pressRef.current?.(control, true);
          pressRef.current?.(control, false);
        }
      }}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  );

  return (
    <div className="gfb">
      <style>{CSS}</style>
      <div className="gfb-hud">
        <span className="gfb-stat">
          <span>{t("score")}</span> <strong>{figures.score}</strong>
        </span>
        <span className="gfb-stat">
          <span>{t("lines")}</span> <strong>{figures.lines}</strong>
        </span>
        <span className="gfb-stat">
          <span>{t("level")}</span> <strong>{figures.level}</strong>
        </span>
        <span className="gfb-stat">
          <span>{t("bestLabel")}</span> <strong>{Math.max(best, figures.score)}</strong>
        </span>
      </div>
      <div
        ref={wellRef}
        className="gfb-well"
        role="img"
        aria-label={t("boardLabel", { score: figures.score, lines: figures.lines })}
      >
        <canvas ref={canvasRef} />
      </div>
      <div className="gfb-pad">
        {button("hold", t("hold"), "⇄")}
        {button("ccw", t("turnLeft"), "↺")}
        {button("cw", t("turnRight"), "↻")}
        {button("drop", t("drop"), "⤓")}
        {button("left", t("left"), "◀", true)}
        {button("soft", t("down"), "▼", true)}
        {button("right", t("right"), "▶", true)}
      </div>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gfb- prefix; surfaces use the site's tokens. The well reads
// the same in every language.
const CSS = `
.gfb { --gfb-w: min(100%, 30rem, calc((100dvh - 19rem) * 0.96)); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gfb-hud { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.25rem 1rem; width: var(--gfb-w); font-size: 0.9rem; }
.gfb-stat span { color: var(--text-muted); }
.gfb-stat strong { font-size: 1.05rem; font-variant-numeric: tabular-nums; }
.gfb-well { direction: ltr; display: grid; place-items: center; width: var(--gfb-w); aspect-ratio: ${String(WIDTH)} / ${String(VISIBLE)}; touch-action: none; }
.gfb-well canvas { display: block; }
.gfb-pad { direction: ltr; display: grid; grid-template-columns: repeat(12, 1fr); gap: 0.4rem; width: var(--gfb-w); touch-action: none; }
.gfb-btn { grid-column: span 3; min-height: 3rem; border-radius: 0.75rem; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); font-size: 1.3rem; cursor: pointer; }
.gfb-btn.gfb-wide { grid-column: span 4; }
.gfb-btn:active { background: var(--surface-2); }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
