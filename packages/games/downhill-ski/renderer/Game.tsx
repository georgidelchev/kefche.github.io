// Downhill Ski: a Canvas slalom seen from above, the course scrolling up as
// the skier goes down. Steering is the player's: hold an arrow key, hold a
// side of the game, or tilt the device (SDK steering). Alone, the skier waits
// for the first input; in a race everyone sets off together, the run keeps
// going while the tab is hidden, and the other racers are drawn as ghosts from
// their relayed positions (ADR-0055). Every tick and change of steering is
// recorded (context.log) for races and the server's replay.
import { useEffect, useRef, useState } from "react";

import {
  askTilt,
  canTilt,
  createCanvasStage,
  createGhosts,
  createLoop,
  createSteering,
  HAPTICS,
  vibrate,
  type GameContext,
  type GameStorage,
  type Steering,
} from "@kefche/game-sdk/browser";

import {
  FENCE,
  FINISH,
  GATES,
  GATE_HALF,
  HOLD,
  TICK_MS,
  VIEW_H,
  WIDTH,
  engine,
  gateAt,
  runTime,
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
/** The skier rides this far down the view. */
const RIDE = 0.28;
/** A racer's position goes to the others every this many ticks (five a second). */
const SEND_EVERY = 6;
const TRAIL = 90;

type TiltNote = "off" | "on" | "denied" | "missing";

interface GhostFrame {
  /** Their position across and down the hill, and whether they've finished. */
  x: number;
  y: number;
  d: boolean;
}

function parseGhost(data: unknown): GhostFrame | null {
  if (typeof data !== "object" || data === null) return null;
  const { x, y, d } = data as Record<string, unknown>;
  return typeof x === "number" && typeof y === "number" && typeof d === "boolean"
    ? { x: x / 10, y: y / 10, d }
    : null;
}

const formats = new Map<string, Intl.NumberFormat>();
/** Seconds to a tenth, in the page's digits. */
function formatTime(locale: string, ms: number): string {
  let format = formats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    formats.set(locale, format);
  }
  return format.format(Math.floor(ms / 100) / 10);
}

/** The best time on this device, in ms (0: none yet). */
const bestTime = (storage: GameStorage) => Math.max(0, Number(storage.get(BEST_KEY)) || 0);

export function Game({ context, seed, handle, sounds }: Props) {
  const { t, storage, locale } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const steeringRef = useRef<Steering | null>(null);
  const [clock, setClock] = useState(0);
  const [passed, setPassed] = useState(0);
  const [said, setSaid] = useState("");
  const [waiting, setWaiting] = useState(context.race === undefined);
  const [best, setBest] = useState(() => bestTime(storage));
  const [tiltable] = useState(canTilt);
  const [tilt, setTilt] = useState<TiltNote>("off");
  const time = (ms: number) => formatTime(locale, ms);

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
          lerp: (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, d: b.d }),
        })
      : null;
    const calm = context.settings.reducedMotion;
    // Where the skier has been (for the tracks in the snow), and the gates' outcomes.
    const trail: { x: number; y: number }[] = [];
    const outcome = new Map<number, "passed" | "missed">();

    const readColors = () => {
      const css = getComputedStyle(board);
      const color = (name: string) => css.getPropertyValue(name).trim();
      return {
        snow: color("--surface"),
        tracks: color("--border"),
        fence: color("--border-strong"),
        left: color("--player-1"),
        right: color("--player-2"),
        passed: color("--success"),
        missed: color("--danger"),
        skier: color("--brand"),
        skis: color("--text"),
        text: color("--text"),
        players: Array.from({ length: 8 }, (_, i) => color(`--player-${String(i + 1)}`)),
      };
    };
    let colors = readColors();

    const drawSkier = (x: number, y: number, heading: number, fill: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      // Heading 0 is straight down the view; + turns to the right.
      ctx.rotate(-heading);
      ctx.strokeStyle = colors.skis;
      ctx.lineWidth = 0.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const side of [-0.7, 0.7]) {
        ctx.moveTo(side, -2.6);
        ctx.lineTo(side, 2.8);
      }
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.5, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.snow;
      ctx.beginPath();
      ctx.arc(0, 0.5, 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawFlag = (x: number, y: number, fill: string, toRight: boolean) => {
      ctx.strokeStyle = colors.skis;
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 3.4);
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, y - 3.4);
      ctx.lineTo(x + (toRight ? 2.4 : -2.4), y - 2.6);
      ctx.lineTo(x, y - 1.8);
      ctx.fill();
    };

    // `alpha` (0–1) is how far the clock is between the last tick and the next.
    const draw = (alpha = lastAlpha) => {
      lastAlpha = alpha;
      const x = previous.x + (state.x - previous.x) * alpha;
      const y = previous.y + (state.y - previous.y) * alpha;
      const top = y - VIEW_H * RIDE;
      const at = (worldY: number) => worldY - top;
      ctx.fillStyle = colors.snow;
      ctx.fillRect(0, 0, WIDTH, VIEW_H);
      // Tracks in the snow.
      if (trail.length > 1) {
        ctx.strokeStyle = colors.tracks;
        ctx.lineWidth = 0.4;
        ctx.beginPath();
        trail.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, at(p.y));
          else ctx.lineTo(p.x, at(p.y));
        });
        ctx.lineTo(x, at(y));
        ctx.stroke();
      }
      // The fences, with posts that scroll by.
      ctx.fillStyle = colors.fence;
      ctx.fillRect(0, 0, FENCE - 0.6, VIEW_H);
      ctx.fillRect(WIDTH - FENCE + 0.6, 0, FENCE - 0.6, VIEW_H);
      for (let post = Math.floor(top / 10) * 10; post < top + VIEW_H + 10; post += 10) {
        ctx.fillRect(FENCE - 1, at(post), 1, 1);
        ctx.fillRect(WIDTH - FENCE, at(post), 1, 1);
      }
      // The start and finish lines.
      ctx.font = "2.6px system-ui, sans-serif";
      ctx.textAlign = "center";
      if (at(FINISH) < VIEW_H + 2) {
        for (let i = 0; i < (WIDTH - 2 * FENCE) / 2; i++) {
          ctx.fillStyle = i % 2 === 0 ? colors.skis : colors.snow;
          ctx.fillRect(FENCE + i * 2, at(FINISH) - 1, 2, 1);
          ctx.fillStyle = i % 2 === 0 ? colors.snow : colors.skis;
          ctx.fillRect(FENCE + i * 2, at(FINISH), 2, 1);
        }
      }
      if (at(0) > -2) {
        ctx.fillStyle = colors.fence;
        ctx.fillRect(FENCE, at(0) - 0.3, WIDTH - 2 * FENCE, 0.6);
      }
      // The gates in view: passed ones dim, missed ones crossed out.
      const first = Math.max(0, Math.floor((top - 60) / 48) - 1);
      for (let i = first; i < Math.min(GATES, first + 4); i++) {
        const gate = gateAt(seed, i);
        const gy = at(gate.y);
        if (gy < -4 || gy > VIEW_H + 4) continue;
        const result = outcome.get(i);
        const fill =
          result === "missed"
            ? colors.missed
            : result === "passed"
              ? colors.passed
              : i % 2 === 0
                ? colors.right
                : colors.left;
        ctx.globalAlpha = result === "passed" ? 0.5 : 1;
        drawFlag(gate.x - GATE_HALF, gy, fill, false);
        drawFlag(gate.x + GATE_HALF, gy, fill, true);
        ctx.globalAlpha = 1;
        if (result === "missed") {
          ctx.strokeStyle = colors.missed;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(gate.x - 1.5, gy - 1.5);
          ctx.lineTo(gate.x + 1.5, gy + 1.5);
          ctx.moveTo(gate.x + 1.5, gy - 1.5);
          ctx.lineTo(gate.x - 1.5, gy + 1.5);
          ctx.stroke();
        }
      }
      // The other racers, where they are on the hill now.
      if (ghosts) {
        for (const ghost of ghosts.at(performance.now())) {
          const gy = at(ghost.value.y);
          if (gy < -6 || gy > VIEW_H + 6) continue;
          const fill = colors.players[ghost.seat % 8] ?? colors.skier;
          drawSkier(ghost.value.x, gy, 0, fill, ghost.value.d ? 0.25 : 0.45);
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = colors.text;
          ctx.fillText(ghost.name.slice(0, 12), ghost.value.x, gy - 3.4);
          ctx.globalAlpha = 1;
        }
      }
      const heading = previous.heading + (state.heading - previous.heading) * alpha;
      drawSkier(x, at(y), heading, state.held > 0 ? colors.missed : colors.skier, 1);
      if (state.held > 0) {
        ctx.fillStyle = colors.missed;
        ctx.font = "bold 3.4px system-ui, sans-serif";
        ctx.fillText(String(Math.ceil(state.held / 30)), x, at(y) - 4);
      }
      // A little shake on a missed gate (never with reduced motion).
      if (!calm && state.held > HOLD - 6) {
        canvas.style.transform = `translateX(${String(((state.held % 2) - 0.5) * 3)}px)`;
      } else canvas.style.transform = "";
    };

    const stage = createCanvasStage(canvas, WIDTH, VIEW_H, draw);

    const send = (force = false) => {
      if (relay && (force || state.ticks % SEND_EVERY === 0)) {
        relay.send({ x: Math.round(state.x * 10), y: Math.round(state.y * 10), d: state.finished });
      }
    };

    const finish = () => {
      loop.stop();
      send(true);
      draw(1);
      const ms = runTime(state);
      const old = bestTime(storage);
      if (old === 0 || ms < old) {
        storage.set(BEST_KEY, String(ms));
        setBest(ms);
      }
      setClock(ms);
      setSaid(t("finished", { time: formatTime(locale, ms), missed: state.missed }));
      sounds.play("finish");
      vibrate(HAPTICS.win, context.settings.haptics);
      context.report({
        type: "finish",
        result: { completed: true, timeMs: ms, score: state.passed },
      });
    };

    const steer = (dir: number) => {
      if (handle.paused || state.finished || !started || dir === state.steer) return;
      context.log?.record({ type: "steer", dir });
      state = engine.apply(state, { type: "steer", dir });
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
        if (state.ticks % 3 === 0) {
          trail.push({ x: state.x, y: state.y });
          if (trail.length > TRAIL) trail.shift();
        }
        if (state.ticks % 3 === 0) setClock(runTime(state));
        if (state.passed !== previous.passed) {
          outcome.set(state.passed + state.missed - 1, "passed");
          setPassed(state.passed);
          sounds.play("gate");
          context.report({ type: "score", score: state.passed });
        }
        if (state.missed !== previous.missed) {
          outcome.set(state.passed + state.missed - 1, "missed");
          setSaid(t("missedGate"));
          sounds.play("miss");
          vibrate(HAPTICS.lose, context.settings.haptics);
        }
        send();
        if (state.finished) finish();
      },
      render: (alpha) => {
        if (handle.paused) loop.pause();
        else draw(alpha);
      },
      background: context.race !== undefined,
    });

    const begin = () => {
      if (handle.paused || state.finished || started) return;
      started = true;
      setWaiting(false);
      loop.start();
    };
    // A race starts at once (and its hint never shows).
    if (context.race) {
      started = true;
      loop.start();
    }
    // Any input starts a run alone, and steers from then on.
    const steering = createSteering({ board, onInput: begin, onChange: steer });
    steeringRef.current = steering;

    const resumer = setInterval(() => {
      if (started && !state.finished && !handle.paused && !loop.running) loop.resume();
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
      steering.dispose();
      steeringRef.current = null;
      loop.stop();
      stage.dispose();
      ghosts?.stop();
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [seed, handle, context, storage, sounds, t, locale]);

  // Tilt: on after the button (and iOS's permission), off with a note when there's no sensor.
  useEffect(() => {
    steeringRef.current?.tilt(tilt === "on", () => {
      setTilt("missing");
    });
  }, [tilt]);

  const toggleTilt = async () => {
    if (tilt === "on") {
      setTilt("off");
      return;
    }
    setTilt((await askTilt()) === "granted" ? "on" : "denied");
  };

  const note = tilt === "denied" ? t("tiltDenied") : tilt === "missing" ? t("tiltMissing") : "";

  return (
    <div className="gds">
      <style>{CSS}</style>
      <div className="gds-hud">
        <span className="gds-stat">
          <span>{t("time")}</span> <strong>{time(clock)}</strong>
        </span>
        <span className="gds-stat">
          <span>{t("gates")}</span> <strong>{t("gatesCount", { passed, total: GATES })}</strong>
        </span>
        <span className="gds-stat">
          <span>{t("bestLabel")}</span> <strong>{best > 0 ? time(best) : "–"}</strong>
        </span>
        {tiltable && (
          <button
            type="button"
            className="gds-btn"
            aria-pressed={tilt === "on"}
            onClick={() => void toggleTilt()}
          >
            {t("tilt")}
          </button>
        )}
      </div>
      <div ref={boardRef} className="gds-board" role="img" aria-label={t("boardLabel", { passed })}>
        <canvas ref={canvasRef} />
        {waiting && <p className="gds-hint">{t("startHint")}</p>}
      </div>
      {note && <p className="gds-note">{note}</p>}
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gds- prefix; surfaces use the site's tokens. Left is left in
// every language.
const CSS = `
.gds { --gds-w: min(100%, 28rem, calc((100dvh - 12rem) * 0.6667)); display: grid; justify-items: center; gap: 0.6rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gds-hud { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; width: var(--gds-w); font-size: 0.9rem; }
.gds-stat span { color: var(--text-muted); }
.gds-stat strong { font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.gds-btn { margin-inline-start: auto; min-height: 2.75rem; padding-inline: 0.9rem; border-radius: 0.75rem; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); font-weight: 600; cursor: pointer; }
.gds-btn[aria-pressed="true"] { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
.gds-board { position: relative; direction: ltr; display: grid; place-items: center; width: var(--gds-w); aspect-ratio: 2 / 3; border-radius: 0.75rem; overflow: hidden; touch-action: none; cursor: pointer; border: 2px solid var(--border-strong); }
.gds-board canvas { display: block; }
.gds-hint { position: absolute; inset-inline: 1rem; bottom: 18%; margin: 0; padding: 0.6rem 0.9rem; border-radius: 0.75rem; background: color-mix(in srgb, var(--surface-2) 92%, transparent); text-align: center; font-weight: 600; pointer-events: none; }
.gds-note { width: var(--gds-w); margin: 0; color: var(--text-muted); font-size: 0.875rem; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
