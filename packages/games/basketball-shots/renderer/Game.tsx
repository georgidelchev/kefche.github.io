// Basketball Shots: a Canvas court seen from the side. Swipe (or drag with
// the mouse) from anywhere on the court: the swipe's direction is the shot's
// angle and its length the power, with the start of the ball's flight drawn
// while you aim. Keys aim and set the power, and Space shoots. Alone, the
// clock starts with the first shot; in a race everyone starts together.
// Every tick and shot is recorded (context.log) for races and the replay.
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
  BALL_R,
  BOARD_HIGH,
  BOARD_LOW,
  BOARD_X,
  HOOP_X,
  RELEASE_Y,
  RIM_R,
  RIM_Y,
  ROUND_TICKS,
  SPOTS,
  STREAK,
  TAG_BOARD,
  TAG_FLOOR,
  TAG_RIM,
  TICK_MS,
  TICKS_PER_SECOND,
  VIEW_LEFT,
  engine,
  pointsFor,
  releaseX,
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
/** The view, in metres: from VIEW_LEFT across, and from the floor up. */
const VIEW_W = 16.6 - VIEW_LEFT;
const VIEW_H = 5.2;
/** Power per metre of swipe, and the limits of a shot (m/s, degrees). */
const SWIPE_POWER = 2.4;
const MIN_SPEED = 3.2;
const MAX_SPEED = 12.8;
const MIN_ANGLE = 20;
const MAX_ANGLE = 80;
/** How much of the flight the aiming arc shows (seconds). */
const PREVIEW = 0.3;

interface Aim {
  angle: number;
  speed: number;
}

/** A shot's launch, in cm/s as the engine takes it. */
function launch({ angle, speed }: Aim): { vx: number; vy: number } {
  const radians = (angle * Math.PI) / 180;
  return {
    vx: Math.round(Math.cos(radians) * speed * 100),
    vy: Math.round(Math.sin(radians) * speed * 100),
  };
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

const bestScore = (storage: GameStorage) => Math.max(0, Number(storage.get(BEST_KEY)) || 0);

export function Game({ context, seed, handle, sounds }: Props) {
  const { t, storage } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const courtRef = useRef<HTMLDivElement>(null);
  const [figures, setFigures] = useState({ score: 0, left: 60, run: 0 });
  const [said, setSaid] = useState("");
  const [waiting, setWaiting] = useState(context.race === undefined);
  const [best] = useState(() => bestScore(storage));

  useEffect(() => {
    const canvas = canvasRef.current;
    const court = courtRef.current;
    if (!canvas || !court) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let state: State = engine.initialState(undefined, seed);
    let previous = state;
    let started = false;
    let finished = false;
    let lastAlpha = 1;
    context.log?.begin(undefined);
    const calm = context.settings.reducedMotion;
    // The aim: from a swipe in progress, or the keyboard's (shown once keys are used).
    let swipe: { x: number; y: number; aim: Aim | null } | null = null;
    const keys: Aim = { angle: 52, speed: 7.4 };
    let keyAim = false;
    // Points popping up over the hoop, and each ball's turn for its seams.
    const pops: { text: string; until: number }[] = [];
    const spin = [0, 0, 0];

    const readColors = () => {
      const css = getComputedStyle(court);
      const color = (name: string) => css.getPropertyValue(name).trim();
      return {
        wall: color("--surface-2"),
        floor: color("--border-strong"),
        line: color("--surface"),
        board: color("--surface"),
        edge: color("--text"),
        rim: color("--danger"),
        net: color("--text-muted"),
        ball: color("--warning"),
        seam: color("--text"),
        player: color("--brand"),
        aim: color("--text"),
        spot: color("--accent"),
        text: color("--text"),
      };
    };
    let colors = readColors();
    // World (metres, y up) to the canvas.
    const X = (x: number) => x - VIEW_LEFT;
    const Y = (y: number) => VIEW_H - y;

    const drawBall = (x: number, y: number, turn: number) => {
      ctx.fillStyle = colors.ball;
      ctx.beginPath();
      ctx.arc(X(x), Y(y), BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = colors.seam;
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.arc(X(x), Y(y), BALL_R, 0, Math.PI * 2);
      const cx = Math.cos(turn) * BALL_R;
      const cy = Math.sin(turn) * BALL_R;
      ctx.moveTo(X(x) - cx, Y(y) - cy);
      ctx.lineTo(X(x) + cx, Y(y) + cy);
      ctx.moveTo(X(x) + cy, Y(y) - cx);
      ctx.lineTo(X(x) - cy, Y(y) + cx);
      ctx.stroke();
    };

    const aimNow = (): Aim | null => swipe?.aim ?? (keyAim ? keys : null);

    const draw = (alpha = lastAlpha) => {
      lastAlpha = alpha;
      ctx.fillStyle = colors.wall;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      // The floor, with the spots marked and the shooter's lit.
      ctx.fillStyle = colors.floor;
      ctx.fillRect(0, Y(0), VIEW_W, 0.4);
      SPOTS.forEach((_, i) => {
        ctx.fillStyle = i === state.spot ? colors.spot : colors.line;
        ctx.fillRect(X(releaseX(i)) - 0.12, Y(0), 0.24, 0.05);
      });
      // The pole, the board with its square, the rim and the net.
      ctx.fillStyle = colors.net;
      ctx.fillRect(X(BOARD_X + 0.35), Y(BOARD_LOW), 0.12, BOARD_LOW);
      ctx.fillRect(X(BOARD_X), Y(BOARD_LOW + 0.3), 0.4, 0.08);
      ctx.fillStyle = colors.board;
      ctx.strokeStyle = colors.edge;
      ctx.lineWidth = 0.025;
      ctx.fillRect(X(BOARD_X) - 0.03, Y(BOARD_HIGH), 0.06, BOARD_HIGH - BOARD_LOW);
      ctx.strokeRect(X(BOARD_X) - 0.03, Y(BOARD_HIGH), 0.06, BOARD_HIGH - BOARD_LOW);
      ctx.strokeStyle = colors.net;
      ctx.lineWidth = 0.018;
      ctx.beginPath();
      const top = Y(RIM_Y);
      for (let i = 0; i <= 4; i++) {
        const from = HOOP_X - RIM_R + (i * RIM_R) / 2;
        const to = HOOP_X - RIM_R * 0.6 + (i * RIM_R * 0.6) / 2;
        ctx.moveTo(X(from), top);
        ctx.lineTo(X(to), top + 0.42);
      }
      ctx.moveTo(X(HOOP_X - RIM_R * 0.85), top + 0.2);
      ctx.lineTo(X(HOOP_X + RIM_R * 0.85), top + 0.2);
      ctx.stroke();
      ctx.strokeStyle = colors.rim;
      ctx.lineWidth = 0.045;
      ctx.beginPath();
      ctx.moveTo(X(HOOP_X - RIM_R - 0.02), top);
      ctx.lineTo(X(BOARD_X), top);
      ctx.stroke();
      // The shooter at the spot, with a ball ready when there is one.
      const sx = X(releaseX(state.spot)) - 0.35;
      ctx.fillStyle = colors.player;
      ctx.beginPath();
      ctx.arc(sx, Y(1.85), 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 0.14, Y(1.7), 0.28, 0.75);
      ctx.fillRect(sx - 0.12, Y(0.95), 0.09, 0.95);
      ctx.fillRect(sx + 0.03, Y(0.95), 0.09, 0.95);
      ctx.strokeStyle = colors.player;
      ctx.lineWidth = 0.08;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sx + 0.1, Y(1.6));
      ctx.lineTo(X(releaseX(state.spot)) - 0.05, Y(RELEASE_Y - 0.05));
      ctx.stroke();
      const free = state.world.balls.some((ball) => !ball.active);
      const ready = state.ticks >= state.ready && free && state.ticks < ROUND_TICKS;
      if (ready) drawBall(releaseX(state.spot), RELEASE_Y, 0);
      // The aim: the first moments of the flight.
      const aim = aimNow();
      if (aim && ready) {
        const { vx, vy } = launch(aim);
        ctx.fillStyle = colors.aim;
        for (let i = 1; i <= 8; i++) {
          const s = (PREVIEW * i) / 8;
          const ax = releaseX(state.spot) + (vx / 100) * s;
          const ay = RELEASE_Y + (vy / 100) * s - 4.9 * s * s;
          ctx.beginPath();
          ctx.arc(X(ax), Y(ay), 0.035, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // The balls in the air, between the last tick and this one.
      for (const shot of state.shots) {
        const ball = state.world.balls[shot.slot];
        const before = previous.world.balls[shot.slot];
        if (!ball) continue;
        const bx = before?.active ? before.x + (ball.x - before.x) * alpha : ball.x;
        const by = before?.active ? before.y + (ball.y - before.y) * alpha : ball.y;
        drawBall(bx, by, calm ? 0 : (spin[shot.slot] ?? 0));
      }
      // The rim's front, over the balls going through.
      ctx.strokeStyle = colors.rim;
      ctx.lineWidth = 0.045;
      ctx.beginPath();
      ctx.moveTo(X(HOOP_X - RIM_R - 0.02), top);
      ctx.lineTo(X(HOOP_X - RIM_R + 0.05), top);
      ctx.stroke();
      // Points over the hoop.
      const now = performance.now();
      ctx.font = "bold 0.4px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = colors.text;
      for (const pop of pops) {
        if (pop.until > now) {
          const rise = calm ? 0 : (1 - (pop.until - now) / 900) * 0.4;
          ctx.fillText(pop.text, X(HOOP_X), Y(RIM_Y + 0.75 + rise));
        }
      }
    };

    const stage = createCanvasStage(canvas, VIEW_W, VIEW_H, draw);

    const finish = () => {
      if (finished) return;
      finished = true;
      loop.stop();
      draw(1);
      if (state.score > bestScore(storage)) storage.set(BEST_KEY, String(state.score));
      setSaid(t("over", { score: state.score, makes: state.makes, shots: state.attempts }));
      sounds.play("buzzer");
      vibrate(HAPTICS.win, context.settings.haptics);
      context.report({ type: "finish", result: { score: state.score, completed: true } });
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
        for (const shot of state.shots) {
          const ball = state.world.balls[shot.slot];
          if (ball) spin[shot.slot] = (spin[shot.slot] ?? 0) - (ball.w * TICK_MS) / 1000;
        }
        if (state.hits.includes(TAG_RIM)) sounds.play("rim");
        else if (state.hits.includes(TAG_BOARD)) sounds.play("board");
        else if (state.hits.includes(TAG_FLOOR)) sounds.play("bounce");
        if (state.makes !== previous.makes) {
          const points = state.score - previous.score;
          pops.push({ text: `+${String(points)}`, until: performance.now() + 900 });
          if (pops.length > 4) pops.shift();
          sounds.play("make");
          vibrate(HAPTICS.tap, context.settings.haptics);
          setSaid(
            state.run >= STREAK
              ? t("basketStreak", { points, run: state.run })
              : t("basket", { points }),
          );
          context.report({ type: "score", score: state.score });
        }
        if (state.ticks % 6 === 0 || state.makes !== previous.makes) {
          setFigures({
            score: state.score,
            left: Math.max(0, Math.ceil((ROUND_TICKS - state.ticks) / TICKS_PER_SECOND)),
            run: state.run,
          });
        }
        if (state.over) finish();
      },
      render: (alpha) => {
        if (handle.paused) loop.pause();
        else draw(alpha);
      },
      background: context.race !== undefined,
    });

    const begin = () => {
      if (started) return;
      started = true;
      setWaiting(false);
      loop.start();
    };
    if (context.race) {
      started = true;
      loop.start();
    }

    const shoot = (aim: Aim) => {
      if (handle.paused || state.over) return;
      const action = { type: "shoot" as const, ...launch(aim) };
      const before = state;
      // Alone, the first shot starts the clock.
      if (!started) begin();
      state = engine.apply(state, action);
      if (state === before) return;
      context.log?.record(action);
      sounds.play("shoot");
      draw();
    };

    // A swipe, in metres on the court: its direction is the angle, its length the power.
    const toWorld = (event: PointerEvent) => {
      const box = court.getBoundingClientRect();
      return {
        x: ((event.clientX - box.left) / box.width) * VIEW_W,
        y: ((box.bottom - event.clientY) / box.height) * VIEW_H,
      };
    };
    const aimOf = (from: { x: number; y: number }, to: { x: number; y: number }): Aim | null => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length < 0.25 || dy <= 0) return null;
      const angle = clamp((Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI, MIN_ANGLE, MAX_ANGLE);
      return { angle, speed: clamp(length * SWIPE_POWER, MIN_SPEED, MAX_SPEED) };
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || handle.paused) return;
      event.preventDefault();
      court.setPointerCapture(event.pointerId);
      swipe = { ...toWorld(event), aim: null };
      keyAim = false;
    };
    const onMove = (event: PointerEvent) => {
      if (!swipe) return;
      swipe.aim = aimOf(swipe, toWorld(event));
      if (!loop.running) draw();
    };
    const onUp = (event: PointerEvent) => {
      if (!swipe) return;
      const aim = aimOf(swipe, toWorld(event));
      swipe = null;
      if (aim) shoot(aim);
      else draw();
    };
    const onCancel = () => {
      swipe = null;
      draw();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || handle.paused) return;
      const step = event.shiftKey ? 5 : 1;
      if (event.key === "ArrowLeft") keys.angle = clamp(keys.angle + step, MIN_ANGLE, MAX_ANGLE);
      else if (event.key === "ArrowRight")
        keys.angle = clamp(keys.angle - step, MIN_ANGLE, MAX_ANGLE);
      else if (event.key === "ArrowUp")
        keys.speed = clamp(keys.speed + 0.05 * step, MIN_SPEED, MAX_SPEED);
      else if (event.key === "ArrowDown")
        keys.speed = clamp(keys.speed - 0.05 * step, MIN_SPEED, MAX_SPEED);
      else if (event.key === " " || event.key === "Enter") {
        if (event.key === "Enter" && event.target !== document.body) return;
        event.preventDefault();
        if (!event.repeat) shoot(keys);
        keyAim = true;
        return;
      } else return;
      event.preventDefault();
      keyAim = true;
      if (!loop.running) draw();
    };
    court.addEventListener("pointerdown", onDown);
    court.addEventListener("pointermove", onMove);
    court.addEventListener("pointerup", onUp);
    court.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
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
      court.removeEventListener("pointerdown", onDown);
      court.removeEventListener("pointermove", onMove);
      court.removeEventListener("pointerup", onUp);
      court.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [seed, handle, context, storage, sounds, t]);

  return (
    <div className="gbs">
      <style>{CSS}</style>
      <div className="gbs-hud">
        <span className="gbs-stat">
          <span>{t("score")}</span> <strong>{figures.score}</strong>
        </span>
        <span className="gbs-stat">
          <span>{t("timeLeft")}</span> <strong>{figures.left}</strong>
        </span>
        <span className="gbs-stat">
          <span>{t("bestLabel")}</span> <strong>{Math.max(best, figures.score)}</strong>
        </span>
        {figures.run >= STREAK && (
          <span className="gbs-streak">
            {t("streak", { points: pointsFor(0, figures.run) - pointsFor(0, 0) })}
          </span>
        )}
      </div>
      <div
        ref={courtRef}
        className="gbs-court"
        role="img"
        aria-label={t("boardLabel", { score: figures.score, left: figures.left })}
      >
        <canvas ref={canvasRef} />
        {waiting && <p className="gbs-hint">{t("startHint")}</p>}
      </div>
      <p className="gbs-keys">{t("keysHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gbs- prefix; surfaces use the site's tokens. The court faces
// the same way in every language.
const CSS = `
.gbs { --gbs-w: min(100%, 52rem, calc((100dvh - 9.5rem) * ${String((16.6 - VIEW_LEFT) / 5.2)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gbs-hud { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 1rem; width: var(--gbs-w); font-size: 0.9rem; }
.gbs-stat span { color: var(--text-muted); }
.gbs-stat strong { font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.gbs-streak { margin-inline-start: auto; padding: 0.15rem 0.6rem; border-radius: 999px; background: var(--brand); color: var(--on-brand); font-weight: 700; font-size: 0.85rem; }
.gbs-court { position: relative; direction: ltr; display: grid; place-items: center; width: var(--gbs-w); aspect-ratio: ${String(16.6 - VIEW_LEFT)} / 5.2; border-radius: 0.75rem; overflow: hidden; touch-action: none; cursor: crosshair; border: 2px solid var(--border-strong); }
.gbs-court canvas { display: block; }
.gbs-hint { position: absolute; inset-inline: 1rem; top: 12%; margin: 0; padding: 0.5rem 0.8rem; border-radius: 0.75rem; background: color-mix(in srgb, var(--surface) 90%, transparent); text-align: center; font-weight: 600; pointer-events: none; }
.gbs-keys { width: var(--gbs-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; }
@media (pointer: coarse) { .gbs-keys { display: none; } }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
