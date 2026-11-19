// Sky Jumper: a Canvas climb up a tower of platforms. Steering is the
// player's: hold an arrow key, hold a side of the game, or tilt the device
// (after "Tilt to steer", since iOS asks permission and some devices have no
// sensor, so touch always works too). Alone, the jumper waits for the first
// input; in a race everyone sets off together and the climb keeps going while
// the tab is hidden (the race's clock doesn't stop). Every tick and change of
// steering is recorded (context.log) for races and the server's replay.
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
  JUMPER_R,
  ROW,
  SPRING,
  TICK_MS,
  VIEW_H,
  WIDTH,
  across,
  CAMERA_LIFT,
  engine,
  platformAt,
  type Platform,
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

type TiltNote = "off" | "on" | "denied" | "missing";

/** The tilt's steering level (−2 to 2) from degrees of left–right tilt, holding the last level a little. */
export function tiltLevel(degrees: number, previous: number): number {
  const held = Math.abs(previous);
  const one = held >= 1 ? 2.5 : 4;
  const two = held >= 2 ? 9 : 11;
  const size = Math.abs(degrees);
  const level = size >= two ? 2 : size >= one ? 1 : 0;
  return degrees < 0 ? -level : level;
}

/** Left–right tilt in degrees (+ is right), whichever way the screen is turned. */
function sideways(event: DeviceOrientationEvent): number | null {
  const { beta, gamma } = event;
  if (beta === null || gamma === null) return null;
  // Older Safari has no screen.orientation.
  const angle = "orientation" in screen ? screen.orientation.angle : 0;
  if (angle === 90) return beta;
  if (angle === 270 || angle === -90) return -beta;
  if (angle === 180) return -gamma;
  return gamma;
}

const bestScore = (storage: GameStorage) => Math.max(0, Number(storage.get(BEST_KEY)) || 0);

const canTilt = () =>
  typeof window !== "undefined" &&
  "DeviceOrientationEvent" in window &&
  window.matchMedia("(pointer: coarse)").matches;

export function Game({ context, seed, handle, sounds }: Props) {
  const { t, storage } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // The tilt's level, read by the game's steering (null: tilt is off).
  const tiltRef = useRef<number | null>(null);
  const steerRef = useRef<(() => void) | null>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const [waiting, setWaiting] = useState(context.race === undefined);
  const [best] = useState(() => bestScore(storage));
  const [tiltable] = useState(canTilt);
  const [tilt, setTilt] = useState<TiltNote>("off");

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
    const calm = context.settings.reducedMotion;
    const record = bestScore(storage);
    // Held inputs: arrow keys, and pointers on a side of the game.
    const keys = new Set<string>();
    const pointers = new Map<number, number>();
    let landedAt = -100;

    const readColors = () => {
      const css = getComputedStyle(board);
      const color = (name: string) => css.getPropertyValue(name).trim();
      return {
        sky: color("--surface-2"),
        far: color("--border"),
        plain: color("--accent"),
        rim: color("--accent-strong"),
        moving: color("--info"),
        crumbly: color("--warning"),
        spring: color("--brand-2"),
        ground: color("--border-strong"),
        jumper: color("--brand"),
        eye: color("--surface"),
        fell: color("--danger"),
        text: color("--text"),
        muted: color("--text-muted"),
      };
    };
    let colors = readColors();

    const drawPlatform = (p: Platform, bottom: number) => {
      const y = VIEW_H - (p.y - bottom);
      const left = p.x - p.width / 2;
      if (p.row === 0) {
        ctx.fillStyle = colors.ground;
        ctx.fillRect(0, y, WIDTH, VIEW_H);
        return;
      }
      ctx.fillStyle =
        p.kind === "moving" ? colors.moving : p.kind === "crumbly" ? colors.crumbly : colors.plain;
      ctx.beginPath();
      ctx.roundRect(left, y, p.width, 1.8, 0.9);
      ctx.fill();
      ctx.strokeStyle = colors.rim;
      ctx.lineWidth = 0.35;
      ctx.stroke();
      // Not by colour alone: arrows on a moving one, cracks on a crumbly one, a coil on a spring.
      ctx.strokeStyle = colors.text;
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      if (p.kind === "moving") {
        ctx.moveTo(left + 1.6, y + 0.4);
        ctx.lineTo(left + 0.8, y + 0.9);
        ctx.lineTo(left + 1.6, y + 1.4);
        ctx.moveTo(left + p.width - 1.6, y + 0.4);
        ctx.lineTo(left + p.width - 0.8, y + 0.9);
        ctx.lineTo(left + p.width - 1.6, y + 1.4);
      } else if (p.kind === "crumbly") {
        for (let i = 1; i < p.width / 2.4; i++) {
          const cx = left + i * 2.4;
          ctx.moveTo(cx - 0.4, y + 0.2);
          ctx.lineTo(cx + 0.3, y + 0.9);
          ctx.lineTo(cx - 0.2, y + 1.6);
        }
      } else if (p.kind === "spring") {
        ctx.strokeStyle = colors.spring;
        ctx.lineWidth = 0.5;
        const sx = p.x;
        ctx.moveTo(sx - 1.2, y);
        for (let i = 0; i < 4; i++) {
          ctx.lineTo(sx + (i % 2 === 0 ? 1.2 : -1.2), y - 0.6 * (i + 1));
        }
        ctx.moveTo(sx - 1.6, y - 2.6);
        ctx.lineTo(sx + 1.6, y - 2.6);
      }
      ctx.stroke();
    };

    const drawJumper = (x: number, y: number, squash: number, fill: string) => {
      const rx = JUMPER_R * (1 + squash * 0.25);
      const ry = 2.6 * (1 - squash * 0.25);
      for (const shift of [-WIDTH, 0, WIDTH]) {
        const cx = x + shift;
        if (cx < -JUMPER_R * 2 || cx > WIDTH + JUMPER_R * 2) continue;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(cx, y - ry, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = colors.eye;
        for (const side of [-0.85, 0.85]) {
          ctx.beginPath();
          ctx.arc(cx + side, y - ry * 1.25, 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = colors.text;
        for (const side of [-0.85, 0.85]) {
          ctx.beginPath();
          ctx.arc(cx + side + state.steer * 0.12, y - ry * 1.25, 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // `alpha` (0–1) is how far the clock is between the last tick and the next.
    const draw = (alpha = lastAlpha) => {
      lastAlpha = alpha;
      const ticks = previous.ticks + (state.ticks - previous.ticks) * alpha;
      const top = previous.top + (state.top - previous.top) * alpha;
      // The engine's view, but starting low enough to show the ground.
      const bottom = Math.max(-8, top - CAMERA_LIFT);
      ctx.fillStyle = colors.sky;
      ctx.fillRect(0, 0, WIDTH, VIEW_H);
      // Far clouds drift at a third of the climb (still with reduced motion).
      if (!calm) {
        ctx.fillStyle = colors.far;
        for (let i = -1; i < 4; i++) {
          const band = Math.floor(bottom / 3 / 45) + i;
          const cy = VIEW_H - (band * 45 - bottom / 3);
          const cx = ((band * 37) % 50) + 5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 9, 3, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 6, cy - 1.5, 6, 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Height marks every 100, and the best so far.
      ctx.font = "2.6px system-ui, sans-serif";
      ctx.textAlign = "end";
      ctx.lineWidth = 0.25;
      for (let mark = Math.ceil(bottom / 100) * 100; mark < bottom + VIEW_H; mark += 100) {
        if (mark === 0) continue;
        const y = VIEW_H - (mark - bottom);
        ctx.strokeStyle = colors.far;
        ctx.setLineDash([1, 1.5]);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
        ctx.fillStyle = colors.muted;
        ctx.fillText(String(mark), WIDTH - 1, y - 0.8);
      }
      if (record > 0 && record > bottom && record < bottom + VIEW_H) {
        const y = VIEW_H - (record - bottom);
        ctx.strokeStyle = colors.jumper;
        ctx.setLineDash([2, 1]);
        ctx.lineWidth = 0.4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
        ctx.textAlign = "start";
        ctx.fillStyle = colors.text;
        ctx.fillText(t("bestLabel"), 1, y - 0.8);
      }
      ctx.setLineDash([]);
      // The platforms in view.
      const low = Math.max(0, Math.floor(bottom / ROW) - 1);
      const high = Math.ceil((bottom + VIEW_H) / ROW) + 1;
      for (let row = low; row <= high; row++) {
        if (state.broken.includes(row)) continue;
        const p = platformAt(seed, row, ticks);
        if (p) drawPlatform(p, bottom);
      }
      const x = previous.x + across(state.x, previous.x) * alpha;
      const y = VIEW_H - (previous.y + (state.y - previous.y) * alpha - bottom);
      const since = state.ticks - landedAt;
      const squash = calm || since > 4 ? 0 : (4 - since) / 4;
      drawJumper(x, y, squash, state.over ? colors.fell : colors.jumper);
    };

    const stage = createCanvasStage(canvas, WIDTH, VIEW_H, draw);

    const finish = () => {
      loop.stop();
      draw(1);
      if (state.score > bestScore(storage)) storage.set(BEST_KEY, String(state.score));
      setOver(true);
      sounds.play("fall");
      vibrate(HAPTICS.lose, context.settings.haptics);
      context.report({ type: "finish", result: { score: state.score, completed: false } });
    };

    // The steering the inputs ask for: keys first, then a held side, then the tilt.
    const wanted = () => {
      const left = keys.has("left");
      const right = keys.has("right");
      if (left !== right) return left ? -2 : 2;
      const last = [...pointers.values()].at(-1);
      if (last !== undefined) return last;
      return tiltRef.current ?? 0;
    };
    const steer = () => {
      if (handle.paused || state.over || !started) return;
      const dir = wanted();
      if (dir === state.steer) return;
      context.log?.record({ type: "steer", dir });
      state = engine.apply(state, { type: "steer", dir });
    };
    steerRef.current = steer;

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
        if (state.bounces !== previous.bounces) {
          landedAt = state.ticks;
          const sprang = state.vy === SPRING;
          sounds.play(sprang ? "spring" : "bounce");
          if (sprang) vibrate(HAPTICS.tap, context.settings.haptics);
        }
        if (Math.floor(state.score / 10) !== Math.floor(previous.score / 10)) {
          setScore(state.score);
          context.report({ type: "score", score: state.score });
        }
        if (state.over) {
          setScore(state.score);
          finish();
        }
      },
      render: (alpha) => {
        if (handle.paused) loop.pause();
        else draw(alpha);
      },
      background: context.race !== undefined,
    });

    const begin = () => {
      if (handle.paused || state.over || started) return;
      started = true;
      setWaiting(false);
      loop.start();
    };
    // A race starts at once (and its hint never shows).
    if (context.race) {
      started = true;
      loop.start();
    }

    const KEYS: Record<string, "left" | "right"> = {
      ArrowLeft: "left",
      a: "left",
      A: "left",
      ArrowRight: "right",
      d: "right",
      D: "right",
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const side = KEYS[event.key];
      const starts = side !== undefined || event.key === " " || event.key === "Enter";
      if (!starts || (event.key === "Enter" && event.target !== document.body)) return;
      event.preventDefault();
      if (event.repeat) return;
      begin();
      if (side) keys.add(side);
      steer();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const side = KEYS[event.key];
      if (!side) return;
      keys.delete(side);
      steer();
    };
    const sideOf = (event: PointerEvent) => {
      const box = board.getBoundingClientRect();
      return event.clientX < box.left + box.width / 2 ? -2 : 2;
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      board.setPointerCapture(event.pointerId);
      begin();
      pointers.set(event.pointerId, sideOf(event));
      steer();
    };
    const onMove = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, sideOf(event));
      steer();
    };
    const onUp = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return;
      steer();
    };
    const onBlur = () => {
      keys.clear();
      pointers.clear();
      steer();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    board.addEventListener("pointerdown", onDown);
    board.addEventListener("pointermove", onMove);
    board.addEventListener("pointerup", onUp);
    board.addEventListener("pointercancel", onUp);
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
    // The tilt's first reading also starts a climb alone.
    const startOnTilt = setInterval(() => {
      if (tiltRef.current !== null) {
        begin();
        steer();
      }
    }, 100);

    return () => {
      clearInterval(resumer);
      clearInterval(startOnTilt);
      steerRef.current = null;
      loop.stop();
      stage.dispose();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      board.removeEventListener("pointerdown", onDown);
      board.removeEventListener("pointermove", onMove);
      board.removeEventListener("pointerup", onUp);
      board.removeEventListener("pointercancel", onUp);
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [seed, handle, context, storage, sounds, t]);

  // Tilt: listens while on, and turns itself off when there's no sensor.
  useEffect(() => {
    if (tilt !== "on") return;
    let heard = false;
    const onTilt = (event: DeviceOrientationEvent) => {
      const degrees = sideways(event);
      if (degrees === null) return;
      heard = true;
      const level = tiltLevel(degrees, tiltRef.current ?? 0);
      if (level !== tiltRef.current) {
        tiltRef.current = level;
        steerRef.current?.();
      }
    };
    window.addEventListener("deviceorientation", onTilt);
    const silent = setTimeout(() => {
      if (!heard) setTilt("missing");
    }, 1500);
    return () => {
      window.removeEventListener("deviceorientation", onTilt);
      clearTimeout(silent);
      tiltRef.current = null;
      steerRef.current?.();
    };
  }, [tilt]);

  const toggleTilt = async () => {
    if (tilt === "on") {
      setTilt("off");
      return;
    }
    const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
      .requestPermission;
    if (typeof ask === "function") {
      const answer = await ask().catch(() => "denied");
      if (answer !== "granted") {
        setTilt("denied");
        return;
      }
    }
    setTilt("on");
  };

  const note = tilt === "denied" ? t("tiltDenied") : tilt === "missing" ? t("tiltMissing") : "";

  return (
    <div className="gsj">
      <style>{CSS}</style>
      <div className="gsj-hud">
        <span className="gsj-stat">
          <span>{t("height")}</span> <strong>{score}</strong>
        </span>
        <span className="gsj-stat">
          <span>{t("bestLabel")}</span> <strong>{Math.max(best, score)}</strong>
        </span>
        {tiltable && (
          <button
            type="button"
            className="gsj-btn"
            aria-pressed={tilt === "on"}
            onClick={() => void toggleTilt()}
          >
            {t("tilt")}
          </button>
        )}
      </div>
      <div ref={boardRef} className="gsj-board" role="img" aria-label={t("boardLabel", { score })}>
        <canvas ref={canvasRef} />
        {waiting && <p className="gsj-hint">{t("startHint")}</p>}
      </div>
      {note && <p className="gsj-note">{note}</p>}
      <p className="gk-sr" aria-live="polite">
        {over ? t("fell", { score }) : ""}
      </p>
    </div>
  );
}

// Scoped by the gsj- prefix; surfaces use the site's tokens. Left is left in
// every language.
const CSS = `
.gsj { --gsj-w: min(100%, 28rem, calc((100dvh - 12rem) * 0.6667)); display: grid; justify-items: center; gap: 0.6rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gsj-hud { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; width: var(--gsj-w); font-size: 0.9rem; }
.gsj-stat span { color: var(--text-muted); }
.gsj-stat strong { font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.gsj-btn { margin-inline-start: auto; min-height: 2.75rem; padding-inline: 0.9rem; border-radius: 0.75rem; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); font-weight: 600; cursor: pointer; }
.gsj-btn[aria-pressed="true"] { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
.gsj-board { position: relative; direction: ltr; display: grid; place-items: center; width: var(--gsj-w); aspect-ratio: 2 / 3; border-radius: 0.75rem; overflow: hidden; touch-action: none; cursor: pointer; border: 2px solid var(--border-strong); }
.gsj-board canvas { display: block; }
.gsj-hint { position: absolute; inset-inline: 1rem; bottom: 18%; margin: 0; padding: 0.6rem 0.9rem; border-radius: 0.75rem; background: color-mix(in srgb, var(--surface) 88%, transparent); text-align: center; font-weight: 600; pointer-events: none; }
.gsj-note { width: var(--gsj-w); margin: 0; color: var(--text-muted); font-size: 0.875rem; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
