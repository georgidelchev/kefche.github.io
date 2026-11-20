// Mini Golf: the hole from above on a Canvas, the scorecard and the putt's
// controls in the DOM. Pull back from anywhere on the green and let go to
// putt: the ball goes the other way, harder the further you pull, and the
// aim is drawn while you pull. Or set the direction and power with the
// sliders (keys work on them) and press Putt. Each putt is rolled again here
// with the engine's own physics and played back; putts that arrive while one
// plays (a bot's, or everyone's at once) wait their turn.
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
  BALL_R,
  CUP_R,
  HOLES,
  MAX_POWER,
  MIN_POWER,
  TURNS,
  engine,
  parOf,
  roll,
  totalOf,
  type Action,
  type Config,
  type Point,
  type Putt,
  type State,
} from "../engine";

import type { Sounds } from "./sounds";

interface Props {
  context: GameContext;
  config: Config;
  store: TurnViewStore<State, Action>;
  session: TurnSession<Action>;
  sounds: Sounds;
}

/** The canvas, in its own units; each hole is fitted inside it. */
const W = 100;
const H = 125;
const MARGIN = 4;
/** Pulling back this far (metres on the green) is full power. */
const FULL_PULL = 2.2;
const PLAYBACK = 1.5;
/** The course's colours, the same in both themes (a green is green). */
const GREEN = "#5cae6b";
const GREEN_EDGE = "#2f6b3c";
const RAIL = "#6b4a2b";
const SAND = "#e6d29a";
const WATER = "#4a90d9";
const SLOPE = "#ffffff";

interface Played {
  state: State;
  frames: Point[] | null;
}

/** The scale and offset that fit a hole in the canvas. */
function fitOf(index: number) {
  const hole = HOLES[index];
  const xs = hole?.border.map(([x]) => x) ?? [0, 1];
  const ys = hole?.border.map(([, y]) => y) ?? [0, 1];
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const scale = Math.min((W - 2 * MARGIN) / (maxX - minX), (H - 2 * MARGIN) / (maxY - minY));
  return {
    scale,
    ox: (W - (maxX - minX) * scale) / 2 - minX * scale,
    oy: (H - (maxY - minY) * scale) / 2 - minY * scale,
  };
}

export function Game({ context, config, store, session, sounds }: Props) {
  const { t, match, locale } = context;
  const seats = match?.seats.length ?? 1;
  const view = useSyncExternalStore(store.subscribe, store.get);
  const [initial] = useState(() => engine.initialState(config, seats, context.seed));
  const current = view?.state ?? initial;
  const names = match?.names ?? [];
  const name = (seat: number) => names[seat] ?? "";
  const calm = context.settings.reducedMotion;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [aim, setAim] = useState<Putt>({ angle: 0, power: 200 });
  const aimRef = useRef(aim);
  useEffect(() => {
    aimRef.current = aim;
  }, [aim]);
  const [shown, setShown] = useState<State>(current);
  const shownRef = useRef<State>(current);
  const queueRef = useRef<Played[]>([]);
  const queuedRef = useRef(current.moves);
  const resetRef = useRef<State | null>(null);
  const pullRef = useRef<{ x: number; y: number } | null>(null);
  const [said, setSaid] = useState("");
  const human = view?.humanSeat ?? null;
  const humanRef = useRef(human);
  useEffect(() => {
    humanRef.current = human;
  }, [human]);

  // Every new putt joins the queue, rolled again to be played; an undo starts over.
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
            frames: last ? (roll(last.hole, last.from, last.putt, true).frames ?? null) : null,
          });
        }
      }),
    [store],
  );

  const announce = useEffectEvent((state: State) => {
    const last = state.last;
    if (!last) return;
    const hole = HOLES[last.hole];
    const card = state.cards[last.seat] ?? [];
    const ball = state.balls[last.seat];
    // The hole just finished: its strokes are on the card; otherwise on the ball.
    const strokes = state.hole !== last.hole ? (card[last.hole] ?? 0) : (ball?.strokes ?? 0);
    if (last.outcome === "holed") {
      setSaid(t("holed", { name: name(last.seat), strokes }));
    } else if (last.outcome === "water") {
      setSaid(t("water", { name: name(last.seat) }));
    } else if (hole) {
      const d = Math.hypot(hole.cup[0] - last.to[0], hole.cup[1] - last.to[1]);
      const metres = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(d);
      setSaid(t("stopped", { name: name(last.seat), metres }));
    }
  });

  useTurnFeedback({ context, view, moves: current.moves, sounds });

  // Draws the hole and plays queued putts one after another.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let started = 0;
    let item: Played | null = null;
    const css = getComputedStyle(canvas);
    const color = (n: string) => css.getPropertyValue(n).trim();
    const show = (state: State) => {
      shownRef.current = state;
      setShown(state);
    };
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

    const drawHole = (index: number, balls: { seat: number; at: Point }[]) => {
      const hole = HOLES[index];
      if (!hole) return;
      const { scale, ox, oy } = fitOf(index);
      const X = (x: number) => ox + x * scale;
      const Y = (y: number) => oy + y * scale;
      ctx.fillStyle = color("--surface-2");
      ctx.fillRect(0, 0, W, H);
      ctx.beginPath();
      hole.border.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(X(x), Y(y));
        else ctx.lineTo(X(x), Y(y));
      });
      ctx.closePath();
      ctx.fillStyle = GREEN;
      ctx.fill();
      // Slopes: light stripes with arrows down the slope.
      for (const slope of hole.slopes ?? []) {
        ctx.fillStyle = SLOPE;
        ctx.globalAlpha = 0.14;
        ctx.fillRect(
          X(slope.x0),
          Y(slope.y0),
          (slope.x1 - slope.x0) * scale,
          (slope.y1 - slope.y0) * scale,
        );
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = SLOPE;
        ctx.lineWidth = 0.4;
        const len = Math.hypot(slope.ax, slope.ay) || 1;
        const [ux, uy] = [slope.ax / len, slope.ay / len];
        for (let gx = slope.x0 + 0.4; gx < slope.x1; gx += 0.8) {
          for (let gy = slope.y0 + 0.4; gy < slope.y1; gy += 0.8) {
            const [cx, cy] = [X(gx), Y(gy)];
            const s = 1.6;
            ctx.beginPath();
            ctx.moveTo(cx - ux * s, cy - uy * s);
            ctx.lineTo(cx + ux * s, cy + uy * s);
            ctx.lineTo(cx + ux * s - (ux + uy) * 0.8, cy + uy * s - (uy - ux) * 0.8);
            ctx.moveTo(cx + ux * s, cy + uy * s);
            ctx.lineTo(cx + ux * s - (ux - uy) * 0.8, cy + uy * s - (uy + ux) * 0.8);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      }
      for (const trap of hole.sand ?? []) {
        ctx.fillStyle = SAND;
        ctx.beginPath();
        ctx.roundRect(
          X(trap.x0),
          Y(trap.y0),
          (trap.x1 - trap.x0) * scale,
          (trap.y1 - trap.y0) * scale,
          scale * 0.3,
        );
        ctx.fill();
      }
      for (const pond of hole.water ?? []) {
        ctx.fillStyle = WATER;
        ctx.fillRect(
          X(pond.x0),
          Y(pond.y0),
          (pond.x1 - pond.x0) * scale,
          (pond.y1 - pond.y0) * scale,
        );
        ctx.strokeStyle = SLOPE;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 0.35;
        for (let wy = pond.y0 + 0.3; wy < pond.y1; wy += 0.5) {
          ctx.beginPath();
          for (let wx = pond.x0; wx <= pond.x1; wx += 0.25) {
            const y = Y(wy) + Math.sin(wx * 8) * 0.5;
            if (wx === pond.x0) ctx.moveTo(X(wx), y);
            else ctx.lineTo(X(wx), y);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // The rails, inner walls, posts and bumpers.
      ctx.strokeStyle = RAIL;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(0.8, 0.07 * scale);
      ctx.beginPath();
      hole.border.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(X(x), Y(y));
        else ctx.lineTo(X(x), Y(y));
      });
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = Math.max(0.8, 0.09 * scale);
      for (const [ax, ay, bx, by] of hole.walls ?? []) {
        ctx.beginPath();
        ctx.moveTo(X(ax), Y(ay));
        ctx.lineTo(X(bx), Y(by));
        ctx.stroke();
      }
      ctx.fillStyle = RAIL;
      for (const [x, y, r] of hole.posts ?? []) {
        ctx.beginPath();
        ctx.arc(X(x), Y(y), r * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [x, y, r] of hole.bumpers ?? []) {
        ctx.fillStyle = color("--danger");
        ctx.beginPath();
        ctx.arc(X(x), Y(y), r * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = SLOPE;
        ctx.lineWidth = Math.max(0.4, 0.03 * scale);
        ctx.beginPath();
        ctx.arc(X(x), Y(y), r * scale * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      // The tee and the cup with its flag.
      ctx.fillStyle = GREEN_EDGE;
      ctx.fillRect(
        X(hole.tee[0]) - 0.15 * scale,
        Y(hole.tee[1]) - 0.1 * scale,
        0.3 * scale,
        0.2 * scale,
      );
      ctx.fillStyle = "#111111";
      ctx.beginPath();
      ctx.arc(X(hole.cup[0]), Y(hole.cup[1]), Math.max(2.1, CUP_R * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#111111";
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.moveTo(X(hole.cup[0]), Y(hole.cup[1]));
      ctx.lineTo(X(hole.cup[0]), Y(hole.cup[1]) - 0.7 * scale);
      ctx.stroke();
      ctx.fillStyle = color("--danger");
      ctx.beginPath();
      ctx.moveTo(X(hole.cup[0]), Y(hole.cup[1]) - 0.7 * scale);
      ctx.lineTo(X(hole.cup[0]) + 0.35 * scale, Y(hole.cup[1]) - 0.58 * scale);
      ctx.lineTo(X(hole.cup[0]), Y(hole.cup[1]) - 0.46 * scale);
      ctx.fill();
      // The balls, each in its player's colour: drawn larger than life to be seen.
      const r = Math.max(1.7, BALL_R * scale * 1.6);
      for (const { seat, at } of balls) {
        ctx.fillStyle = color(`--player-${String((seat % 8) + 1)}`);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = r * 0.35;
        ctx.beginPath();
        ctx.arc(X(at[0]), Y(at[1]), r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    };

    const ballsOf = (state: State, except = -1) =>
      state.balls.flatMap((ball, seat) =>
        ball.done || seat === except ? [] : [{ seat, at: [ball.x, ball.y] as Point }],
      );

    const drawAim = (state: State) => {
      drawHole(state.hole, ballsOf(state));
      const seat = humanRef.current;
      const ball = seat === null ? undefined : state.balls[seat];
      if (!ball || ball.done || state.over) return;
      const { scale, ox, oy } = fitOf(state.hole);
      const a = aimRef.current;
      const radians = ((a.angle / 10) * Math.PI) / 180;
      const length = 0.4 + (a.power / MAX_POWER) * FULL_PULL;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 0.6;
      ctx.setLineDash([1.2, 1.2]);
      ctx.beginPath();
      ctx.moveTo(ox + ball.x * scale, oy + ball.y * scale);
      ctx.lineTo(
        ox + (ball.x + Math.sin(radians) * length) * scale,
        oy + (ball.y - Math.cos(radians) * length) * scale,
      );
      ctx.stroke();
      ctx.setLineDash([]);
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
          if (next.frames) sounds.play("putt");
        }
      }
      const last = item?.state.last;
      if (item?.frames && last) {
        const at = Math.floor(((now - started) / 1000) * 60 * (calm ? PLAYBACK * 1.5 : PLAYBACK));
        const step = item.frames[Math.min(at, item.frames.length - 1)] ?? last.to;
        // The others' balls as they were on that hole; the putter's on its way.
        const before = shownRef.current;
        const others = before.hole === last.hole ? ballsOf(before, last.seat) : [];
        const sinking = last.outcome === "holed" && at >= item.frames.length - 1;
        drawHole(last.hole, sinking ? others : [...others, { seat: last.seat, at: step }]);
        if (at >= item.frames.length + 24) {
          const done = item;
          item = null;
          sounds.play(
            last.outcome === "holed" ? "holed" : last.outcome === "water" ? "splash" : "stop",
          );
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

  const caughtUp = current.moves === shown.moves;
  const canPutt = human !== null && caughtUp && !shown.over && !shown.balls[human]?.done;
  const putt = (p: Putt) => {
    if (!canPutt) return;
    session.act(human, p);
  };

  // Pull back from anywhere and let go: the ball goes the other way.
  const greenPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const { scale } = fitOf(shown.hole);
    return {
      x: (((event.clientX - box.left) / box.width) * W) / scale,
      y: (((event.clientY - box.top) / box.height) * H) / scale,
    };
  };
  const pulled = (event: PointerEvent<HTMLCanvasElement>): Putt | null => {
    const start = pullRef.current;
    if (!start) return null;
    const p = greenPoint(event);
    const dx = start.x - p.x;
    const dy = start.y - p.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.12) return null;
    const angle = (Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI) * 10) + TURNS) % TURNS;
    const power = Math.round(MIN_POWER + Math.min(1, length / FULL_PULL) * (MAX_POWER - MIN_POWER));
    return { angle, power };
  };

  const sheet = (seat: number) => {
    const card = shown.cards[seat] ?? [];
    const ball = shown.balls[seat];
    return (
      <tr key={seat} style={seatStyle(seat)}>
        <th scope="row">
          <span className="gmg-chip" aria-hidden="true">
            <SeatShape seat={seat} />
          </span>
          <span className="gmg-name">{name(seat)}</span>
        </th>
        {Array.from({ length: shown.holes }, (_, h) => (
          <td key={h} data-now={h === shown.hole && !shown.over ? "" : undefined}>
            {card[h] ??
              (h === shown.hole && ball && ball.strokes > 0 ? `(${String(ball.strokes)})` : "")}
          </td>
        ))}
        <td className="gmg-total">{totalOf(card)}</td>
      </tr>
    );
  };

  const hole = HOLES[shown.hole];
  const mine = human === null ? undefined : shown.balls[human];
  const degrees = Math.round(aim.angle / 10);

  return (
    <div className="gmg">
      <style>{KIT_CSS}</style>
      <style>{CSS}</style>
      <p className="gmg-head">
        {shown.over
          ? t("gameOver")
          : t("holeOf", { hole: shown.hole + 1, holes: shown.holes, par: hole?.par ?? 0 })}
        {mine && !shown.over && (
          <span className="gmg-strokes">{t("strokes", { strokes: mine.strokes })}</span>
        )}
      </p>
      <div
        className="gmg-green-box"
        role="img"
        aria-label={t("greenLabel", { hole: shown.hole + 1, par: hole?.par ?? 0 })}
      >
        <canvas
          ref={canvasRef}
          className="gmg-green"
          data-active={canPutt ? "" : undefined}
          onPointerDown={(event) => {
            if (!canPutt || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            pullRef.current = greenPoint(event);
          }}
          onPointerMove={(event) => {
            const p = pulled(event);
            if (p) setAim(p);
          }}
          onPointerUp={(event) => {
            const p = pulled(event);
            pullRef.current = null;
            if (p) {
              setAim(p);
              putt(p);
            }
          }}
          onPointerCancel={() => {
            pullRef.current = null;
          }}
        />
      </div>
      <div className="gmg-controls">
        <label className="gmg-slider">
          <span>
            {t("direction")} <strong>{degrees}°</strong>
          </span>
          <input
            type="range"
            min={0}
            max={TURNS - 10}
            step={10}
            value={aim.angle}
            disabled={!canPutt}
            onChange={(event) => {
              setAim((a) => ({ ...a, angle: Number(event.target.value) }));
            }}
          />
        </label>
        <label className="gmg-slider">
          <span>
            {t("power")} <strong>{Math.round((aim.power / MAX_POWER) * 100)}%</strong>
          </span>
          <input
            type="range"
            min={MIN_POWER}
            max={MAX_POWER}
            step={5}
            value={aim.power}
            disabled={!canPutt}
            onChange={(event) => {
              setAim((a) => ({ ...a, power: Number(event.target.value) }));
            }}
          />
        </label>
      </div>
      <div className="gk-bar">
        <button
          type="button"
          className="gk-btn gmg-putt"
          disabled={!canPutt}
          onClick={() => {
            putt(aimRef.current);
          }}
        >
          {t("putt")}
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
      {/* Narrow screens scroll the card sideways: focusable, so keys can too. */}
      {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a region that scrolls must be reachable by keyboard (axe: scrollable-region-focusable) */}
      <div className="gmg-card" role="region" aria-label={t("cardLabel")} tabIndex={0}>
        <table>
          <caption className="gk-sr">{t("cardLabel")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("player")}</th>
              {Array.from({ length: shown.holes }, (_, h) => (
                <th key={h} scope="col">
                  {h + 1}
                </th>
              ))}
              <th scope="col">{t("totalLabel")}</th>
            </tr>
            <tr className="gmg-par">
              <th scope="row">{t("parLabel")}</th>
              {HOLES.slice(0, shown.holes).map((h, i) => (
                <td key={`par-${String(i + 1)}`}>{h.par}</td>
              ))}
              <td>{parOf(shown.holes)}</td>
            </tr>
          </thead>
          <tbody>{Array.from({ length: seats }, (_, s) => sheet(s))}</tbody>
        </table>
      </div>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

const CSS = `
.gmg { display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gmg-head { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.25rem 1rem; margin: 0; font-weight: 600; }
.gmg-strokes { color: var(--muted); font-weight: 500; }
.gmg-green-box { display: grid; justify-items: center; width: 100%; }
.gmg-green { direction: ltr; width: min(100%, 26rem, calc((100svh - 20rem) * ${String(W / H)})); min-width: 12rem; aspect-ratio: ${String(W)} / ${String(H)}; border-radius: 0.75rem; touch-action: none; }
.gmg-green[data-active] { cursor: grab; }
.gmg-controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.2rem 1rem; width: min(100%, 26rem); }
.gmg-slider { display: grid; gap: 0.1rem; font-size: 0.85rem; }
.gmg-slider span { color: var(--muted); }
.gmg-slider strong { color: var(--text); font-variant-numeric: tabular-nums; }
.gmg-slider input { width: 100%; min-height: 2.75rem; accent-color: var(--brand); }
.gmg-putt { min-width: 8rem; }
.gmg-card { width: min(100%, 50rem); overflow-x: auto; }
.gmg-card table { border-collapse: collapse; width: 100%; font-size: 0.8rem; font-variant-numeric: tabular-nums; }
.gmg-card th, .gmg-card td { border: 1px solid var(--border); padding: 0.15rem 0.3rem; text-align: center; min-width: 1.6rem; }
.gmg-card th[scope="row"] { text-align: start; white-space: nowrap; }
.gmg-card td[data-now] { background: var(--surface-2); }
.gmg-par { color: var(--muted); }
.gmg-chip { display: inline-grid; place-items: center; width: 1.1rem; height: 1.1rem; border-radius: 50%; background: var(--fill); vertical-align: middle; margin-inline-end: 0.3rem; }
.gmg-chip svg { width: 60%; height: 60%; fill: var(--ink); }
.gmg-name { display: inline-block; max-width: 6rem; overflow: hidden; text-overflow: ellipsis; vertical-align: middle; }
.gmg-total { font-weight: 700; }
`;
