// Bowling: the lane in perspective on a Canvas, the scoresheet and the
// throw's controls in the DOM. Set where the ball starts, the aim, the hook
// and the speed with the sliders (keys work on them as on any slider), or
// drag on the lane: pressing near the foul line moves the start, and draggingRef
// up the lane aims. Each throw is rolled again here with the engine's own
// simulation (the same pins fall) and played back; throws that arrive while
// one is playing (a bot's) wait their turn, and the scoresheet keeps pace.
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from "react";

import type { GameContext, TurnSession, TurnViewStore } from "@kefche/game-sdk/browser";
import { KIT_CSS, SeatShape, seatStyle, useTurnFeedback } from "@kefche/game-sdk/react";

import {
  ALL_PINS,
  BALL_R,
  HEAD_PIN,
  KICKBACK,
  LANE_HALF,
  MAX_ANGLE,
  MAX_HOOK,
  MAX_SPEED,
  MAX_X,
  MIN_SPEED,
  PIN_R,
  PIN_SPOTS,
  PIT,
  engine,
  frameScores,
  pinCount,
  roll,
  total,
  type Action,
  type Config,
  type Roll,
  type State,
  type Throw,
} from "../engine";

import type { Sounds } from "./sounds";

interface Props {
  context: GameContext;
  config: Config;
  store: TurnViewStore<State, Action>;
  session: TurnSession<Action>;
  sounds: Sounds;
}

/** The canvas, in its own units; the lane runs from the foul line (bottom) to the pit (top). */
const W = 100;
const H = 150;
const BOTTOM = 140;
const TOP = 14;
/** The camera's distance before the foul line (metres): the far end looks smaller. */
const CAMERA = 9;
const FAR = PIT + 0.3;
const SCALE = 62;
/** The lane's wood, the same in both themes (like a target's rings). */
const WOOD = "#d9a35f";
const GRAIN = "#a8743a";
const ARROW = "#5a3a17";
const PLAYBACK = 1.6;

const depth = (z: number) => CAMERA / (CAMERA + z);
const FAR_DEPTH = depth(FAR);
/** A point on the lane (metres across, metres down) on the canvas, and its size there. */
const project = (x: number, z: number) => {
  const p = depth(Math.max(-0.5, z));
  return {
    x: W / 2 + x * SCALE * p,
    y: TOP + ((p - FAR_DEPTH) / (1 - FAR_DEPTH)) * (BOTTOM - TOP),
    s: SCALE * p,
  };
};
/** The lane point under a canvas point (on the lane's surface). */
function unproject(cx: number, cy: number): { x: number; z: number } {
  const p = FAR_DEPTH + ((cy - TOP) / (BOTTOM - TOP)) * (1 - FAR_DEPTH);
  const z = CAMERA / Math.max(0.05, p) - CAMERA;
  return { x: (cx - W / 2) / (SCALE * Math.max(0.05, p)), z };
}

/** How a frame's throws read on a scoresheet: X, /, − or the pins. */
function marks(frame: readonly number[]): string[] {
  const out: string[] = [];
  let rack = 10;
  for (const pins of frame) {
    if (rack === 10 && pins === 10) out.push("X");
    else if (rack !== 10 && pins === rack) {
      out.push("/");
      rack = 10;
    } else {
      out.push(pins === 0 ? "−" : String(pins));
      rack -= pins;
    }
  }
  return out;
}

interface Played {
  state: State;
  roll: Roll | null;
}

const DEFAULT_THROW: Throw = { x: 0, angle: 0, speed: 800, hook: 0 };

export function Game({ context, config, store, session, sounds }: Props) {
  const { t, match } = context;
  const seats = match?.seats.length ?? 1;
  const view = useSyncExternalStore(store.subscribe, store.get);
  const [initial] = useState(() => engine.initialState(config, seats, context.seed));
  const current = view?.state ?? initial;
  const names = match?.names ?? [];
  const name = (seat: number) => names[seat] ?? "";
  const calm = context.settings.reducedMotion;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [aim, setAim] = useState<Throw>(DEFAULT_THROW);
  const aimRef = useRef(aim);
  useEffect(() => {
    aimRef.current = aim;
  }, [aim]);
  // What's on the lane and the sheet: the state after the throw being played
  // (or the last one played). Throws wait in the queueRef to be played.
  const [shown, setShown] = useState<State>(current);
  const shownRef = useRef<State>(current);
  const queueRef = useRef<Played[]>([]);
  const queuedRef = useRef(current.moves);
  const resetRef = useRef<State | null>(null);
  const [said, setSaid] = useState("");

  // Every new throw joins the queueRef, rolled again to be played; an undo
  // (fewer moves) starts over from the state it left.
  useEffect(
    () =>
      store.subscribe(() => {
        const latest = store.get()?.state;
        if (!latest) return;
        if (latest.moves < queuedRef.current) {
          queueRef.current = [];
          queuedRef.current = latest.moves;
          resetRef.current = latest;
        } else if (latest.moves > queuedRef.current) {
          queuedRef.current = latest.moves;
          const last = latest.last;
          queueRef.current.push({
            state: latest,
            roll: last ? roll(last.standing, last.thrown, true) : null,
          });
        }
      }),
    [store],
  );

  const announce = useEffectEvent((state: State) => {
    const last = state.last;
    if (!last) return;
    const knocked = pinCount(last.knocked);
    const fresh = last.standing === ALL_PINS;
    const what =
      knocked === 10 && fresh
        ? t("strike")
        : knocked === pinCount(last.standing) && !fresh
          ? t("spare")
          : last.gutter
            ? t("gutter")
            : t("pins", { pins: knocked });
    setSaid(
      t("said", {
        name: name(last.seat),
        what,
        total: total(state.rolls[last.seat] ?? [], state.frames),
      }),
    );
  });

  useTurnFeedback({ context, view, moves: current.moves, sounds });

  // Draws the lane, and plays queuedRef throws one after another.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let started = 0;
    let item: Played | null = null;
    let hit = false;
    const show = (state: State) => {
      shownRef.current = state;
      setShown(state);
    };
    const css = getComputedStyle(canvas);
    const color = (n: string) => css.getPropertyValue(n).trim();

    const fit = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      ctx.setTransform((box.width * dpr) / W, 0, 0, (box.height * dpr) / H, 0, 0);
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(canvas);

    const drawPin = (x: number, z: number, down: boolean) => {
      const { x: px, y: py, s } = project(x, z);
      const r = PIN_R * s;
      ctx.fillStyle = color("--surface");
      ctx.strokeStyle = color("--text");
      ctx.lineWidth = Math.max(0.15, r * 0.25);
      ctx.beginPath();
      if (down) ctx.ellipse(px, py, r * 2.4, r * 0.9, 0.4, 0, Math.PI * 2);
      else ctx.ellipse(px, py - r * 2.2, r, r * 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!down) {
        ctx.fillStyle = color("--danger");
        ctx.fillRect(px - r * 0.95, py - r * 3.3, r * 1.9, r * 0.45);
      }
    };

    const drawLane = (
      pins: { x: number; z: number; down: boolean }[],
      ball: [number, number] | null,
    ) => {
      ctx.fillStyle = color("--surface-2");
      ctx.fillRect(0, 0, W, H);
      const corner = (x: number, z: number) => project(x, z);
      // Gutters, the lane, the pin deck and the pit.
      const quad = (x0: number, x1: number, z0: number, z1: number, fill: string) => {
        const a = corner(x0, z0);
        const b = corner(x1, z0);
        const c = corner(x1, z1);
        const d = corner(x0, z1);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fill();
      };
      quad(-KICKBACK, KICKBACK, 0, FAR, color("--border-strong"));
      quad(-LANE_HALF, LANE_HALF, 0, PIT, WOOD);
      quad(-LANE_HALF, LANE_HALF, PIT, FAR, color("--text"));
      // Boards, the aiming arrows and the foul line.
      ctx.strokeStyle = GRAIN;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 0.2;
      ctx.beginPath();
      for (let b = -4; b <= 4; b++) {
        const x = (b / 4.5) * LANE_HALF;
        const a = corner(x, 0);
        const c = corner(x, PIT);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = ARROW;
      for (let i = -3; i <= 3; i++) {
        const x = (i / 3.5) * LANE_HALF * 0.85;
        const z = 4.6 + Math.abs(i) * 0.3;
        const tip = corner(x, z);
        const back = corner(x, z - 0.35);
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(back.x - tip.s * 0.03, back.y);
        ctx.lineTo(back.x + tip.s * 0.03, back.y);
        ctx.fill();
      }
      ctx.strokeStyle = color("--danger");
      ctx.lineWidth = 0.6;
      const foulA = corner(-LANE_HALF, 0);
      const foulB = corner(LANE_HALF, 0);
      ctx.beginPath();
      ctx.moveTo(foulA.x, foulA.y);
      ctx.lineTo(foulB.x, foulB.y);
      ctx.stroke();
      // Pins, far ones first.
      for (const pin of [...pins].sort((a, b) => b.z - a.z)) drawPin(pin.x, pin.z, pin.down);
      if (ball) {
        const { x, y, s } = project(ball[0], ball[1]);
        ctx.fillStyle = color("--brand");
        ctx.beginPath();
        ctx.arc(x, y - BALL_R * s, BALL_R * s, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const standingPins = (state: State) =>
      PIN_SPOTS.flatMap(([x, z], i) => (state.standing & (1 << i) ? [{ x, z, down: false }] : []));

    const drawAim = (state: State) => {
      drawLane(standingPins(state), null);
      const a = aimRef.current;
      const startX = a.x / 1000;
      const radians = (a.angle / 10) * (Math.PI / 180);
      ctx.strokeStyle = color("--brand");
      ctx.lineWidth = 0.5;
      ctx.setLineDash([1.5, 1.5]);
      ctx.beginPath();
      const from = project(startX, 0);
      const to = project(startX + Math.tan(radians) * 9, 9);
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // The ball, waiting at the foul line.
      const ball = project(startX, 0);
      ctx.fillStyle = color("--brand");
      ctx.beginPath();
      ctx.arc(ball.x, ball.y - BALL_R * ball.s, BALL_R * ball.s, 0, Math.PI * 2);
      ctx.fill();
    };

    const tick = (now: number) => {
      const reset = resetRef.current;
      if (reset) {
        resetRef.current = null;
        item = null;
        show(reset);
      }
      if (!item) {
        const next = queueRef.current.shift();
        if (next) {
          item = next;
          started = now;
          hit = false;
          if (next.roll) sounds.play("roll");
        }
      }
      if (item?.roll?.frames) {
        const frames = item.roll.frames;
        const at = Math.floor(((now - started) / 1000) * 60 * (calm ? PLAYBACK * 1.5 : PLAYBACK));
        const step = frames[Math.min(at, frames.length - 1)];
        const standing = item.state.last?.standing ?? ALL_PINS;
        if (step) {
          const pins = PIN_SPOTS.flatMap(([sx, sz], i) => {
            if ((standing & (1 << i)) === 0) return [];
            const [x, z] = step.pins[i] ?? [sx, sz];
            const moved = Math.hypot(x - sx, z - sz) > 0.02;
            return [{ x, z, down: moved }];
          });
          drawLane(pins, step.ball[1] < FAR ? step.ball : null);
          if (!hit && step.ball[1] > HEAD_PIN - 0.15 && !item.roll.gutter) {
            hit = true;
            sounds.play(pinCount(item.roll.knocked) >= 7 ? "crash" : "knock");
          }
        }
        if (at >= frames.length + 30) {
          const done = item;
          item = null;
          show(done.state);
          announce(done.state);
        }
      } else if (item) {
        show(item.state);
        item = null;
      } else {
        drawAim(shownRef.current);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [calm, sounds]);

  const human = view?.humanSeat ?? null;
  // A throw waits until the lane has caught up with the game.
  const caughtUp = current.moves === shown.moves;
  const canThrow = human !== null && caughtUp && !shown.over;
  const set = (key: keyof Throw, value: number) => {
    setAim((a) => ({ ...a, [key]: value }));
  };
  const throwBall = () => {
    if (!canThrow) return;
    session.act(human, aimRef.current);
  };

  // Pressing near the foul line moves the start; draggingRef up the lane aims.
  const draggingRef = useRef(false);
  const lanePoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return unproject(
      ((event.clientX - box.left) / box.width) * W,
      ((event.clientY - box.top) / box.height) * H,
    );
  };
  const onPointer = (event: PointerEvent<HTMLCanvasElement>, down: boolean) => {
    if (!canThrow || (!down && !draggingRef.current)) return;
    const { x, z } = lanePoint(event);
    if (down) {
      draggingRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      if (z < 2.5) {
        set("x", Math.max(-MAX_X, Math.min(MAX_X, Math.round((x * 1000) / 10) * 10)));
        return;
      }
    }
    if (z > 1) {
      const start = aimRef.current.x / 1000;
      const angle = Math.round(((Math.atan2(x - start, z) * 180) / Math.PI) * 10);
      set("angle", Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle)));
    }
  };

  const sheet = (seat: number) => {
    const rolls = shown.rolls[seat] ?? [];
    const scores = frameScores(rolls, shown.frames);
    return (
      <tr
        key={seat}
        style={seatStyle(seat)}
        data-turn={!shown.over && shown.turn === seat ? "" : undefined}
      >
        <th scope="row">
          <span className="gbw-chip" aria-hidden="true">
            <SeatShape seat={seat} />
          </span>
          <span className="gbw-name">{name(seat)}</span>
        </th>
        {Array.from({ length: shown.frames }, (_, f) => (
          <td key={f}>
            <span className="gbw-marks">{marks(rolls[f] ?? []).join(" ")}</span>
            <span className="gbw-sum">{scores[f] ?? ""}</span>
          </td>
        ))}
        <td className="gbw-total">{total(rolls, shown.frames)}</td>
      </tr>
    );
  };

  const slider = (
    key: keyof Throw,
    label: string,
    min: number,
    max: number,
    step: number,
    text: string,
  ) => (
    <label className="gbw-slider">
      <span>
        {label} <strong>{text}</strong>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={aim[key]}
        disabled={!canThrow}
        onChange={(event) => {
          set(key, Number(event.target.value));
        }}
      />
    </label>
  );

  const side = (v: number, left: string, right: string) =>
    v === 0 ? t("straight") : v < 0 ? left : right;

  return (
    <div className="gbw">
      <style>{KIT_CSS}</style>
      <style>{CSS}</style>
      {/* Narrow screens scroll the sheet sideways: focusable, so keys can too. */}
      {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a region that scrolls must be reachable by keyboard (axe: scrollable-region-focusable) */}
      <div className="gbw-sheet" role="region" aria-label={t("sheetLabel")} tabIndex={0}>
        <table>
          <caption className="gk-sr">{t("sheetLabel")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("bowler")}</th>
              {Array.from({ length: shown.frames }, (_, f) => (
                <th key={f} scope="col">
                  {f + 1}
                </th>
              ))}
              <th scope="col">{t("totalLabel")}</th>
            </tr>
          </thead>
          <tbody>{Array.from({ length: seats }, (_, s) => sheet(s))}</tbody>
        </table>
      </div>
      <p className="gbw-turn">
        {shown.over
          ? t("gameOver")
          : t("frameOf", { frame: shown.frame + 1, frames: shown.frames, name: name(shown.turn) })}
      </p>
      <div
        className="gbw-lane-box"
        role="img"
        aria-label={t("laneLabel", { pins: pinCount(shown.standing) })}
      >
        <canvas
          ref={canvasRef}
          className="gbw-lane"
          data-active={canThrow ? "" : undefined}
          onPointerDown={(event) => {
            onPointer(event, true);
          }}
          onPointerMove={(event) => {
            onPointer(event, false);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        />
      </div>
      <div className="gbw-controls">
        {slider("x", t("start"), -MAX_X, MAX_X, 10, side(aim.x, t("leftSide"), t("rightSide")))}
        {slider("angle", t("aim"), -MAX_ANGLE, MAX_ANGLE, 1, `${(aim.angle / 10).toFixed(1)}°`)}
        {slider(
          "hook",
          t("hook"),
          -MAX_HOOK,
          MAX_HOOK,
          1,
          side(aim.hook, t("hookLeft", { n: -aim.hook }), t("hookRight", { n: aim.hook })),
        )}
        {slider(
          "speed",
          t("speed"),
          MIN_SPEED,
          MAX_SPEED,
          10,
          `${(aim.speed / 100).toFixed(1)} m/s`,
        )}
      </div>
      <div className="gk-bar">
        <button type="button" className="gk-btn gbw-throw" disabled={!canThrow} onClick={throwBall}>
          {t("throw")}
        </button>
        {match?.mode === "solo-bots" && (
          <button
            type="button"
            className="gk-btn"
            disabled={!view?.canUndo || !caughtUp}
            onClick={() => {
              session.undo();
            }}
          >
            {t("undo")}
          </button>
        )}
      </div>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

const CSS = `
.gbw { display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gbw-sheet { width: min(100%, 44rem); overflow-x: auto; }
.gbw-sheet table { border-collapse: collapse; width: 100%; font-size: 0.8rem; font-variant-numeric: tabular-nums; }
.gbw-sheet th, .gbw-sheet td { border: 1px solid var(--border); padding: 0.15rem 0.25rem; text-align: center; min-width: 1.9rem; }
.gbw-sheet th[scope="row"] { text-align: start; white-space: nowrap; }
.gbw-sheet tr[data-turn] th[scope="row"] { box-shadow: inset 3px 0 0 var(--fill); }
.gbw-chip { display: inline-grid; place-items: center; width: 1.1rem; height: 1.1rem; border-radius: 50%; background: var(--fill); vertical-align: middle; margin-inline-end: 0.3rem; }
.gbw-chip svg { width: 60%; height: 60%; fill: var(--ink); }
.gbw-name { display: inline-block; max-width: 6rem; overflow: hidden; text-overflow: ellipsis; vertical-align: middle; }
.gbw-marks { display: block; color: var(--muted); min-height: 1em; }
.gbw-sum { display: block; font-weight: 600; min-height: 1em; }
.gbw-total { font-weight: 700; }
.gbw-turn { margin: 0; font-weight: 600; }
.gbw-lane-box { display: grid; justify-items: center; width: 100%; }
.gbw-lane { direction: ltr; width: min(100%, 22rem, calc((100svh - 27rem) * ${String(W / H)})); min-width: 12rem; aspect-ratio: ${String(W)} / ${String(H)}; border-radius: 0.75rem; touch-action: none; }
.gbw-lane[data-active] { cursor: crosshair; }
.gbw-controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: 0.2rem 1rem; width: min(100%, 40rem); }
.gbw-slider { display: grid; gap: 0.1rem; font-size: 0.85rem; }
.gbw-slider span { color: var(--muted); }
.gbw-slider strong { color: var(--text); font-variant-numeric: tabular-nums; }
.gbw-slider input { width: 100%; min-height: 2.75rem; accent-color: var(--brand); }
.gbw-throw { min-width: 8rem; }
`;
