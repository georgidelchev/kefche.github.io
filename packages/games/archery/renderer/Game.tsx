// Archery target: aim, draw, hold, loose. Drawing takes a moment, the aim
// is steadiest at full draw, and a held draw tires the arm until it looses
// by itself. Mouse: the aim follows the pointer; press to draw, release to
// loose. Touch: press and drag (the aim sits above the finger) and lift to
// loose. Keyboard: arrows aim, hold Space to draw and let go to loose. The
// Draw button draws on one press and looses on the next, for anyone who
// can't hold a key or a press.
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import type { GameContext, TurnSession, TurnViewStore } from "@kefche/game-sdk/browser";
import { KIT_CSS, SeatShape, seatStyle, useTurnFeedback } from "@kefche/game-sdk/react";

import {
  ARROWS,
  FACE,
  REACH,
  RING,
  X_RING,
  engine,
  scoreAt,
  type Action,
  type Arrow,
  type Config,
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

/** Drawing to full draw takes this long (ms); the arm tires after HOLD_MS, and looses at LOOSE_MS. */
const DRAW_MS = 800;
const TIRE_MS = 4000;
const LOOSE_MS = 9000;
/** The sway's size (millimetres): before drawing, at full draw, and at its most tired. */
const IDLE_MM = 130;
const STEADY_MM = 40;
const TIRED_MM = 230;
/** Where the aim sits above a finger on a touch screen (millimetres of target). */
const FINGER_MM = 160;

/** How much the aim sways `held` ms into a draw (null: not drawing). */
function swaySize(held: number | null): number {
  if (held === null) return IDLE_MM;
  if (held < DRAW_MS) return IDLE_MM + ((STEADY_MM - IDLE_MM) * held) / DRAW_MS;
  if (held < TIRE_MS) return STEADY_MM;
  return STEADY_MM + (TIRED_MM - STEADY_MM) * Math.min(1, (held - TIRE_MS) / (LOOSE_MS - TIRE_MS));
}

/** Where the sway has carried the aim at `now`, for a sway of `size` millimetres. */
function sway(now: number, size: number, calm: boolean): Action {
  const slow = calm ? 1.6 : 1;
  return {
    x: Math.round(size * Math.sin((2 * Math.PI * now) / (1500 * slow))),
    y: Math.round(size * 0.8 * Math.sin((2 * Math.PI * now) / (2100 * slow) + 1.1)),
  };
}

/** Ring fills from the edge in: two white, two black, two blue, two red, two gold. */
const RINGS = (["w", "w", "k", "k", "b", "b", "r", "r", "g", "g"] as const).map((fill, i) => ({
  fill,
  r: FACE - i * RING,
}));

export function Game({ context, config, store, session, sounds }: Props) {
  const { t, match } = context;
  const seats = match?.seats.length ?? 1;
  const view = useSyncExternalStore(store.subscribe, store.get);
  const [initial] = useState(() => engine.initialState(config, seats, context.seed));
  const state = view?.state ?? initial;
  const names = match?.names ?? [];
  const name = (seat: number) => names[seat] ?? "";
  const human = view?.humanSeat ?? null;
  const calm = context.settings.reducedMotion;

  const aimRef = useRef<Action>({ x: 0, y: 0 });
  /** When the draw started (performance.now()), or null. */
  const drawRef = useRef<number | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [aimLabel, setAimLabel] = useState("");
  const reticleRef = useRef<SVGGElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const touchRef = useRef<number | null>(null);

  const release = () => {
    const started = drawRef.current;
    drawRef.current = null;
    setDrawing(false);
    if (started === null || human === null) return;
    const now = performance.now();
    const s = sway(now, swaySize(now - started), calm);
    const clamp = (v: number) => Math.max(-REACH, Math.min(REACH, v));
    session.act(human, { x: clamp(aimRef.current.x + s.x), y: clamp(aimRef.current.y + s.y) });
  };
  // Each frame: a draw held too long looses itself, and a draw doesn't
  // carry over to someone else's turn.
  const onFrame = useEffectEvent((held: number | null) => {
    if (held === null) return;
    if (human === null) {
      drawRef.current = null;
      setDrawing(false);
    } else if (held >= LOOSE_MS) release();
  });
  const draw = () => {
    if (human === null || drawRef.current !== null) return;
    drawRef.current = performance.now();
    setDrawing(true);
  };

  // Draws the reticle and the draw meter; a draw held too long looses itself.
  useEffect(() => {
    let frame = 0;
    const tick = (now: number) => {
      const started = drawRef.current;
      const held = started === null ? null : now - started;
      onFrame(held);
      const s = sway(now, swaySize(held), calm);
      reticleRef.current?.setAttribute(
        "transform",
        `translate(${String(aimRef.current.x + s.x)} ${String(aimRef.current.y + s.y)})`,
      );
      const meter = meterRef.current;
      if (meter) {
        const fill = held === null ? 0 : Math.min(1, held / DRAW_MS);
        const tired = held === null || held < TIRE_MS ? 0 : (held - TIRE_MS) / (LOOSE_MS - TIRE_MS);
        meter.style.setProperty("--fill", String(fill));
        meter.dataset.state =
          held === null ? "rest" : tired > 0 ? "tired" : fill >= 1 ? "full" : "drawing";
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [calm]);

  useTurnFeedback({
    context,
    view,
    moves: state.moves,
    sounds,
    onMove: (current) => {
      const last = current.state.last;
      if (last) sounds.play(last.arrow.score === 0 ? "miss" : "hit");
    },
  });

  const arrowLabel = (arrow: Arrow) =>
    arrow.score === 0 ? t("missLabel") : arrow.x10 ? t("xLabel") : String(arrow.score);
  const windLabel =
    state.wind === 0
      ? t("calm")
      : t(state.wind > 0 ? "windRight" : "windLeft", { speed: Math.abs(state.wind) });

  const setAim = (x: number, y: number) => {
    const clamp = (v: number) => Math.max(-REACH, Math.min(REACH, Math.round(v)));
    aimRef.current = { x: clamp(x), y: clamp(y) };
  };
  const sayAim = () => {
    const { score } = scoreAt(aimRef.current.x, aimRef.current.y);
    setAimLabel(score === 0 ? t("aimOff") : t("aiming", { score }));
  };

  const boardPoint = (event: PointerEvent): Action | null => {
    const matrix = svgRef.current?.getScreenCTM();
    if (!matrix) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: p.x, y: p.y };
  };
  const onPointerDown = (event: PointerEvent) => {
    if (human === null) return;
    const p = boardPoint(event);
    if (!p) return;
    if (event.pointerType === "mouse") {
      if (event.button !== 0) return;
      setAim(p.x, p.y);
    } else {
      touchRef.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      setAim(p.x, p.y - FINGER_MM);
    }
    draw();
  };
  const onPointerMove = (event: PointerEvent) => {
    const p = boardPoint(event);
    if (!p) return;
    if (touchRef.current === event.pointerId) setAim(p.x, p.y - FINGER_MM);
    else if (event.pointerType === "mouse") setAim(p.x, p.y);
  };
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") {
      if (touchRef.current !== event.pointerId) return;
      touchRef.current = null;
    }
    release();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 60 : 12;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setAim(aimRef.current.x + move[0], aimRef.current.y + move[1]);
      sayAim();
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) draw();
    }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      release();
    }
  };

  const turn = state.turn;
  const last = state.last;
  const shown = state.volley.length > 0 ? state.volley : last ? [last.arrow] : [];
  const shownSeat = state.volley.length > 0 ? turn : (last?.seat ?? turn);
  const announcement = last
    ? t("said", {
        name: name(last.seat),
        arrow: arrowLabel(last.arrow),
        total: state.totals[last.seat] ?? 0,
      })
    : "";

  return (
    <div className="gar">
      <style>{KIT_CSS}</style>
      <style>{CSS}</style>
      <ul className="gar-seats">
        {Array.from({ length: seats }, (_, s) => (
          <li key={s} style={seatStyle(s)} data-turn={!state.over && turn === s ? "" : undefined}>
            <span className="gar-chip" aria-hidden="true">
              <SeatShape seat={s} />
            </span>
            <span className="gar-name">{name(s)}</span>
            <strong className="gar-total">{state.totals[s] ?? 0}</strong>
          </li>
        ))}
      </ul>
      <div className="gar-info">
        <span>{t("endOf", { end: Math.min(state.end + 1, state.ends), ends: state.ends })}</span>
        <span
          className="gar-wind"
          data-dir={state.wind > 0 ? "right" : state.wind < 0 ? "left" : "calm"}
        >
          <span aria-hidden="true" className="gar-wind-arrow">
            {state.wind === 0 ? "○" : "➜"}
          </span>
          {windLabel}
        </span>
      </div>
      <div className="gar-volley" style={seatStyle(shownSeat)} aria-hidden="true">
        {Array.from({ length: ARROWS }, (_, i) => {
          const arrow = shown[i];
          return (
            <span key={i} className="gar-slot" data-filled={arrow ? "" : undefined}>
              {arrow ? arrowLabel(arrow) : "·"}
            </span>
          );
        })}
      </div>
      <svg
        ref={svgRef}
        className="gar-target"
        viewBox={`${String(-REACH)} ${String(-REACH)} ${String(2 * REACH)} ${String(2 * REACH)}`}
        role="application"
        tabIndex={0}
        aria-label={t("targetLabel")}
        aria-describedby="gar-aim"
        data-active={human !== null ? "" : undefined}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          touchRef.current = null;
          drawRef.current = null;
          setDrawing(false);
        }}
      >
        <rect
          x={-REACH}
          y={-REACH}
          width={2 * REACH}
          height={2 * REACH}
          rx="60"
          className="gar-boss"
        />
        {RINGS.map(({ fill, r }) => (
          <circle key={r} r={r} className={`gar-${fill}`} />
        ))}
        <circle r={X_RING} className="gar-x" />
        <path d="M-14 0H14M0 -14V14" className="gar-centre" />
        {shown.map((arrow) => (
          <g
            key={`${String(arrow.x)}:${String(arrow.y)}`}
            transform={`translate(${String(arrow.x)} ${String(arrow.y)})`}
            style={seatStyle(shownSeat)}
          >
            <circle r="26" className="gar-arrow" />
          </g>
        ))}
        {human !== null && (
          <g ref={reticleRef} className="gar-reticle" style={seatStyle(human)}>
            <circle r="48" />
            <path d="M-80 0H-30M30 0H80M0 -80V-30M0 30V80" />
          </g>
        )}
      </svg>
      <div ref={meterRef} className="gar-meter" aria-hidden="true">
        <span />
      </div>
      <div className="gk-bar">
        <button
          type="button"
          className="gk-btn"
          disabled={human === null}
          aria-pressed={drawing}
          onClick={() => {
            if (drawRef.current === null) draw();
            else release();
          }}
        >
          {drawing ? t("loose") : t("draw")}
        </button>
        {match?.mode === "solo-bots" && (
          <button
            type="button"
            className="gk-btn"
            disabled={!view?.canUndo}
            onClick={() => {
              session.undo();
            }}
          >
            {t("undo")}
          </button>
        )}
      </div>
      <p id="gar-aim" className="gk-sr">
        {t("keysHint")} {aimLabel}
      </p>
      <p className="gk-sr" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

const CSS = `
.gar { display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gar-seats { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem 0.6rem; margin: 0; padding: 0; list-style: none; }
.gar-seats li { display: flex; align-items: center; gap: 0.35rem; padding: 0.15rem 0.6rem; border-radius: 999px; background: var(--surface); }
.gar-seats li[data-turn] { box-shadow: 0 0 0 2px var(--fill); }
.gar-chip { display: grid; place-items: center; width: 1.3rem; height: 1.3rem; border-radius: 50%; background: var(--fill); }
.gar-chip svg { width: 60%; height: 60%; fill: var(--ink); }
.gar-name { max-width: 8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gar-total { font-variant-numeric: tabular-nums; }
.gar-info { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem 1rem; color: var(--muted); }
.gar-wind { display: inline-flex; align-items: center; gap: 0.35rem; color: var(--text); font-weight: 600; }
.gar-wind-arrow { display: inline-block; }
.gar-wind[data-dir="left"] .gar-wind-arrow { transform: scaleX(-1); }
.gar-volley { display: flex; gap: 0.4rem; min-height: 2rem; }
.gar-slot { display: grid; place-items: center; min-width: 2.4rem; height: 2rem; border-radius: 0.5rem; border: 2px dashed var(--border); color: var(--muted); font-weight: 600; font-variant-numeric: tabular-nums; }
.gar-slot[data-filled] { border-style: solid; border-color: var(--fill); color: var(--text); }
.gar-target { direction: ltr; width: min(100%, 28rem, calc(100svh - 19rem)); min-width: 15rem; aspect-ratio: 1; touch-action: none; }
.gar-target[data-active] { cursor: crosshair; }
.gar-target:focus-visible { outline: 3px solid var(--brand); outline-offset: 4px; border-radius: 1rem; }
.gar-boss { fill: #b9a47a; stroke: #8c7a55; stroke-width: 10; }
.gar-w { fill: #f7f5ef; stroke: #3a3a3a; stroke-width: 2; }
.gar-k { fill: #22252c; stroke: #f7f5ef; stroke-width: 3; }
.gar-b { fill: #2f86c9; stroke: #1b4f7a; stroke-width: 2; }
.gar-r { fill: #dc4a3c; stroke: #8a2a21; stroke-width: 2; }
.gar-g { fill: #f6c945; stroke: #8a6d12; stroke-width: 2; }
.gar-x { fill: none; stroke: #8a6d12; stroke-width: 2; }
.gar-centre { stroke: #8a6d12; stroke-width: 3; }
.gar-arrow { fill: var(--fill); stroke: #fff; stroke-width: 8; }
.gar-reticle { pointer-events: none; }
.gar-reticle circle { fill: none; stroke: #fff; stroke-width: 14; }
.gar-reticle path { stroke: var(--fill); stroke-width: 14; stroke-linecap: round; }
.gar-meter { width: min(100%, 16rem); height: 0.5rem; border-radius: 999px; background: var(--border); overflow: hidden; }
.gar-meter span { display: block; height: 100%; width: calc(var(--fill, 0) * 100%); background: var(--muted); border-radius: inherit; }
.gar-meter[data-state="full"] span { background: #22a35a; }
.gar-meter[data-state="tired"] span { background: #e0603f; }
`;
