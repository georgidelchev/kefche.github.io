// Bird Hop: a Canvas flight through the gaps. Tap, click, Space or Up hops.
// Alone, the bird waits for the first hop; in a race everyone sets off
// together and the flight keeps going while the tab is hidden (the race's
// clock doesn't stop), with the other racers drawn as ghosts from their
// relayed positions (ADR-0055). Every tick and hop is recorded (context.log)
// for races and the server's replay.
import { useEffect, useRef, useState } from "react";

import {
  createCanvasStage,
  createGhosts,
  createLoop,
  HAPTICS,
  vibrate,
  type GameContext,
  type GameStorage,
} from "@kefche/game-sdk/browser";

import {
  BIRD_R,
  BIRD_X,
  COLUMN_W,
  HEIGHT,
  SPACING,
  TICK_MS,
  engine,
  gapAt,
  scrolled,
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

/** The view: world units across and down (the bird flies at BIRD_X). */
const WIDTH = 110;
const BEST_KEY = "best";
/** A racer's position goes to the others every this many ticks (five a second). */
const SEND_EVERY = 6;

interface GhostFrame {
  /** Their ticks (how far they've flown) and height, and whether they've crashed. */
  t: number;
  y: number;
  d: boolean;
}

function parseGhost(data: unknown): GhostFrame | null {
  if (typeof data !== "object" || data === null) return null;
  const { t, y, d } = data as Record<string, unknown>;
  return typeof t === "number" && typeof y === "number" && typeof d === "boolean"
    ? { t, y: y / 10, d }
    : null;
}

const bestScore = (storage: GameStorage) => Math.max(0, Number(storage.get(BEST_KEY)) || 0);

export function Game({ context, seed, handle, sounds }: Props) {
  const { t, storage } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const [waiting, setWaiting] = useState(context.race === undefined);
  const [best] = useState(() => bestScore(storage));

  useEffect(() => {
    const canvas = canvasRef.current;
    const board = boardRef.current;
    if (!canvas || !board) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let state: State = engine.initialState(undefined, seed);
    let previous = state;
    let started = false;
    let lastAlpha = 1;
    context.log?.begin(undefined);
    const relay = context.race?.relay;
    const ghosts = relay
      ? createGhosts<GhostFrame>({
          relay,
          parse: parseGhost,
          lerp: (a, b, k) => ({ t: a.t + (b.t - a.t) * k, y: a.y + (b.y - a.y) * k, d: b.d }),
        })
      : null;
    const calm = context.settings.reducedMotion;

    const readColors = () => {
      const css = getComputedStyle(board);
      const color = (name: string) => css.getPropertyValue(name).trim();
      return {
        sky: color("--surface-2"),
        far: color("--border"),
        column: color("--accent"),
        rim: color("--accent-strong"),
        ground: color("--border-strong"),
        bird: color("--brand"),
        eye: color("--surface"),
        crashed: color("--danger"),
        text: color("--text"),
        players: Array.from({ length: 8 }, (_, i) => color(`--player-${String(i + 1)}`)),
      };
    };
    let colors = readColors();

    const drawBird = (x: number, y: number, tilt: number, fill: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(0, 0, BIRD_R * 1.15, BIRD_R, 0, 0, Math.PI * 2);
      ctx.fill();
      // The wing, the eye and the beak.
      ctx.fillStyle = colors.eye;
      ctx.beginPath();
      ctx.ellipse(-1, 0.6, 1.7, 1, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(1.6, -1.1, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.text;
      ctx.beginPath();
      ctx.arc(1.9, -1.1, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.rim;
      ctx.beginPath();
      ctx.moveTo(3.6, -0.4);
      ctx.lineTo(5.6, 0.3);
      ctx.lineTo(3.6, 1);
      ctx.fill();
      ctx.restore();
    };

    // `alpha` (0–1) is how far the clock is between the last tick and the next.
    const draw = (alpha = lastAlpha) => {
      lastAlpha = alpha;
      const ticks = previous.ticks + (state.ticks - previous.ticks) * alpha;
      const camera = scrolled(ticks);
      const y = previous.y + (state.y - previous.y) * alpha;
      ctx.fillStyle = colors.sky;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      // Far hills drift at half speed (still with reduced motion).
      if (!calm) {
        ctx.fillStyle = colors.far;
        for (let i = -1; i < 4; i++) {
          const hx = i * 44 - ((camera * 0.5) % 44);
          ctx.beginPath();
          ctx.ellipse(hx + 22, HEIGHT, 26, 22, 0, Math.PI, 0);
          ctx.fill();
        }
      }
      // The columns in view.
      const first = Math.max(0, Math.floor((camera - 100 - COLUMN_W) / SPACING));
      for (let i = first; i < first + 4; i++) {
        const gap = gapAt(seed, i);
        const x = gap.x - camera;
        if (x > WIDTH || x + COLUMN_W < 0) continue;
        ctx.fillStyle = colors.column;
        ctx.fillRect(x, -1, COLUMN_W, gap.top + 1);
        ctx.fillRect(x, gap.bottom, COLUMN_W, HEIGHT - gap.bottom);
        ctx.fillStyle = colors.rim;
        ctx.fillRect(x - 1, gap.top - 3, COLUMN_W + 2, 3);
        ctx.fillRect(x - 1, gap.bottom, COLUMN_W + 2, 3);
      }
      ctx.fillStyle = colors.ground;
      ctx.fillRect(0, HEIGHT - 1.2, WIDTH, 1.2);
      // The other racers, where they are now relative to this flight.
      if (ghosts) {
        ctx.font = "3.2px system-ui, sans-serif";
        ctx.textAlign = "center";
        for (const ghost of ghosts.at(performance.now())) {
          const gx = BIRD_X + scrolled(ghost.value.t) - camera;
          if (gx < -10 || gx > WIDTH + 10) continue;
          const fill = colors.players[ghost.seat % 8] ?? colors.bird;
          drawBird(gx, ghost.value.y, 0, fill, ghost.value.d ? 0.25 : 0.45);
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = colors.text;
          ctx.fillText(ghost.name.slice(0, 12), gx, ghost.value.y - BIRD_R - 1.5);
          ctx.globalAlpha = 1;
        }
      }
      const vy = previous.vy + (state.vy - previous.vy) * alpha;
      const tilt = calm ? 0 : Math.max(-0.5, Math.min(0.9, vy * 0.18));
      drawBird(BIRD_X, y, tilt, state.over ? colors.crashed : colors.bird, 1);
    };

    const stage = createCanvasStage(canvas, WIDTH, HEIGHT, draw);

    const send = (force = false) => {
      if (relay && (force || state.ticks % SEND_EVERY === 0)) {
        relay.send({ t: state.ticks, y: Math.round(state.y * 10), d: state.over });
      }
    };

    const finish = () => {
      loop.stop();
      send(true);
      draw(1);
      if (state.score > bestScore(storage)) storage.set(BEST_KEY, String(state.score));
      setOver(true);
      sounds.play("crash");
      vibrate(HAPTICS.lose, context.settings.haptics);
      context.report({ type: "finish", result: { score: state.score, completed: false } });
    };

    const loop = createLoop({
      stepMs: TICK_MS,
      step: () => {
        if (handle.paused) {
          loop.pause();
          return;
        }
        previous = state;
        context.log?.record({ type: "tick" });
        state = engine.apply(state, { type: "tick" });
        if (state.score !== previous.score) {
          setScore(state.score);
          context.report({ type: "score", score: state.score });
          sounds.play("pass");
        }
        send();
        if (state.over) finish();
      },
      render: (alpha) => {
        if (handle.paused) loop.pause();
        else draw(alpha);
      },
      background: context.race !== undefined,
    });

    const hop = () => {
      if (handle.paused || state.over) return;
      if (!started) {
        // The first hop starts the flight (alone); the flight starts with one.
        started = true;
        setWaiting(false);
        loop.start();
        return;
      }
      context.log?.record({ type: "hop" });
      const before = state;
      state = engine.apply(state, { type: "hop" });
      if (state !== before) {
        sounds.play("hop");
        vibrate(HAPTICS.tap, context.settings.haptics);
      }
    };
    if (context.race) {
      started = true;
      loop.start();
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === " " || event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
        event.preventDefault();
        hop();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      hop();
    };
    window.addEventListener("keydown", onKey);
    board.addEventListener("pointerdown", onPointer);
    const resumer = setInterval(() => {
      if (started && !state.over && !handle.paused && !loop.running) loop.resume();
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
      loop.stop();
      stage.dispose();
      ghosts?.stop();
      window.removeEventListener("keydown", onKey);
      board.removeEventListener("pointerdown", onPointer);
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [seed, handle, context, storage, sounds]);

  return (
    <div className="gbh">
      <style>{CSS}</style>
      <div className="gbh-hud">
        <span className="gbh-stat">
          <span>{t("score")}</span> <strong>{score}</strong>
        </span>
        <span className="gbh-stat">
          <span>{t("bestLabel")}</span> <strong>{Math.max(best, score)}</strong>
        </span>
      </div>
      <div ref={boardRef} className="gbh-board" role="img" aria-label={t("boardLabel", { score })}>
        <canvas ref={canvasRef} />
        {waiting && <p className="gbh-hint">{t("startHint")}</p>}
      </div>
      <p className="gk-sr" aria-live="polite">
        {over ? t("crashed", { score }) : ""}
      </p>
    </div>
  );
}

// Scoped by the gbh- prefix; surfaces use the site's tokens. The flight goes
// left to right in every language.
const CSS = `
.gbh { --gbh-w: min(100%, 40rem, calc((100dvh - 11rem) * 1.1)); display: grid; justify-items: center; gap: 0.6rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gbh-hud { display: flex; gap: 1rem; width: var(--gbh-w); font-size: 0.9rem; }
.gbh-stat span { color: var(--text-muted); }
.gbh-stat strong { font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.gbh-board { position: relative; direction: ltr; display: grid; place-items: center; width: var(--gbh-w); aspect-ratio: 1.1; border-radius: 0.75rem; overflow: hidden; touch-action: none; cursor: pointer; border: 2px solid var(--border-strong); }
.gbh-board canvas { display: block; }
.gbh-hint { position: absolute; inset-inline: 1rem; bottom: 14%; margin: 0; padding: 0.6rem 0.9rem; border-radius: 0.75rem; background: color-mix(in srgb, var(--surface) 88%, transparent); text-align: center; font-weight: 600; pointer-events: none; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
