// Darts board: aim, then throw. The aim sways a little (a hand is never
// still), so the moment of the throw matters. Mouse: the aim follows the
// pointer and a click throws. Touch: press and drag (the aim sits above the
// finger, where it can be seen) and lift to throw. Keyboard: arrows aim
// (Shift for bigger steps), Space or Enter throws, and "Aim at" jumps to
// any number, double, treble or the bull.
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import type { GameContext, TurnSession, TurnViewStore } from "@kefche/game-sdk/browser";
import { KIT_CSS, SeatShape, seatStyle, useTurnFeedback } from "@kefche/game-sdk/react";

import {
  CLOCK_DONE,
  NUMBERS,
  RADII,
  REACH,
  aimAt,
  clockTarget,
  engine,
  scoreAt,
  type Action,
  type Config,
  type Hit,
  type Ring,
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

/** The sway's size in millimetres (smaller with reduced motion), and its periods. */
const SWAY_MM = 7;
const SWAY_CALM_MM = 4;
const PERIOD_X = 1700;
const PERIOD_Y = 2300;
/** Where the aim sits above a finger on a touch screen, in millimetres of board. */
const FINGER_MM = 22;

/** How far the aim has swayed at a moment (tenths of a millimetre). */
function sway(now: number, calm: boolean): Action {
  const size = (calm ? SWAY_CALM_MM : SWAY_MM) * 10;
  const slow = calm ? 1.6 : 1;
  const breath = 0.65 + 0.35 * Math.sin((2 * Math.PI * now) / 5300);
  return {
    x: Math.round(size * breath * Math.sin((2 * Math.PI * now) / (PERIOD_X * slow))),
    y: Math.round(size * breath * Math.sin((2 * Math.PI * now) / (PERIOD_Y * slow) + 1.3)),
  };
}

const SECTOR = Math.PI / 10;
const point = (r: number, a: number) =>
  `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
/** A ring's slice of one sector, as an SVG path (angles clockwise from the top). */
function wedge(r0: number, r1: number, index: number): string {
  const a0 = (index - 0.5) * SECTOR;
  const a1 = (index + 0.5) * SECTOR;
  const big = String(r1);
  const small = String(r0);
  return `M${point(r1, a0)}A${big} ${big} 0 0 1 ${point(r1, a1)}L${point(r0, a1)}A${small} ${small} 0 0 0 ${point(r0, a0)}Z`;
}

interface AimChoice {
  key: string;
  number: number;
  ring: Ring;
}
const AIM_CHOICES: AimChoice[] = [
  ...NUMBERS.toSorted((a, b) => b - a).map((n) => ({
    key: `t${String(n)}`,
    number: n,
    ring: "triple" as const,
  })),
  ...NUMBERS.toSorted((a, b) => b - a).map((n) => ({
    key: `d${String(n)}`,
    number: n,
    ring: "double" as const,
  })),
  ...NUMBERS.toSorted((a, b) => b - a).map((n) => ({
    key: `s${String(n)}`,
    number: n,
    ring: "single" as const,
  })),
  { key: "bull", number: 25, ring: "bull" },
  { key: "outer", number: 25, ring: "outer" },
];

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

  // The aim (tenths of a millimetre); the sway is added as the reticle is drawn.
  const aimRef = useRef<Action>({ x: 0, y: 0 });
  const [aimLabel, setAimLabel] = useState("");
  const reticleRef = useRef<SVGGElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const touchRef = useRef<number | null>(null);

  // Draws the reticle where the aim and its sway are now.
  useEffect(() => {
    let frame = 0;
    const draw = (now: number) => {
      const g = reticleRef.current;
      if (g) {
        const s = sway(now, calm);
        const x = (aimRef.current.x + s.x) / 10;
        const y = (aimRef.current.y + s.y) / 10;
        g.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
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
      if (!last) return;
      sounds.play(last.bust ? "bust" : last.dart.ring === "miss" ? "miss" : "hit");
    },
  });

  const hitLabel = (hit: Hit) => {
    switch (hit.ring) {
      case "bull":
        return t("hitBull");
      case "outer":
        return t("hitOuter");
      case "miss":
        return t("hitMiss");
      case "double":
        return t("hitDouble", { n: hit.number });
      case "triple":
        return t("hitTriple", { n: hit.number });
      case "single":
        return t("hitSingle", { n: hit.number });
    }
  };
  const shortLabel = (hit: Hit) =>
    hit.ring === "double"
      ? t("shortDouble", { n: hit.number })
      : hit.ring === "triple"
        ? t("shortTriple", { n: hit.number })
        : String(hit.score);
  const targetLabel = (left: number) =>
    left >= CLOCK_DONE
      ? t("done")
      : clockTarget(left) === 25
        ? t("hitBull")
        : String(clockTarget(left));

  const setAim = (x: number, y: number) => {
    const clamp = (v: number) => Math.max(-REACH, Math.min(REACH, Math.round(v)));
    aimRef.current = { x: clamp(x), y: clamp(y) };
  };
  const sayAim = () => {
    setAimLabel(t("aiming", { hit: hitLabel(scoreAt(aimRef.current.x, aimRef.current.y)) }));
  };

  const throwDart = () => {
    const seat = human;
    if (seat === null) return;
    const s = sway(performance.now(), calm);
    const clamp = (v: number) => Math.max(-REACH, Math.min(REACH, v));
    session.act(seat, { x: clamp(aimRef.current.x + s.x), y: clamp(aimRef.current.y + s.y) });
  };

  // Pointer position in tenths of a millimetre on the board.
  const boardPoint = (event: PointerEvent): Action | null => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: p.x * 10, y: p.y * 10 };
  };
  const onPointerDown = (event: PointerEvent) => {
    if (human === null) return;
    const p = boardPoint(event);
    if (!p) return;
    if (event.pointerType !== "mouse") {
      touchRef.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      setAim(p.x, p.y - FINGER_MM * 10);
    } else setAim(p.x, p.y);
  };
  const onPointerMove = (event: PointerEvent) => {
    const p = boardPoint(event);
    if (!p) return;
    if (touchRef.current === event.pointerId) setAim(p.x, p.y - FINGER_MM * 10);
    else if (event.pointerType === "mouse") setAim(p.x, p.y);
  };
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType === "mouse") {
      if (event.button === 0) throwDart();
      return;
    }
    if (touchRef.current !== event.pointerId) return;
    touchRef.current = null;
    throwDart();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = (event.shiftKey ? 10 : 2) * 10;
    const { x, y } = aimRef.current;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setAim(x + move[0], y + move[1]);
      sayAim();
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      throwDart();
    }
  };

  const turn = state.turn;
  const last = state.last;
  const shown = state.visit.length > 0 ? state.visit : last ? [last.dart] : [];
  const shownSeat = state.visit.length > 0 ? turn : (last?.seat ?? turn);
  const visitTotal = state.visit.reduce((sum, d) => sum + d.score, 0);
  const clock = state.variant === "clock";
  const announcement = last
    ? last.checkout
      ? t("saidCheckout", { name: name(last.seat), hit: hitLabel(last.dart) })
      : last.bust
        ? t("saidBust", {
            name: name(last.seat),
            hit: hitLabel(last.dart),
            left: state.left[last.seat] ?? 0,
          })
        : clock
          ? t("saidClock", {
              name: name(last.seat),
              hit: hitLabel(last.dart),
              target: targetLabel(state.left[last.seat] ?? 0),
            })
          : t("saidScore", {
              name: name(last.seat),
              hit: hitLabel(last.dart),
              left: state.left[last.seat] ?? 0,
            })
    : "";

  return (
    <div className="gdt">
      <style>{KIT_CSS}</style>
      <style>{CSS}</style>
      <ul className="gdt-seats">
        {Array.from({ length: seats }, (_, s) => (
          <li key={s} style={seatStyle(s)} data-turn={!state.over && turn === s ? "" : undefined}>
            <span className="gdt-chip" aria-hidden="true">
              <SeatShape seat={s} />
            </span>
            <span className="gdt-name">{name(s)}</span>
            <strong className="gdt-left">
              {clock
                ? t("next", { target: targetLabel(state.left[s] ?? 0) })
                : t("left", { count: state.left[s] ?? 0 })}
            </strong>
          </li>
        ))}
      </ul>
      <div className="gdt-visit" style={seatStyle(shownSeat)} aria-hidden="true">
        {[0, 1, 2].map((i) => {
          const dart = shown[i];
          return (
            <span key={i} className="gdt-slot" data-filled={dart ? "" : undefined}>
              {dart ? shortLabel(dart) : "·"}
            </span>
          );
        })}
        {!clock && (
          <span className="gdt-total">
            {last?.bust && state.visit.length === 0 ? t("bust") : t("visit", { score: visitTotal })}
          </span>
        )}
      </div>
      <svg
        ref={svgRef}
        className="gdt-board"
        viewBox="-200 -200 400 400"
        role="application"
        tabIndex={0}
        aria-label={t("boardLabel")}
        aria-describedby="gdt-aim"
        data-active={human !== null ? "" : undefined}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          touchRef.current = null;
        }}
      >
        <circle r="198" className="gdt-surround" />
        {NUMBERS.map((n, i) => (
          <g key={n}>
            <path
              d={wedge(RADII.outerBull, RADII.tripleIn, i)}
              className={i % 2 ? "gdt-s1" : "gdt-s0"}
            />
            <path
              d={wedge(RADII.tripleIn, RADII.tripleOut, i)}
              className={i % 2 ? "gdt-r1" : "gdt-r0"}
            />
            <path
              d={wedge(RADII.tripleOut, RADII.doubleIn, i)}
              className={i % 2 ? "gdt-s1" : "gdt-s0"}
            />
            <path
              d={wedge(RADII.doubleIn, RADII.doubleOut, i)}
              className={i % 2 ? "gdt-r1" : "gdt-r0"}
            />
            <text
              x={(184 * Math.sin(i * SECTOR)).toFixed(1)}
              y={(-184 * Math.cos(i * SECTOR) + 6).toFixed(1)}
              className="gdt-number"
            >
              {n}
            </text>
          </g>
        ))}
        <circle r={RADII.outerBull} className="gdt-r1" />
        <circle r={RADII.bull} className="gdt-r0" />
        {shown.map((dart) => (
          <g
            key={`${String(dart.x)}:${String(dart.y)}`}
            transform={`translate(${String(dart.x / 10)} ${String(dart.y / 10)})`}
            style={seatStyle(shownSeat)}
          >
            <circle r="5" className="gdt-dart" />
          </g>
        ))}
        {human !== null && (
          <g ref={reticleRef} className="gdt-reticle" style={seatStyle(human)}>
            <circle r="9" />
            <path d="M-15 0H-5M5 0H15M0 -15V-5M0 5V15" />
          </g>
        )}
      </svg>
      <div className="gk-bar">
        <label className="gdt-pick">
          {t("aimAt")}
          <select
            disabled={human === null}
            value=""
            onChange={(event) => {
              const choice = AIM_CHOICES.find((c) => c.key === event.target.value);
              if (!choice) return;
              const aim = aimAt(choice.number, choice.ring);
              setAim(aim.x, aim.y);
              sayAim();
              svgRef.current?.focus();
            }}
          >
            <option value="" disabled>
              —
            </option>
            {AIM_CHOICES.map((c) => (
              <option key={c.key} value={c.key}>
                {hitLabel({ ring: c.ring, number: c.number, score: 0 })}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="gk-btn" disabled={human === null} onClick={throwDart}>
          {t("throw")}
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
      <p id="gdt-aim" className="gk-sr">
        {t("keysHint")} {aimLabel}
      </p>
      <p className="gk-sr" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

const CSS = `
.gdt { display: grid; justify-items: center; gap: 0.6rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gdt-seats { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem 0.6rem; margin: 0; padding: 0; list-style: none; }
.gdt-seats li { display: flex; align-items: center; gap: 0.35rem; padding: 0.15rem 0.6rem; border-radius: 999px; background: var(--surface); }
.gdt-seats li[data-turn] { box-shadow: 0 0 0 2px var(--fill); }
.gdt-chip { display: grid; place-items: center; width: 1.3rem; height: 1.3rem; border-radius: 50%; background: var(--fill); }
.gdt-chip svg { width: 60%; height: 60%; fill: var(--ink); }
.gdt-name { max-width: 8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gdt-left { font-variant-numeric: tabular-nums; }
.gdt-visit { display: flex; align-items: center; gap: 0.4rem; min-height: 2rem; }
.gdt-slot { display: grid; place-items: center; min-width: 2.6rem; height: 2rem; padding: 0 0.3rem; border-radius: 0.5rem; border: 2px dashed var(--border); color: var(--muted); font-weight: 600; font-variant-numeric: tabular-nums; }
.gdt-slot[data-filled] { border-style: solid; border-color: var(--fill); color: var(--text); }
.gdt-total { margin-inline-start: 0.4rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.gdt-board { direction: ltr; width: min(100%, 30rem, calc(100svh - 17rem)); min-width: 15rem; aspect-ratio: 1; touch-action: none; border-radius: 50%; }
.gdt-board[data-active] { cursor: crosshair; }
.gdt-board:focus-visible { outline: 3px solid var(--brand); outline-offset: 4px; }
.gdt-surround { fill: #1d2233; }
.gdt-s0 { fill: #f2e5c9; }
.gdt-s1 { fill: #2b3147; }
.gdt-r0 { fill: #e0603f; }
.gdt-r1 { fill: #2f9c8f; }
.gdt-board path, .gdt-board circle:not(.gdt-surround) { stroke: #c9ccd6; stroke-width: 0.6; }
.gdt-number { fill: #f4f1ea; font-size: 15px; font-weight: 700; text-anchor: middle; pointer-events: none; }
.gdt-dart { fill: var(--fill); stroke: #fff !important; stroke-width: 2 !important; }
.gdt-reticle { pointer-events: none; }
.gdt-reticle circle { fill: none; stroke: #fff !important; stroke-width: 3 !important; }
.gdt-reticle path { stroke: var(--fill); stroke-width: 3; stroke-linecap: round; }
.gdt-pick { display: flex; align-items: center; gap: 0.4rem; }
.gdt-pick select { min-height: 2.75rem; padding: 0 0.5rem; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; }
`;
