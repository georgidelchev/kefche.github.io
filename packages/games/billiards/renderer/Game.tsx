// Billiards: the table from above on a Canvas (lying long-ways, or standing
// up on a phone held upright), the players and controls in the DOM. Aim by
// pointing (a mouse) or dragging (a finger) on the table: the line, the
// ghost ball where the cue ball first meets another, and that ball's path
// are drawn. Set the power and spin with the sliders (keys work on them, and
// on the direction) and press Shoot. With the cue ball in hand, tap where it
// goes. Each shot is played again here with the engine's own table, and
// shots that arrive while one plays (a bot's) wait their turn.
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from "react";

import { castCircle, createWorld, makeBall } from "@kefche/game-sdk";
import type { GameContext, TurnSession, TurnViewStore } from "@kefche/game-sdk/browser";
import { KIT_CSS, SeatShape, seatStyle, useTurnFeedback } from "@kefche/game-sdk/react";

import {
  BALL_R,
  HEAD,
  HEAD_X,
  MAX_POWER,
  MAX_SPIN,
  MIN_POWER,
  POCKETS,
  TABLE_L,
  TABLE_W,
  TURNS,
  canPlace,
  engine,
  groupOf,
  play,
  seatGroup,
  type Action,
  type Foul,
  type Shot,
  type State,
} from "../engine";

import type { Sounds } from "./sounds";

interface Props {
  context: GameContext;
  store: TurnViewStore<State, Action>;
  session: TurnSession<Action>;
  sounds: Sounds;
}

/** The rail round the cloth (metres), and the whole table's size. */
const RAIL = 0.12;
const FULL_L = TABLE_L + 2 * RAIL;
const FULL_W = TABLE_W + 2 * RAIL;
const PLAYBACK = 1.6;
/** The table's colours, the same in both themes, like a real one. */
const CLOTH = "#2e7d4f";
const CLOTH_LINE = "#3f9563";
const WOOD = "#6b4226";
const POCKET = "#111111";
/** The balls' colours: 1–7 and 9–15 share them; 8 is black. */
const BALL_COLORS = [
  "#f4f4f0",
  "#f2c230",
  "#2a62c9",
  "#d8402f",
  "#6b3fa0",
  "#f07f22",
  "#2c8a4b",
  "#8a2a2a",
  "#151515",
];

interface Played {
  state: State;
  frames: { n: number; x: number; y: number; down: boolean }[][] | null;
}

// A phone held upright stands the table up.
const UPRIGHT = "(orientation: portrait) and (max-width: 700px)";
const isUpright = () => window.matchMedia(UPRIGHT).matches;
function onUprightChange(callback: () => void) {
  const query = window.matchMedia(UPRIGHT);
  query.addEventListener("change", callback);
  return () => {
    query.removeEventListener("change", callback);
  };
}

const toAngle = (dx: number, dy: number) =>
  (Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 10) + TURNS) % TURNS;

export function Game({ context, store, session, sounds }: Props) {
  const { t, match } = context;
  const seats = match?.seats.length ?? 1;
  const view = useSyncExternalStore(store.subscribe, store.get);
  const [initial] = useState(() => engine.initialState(undefined, seats, context.seed));
  const current = view?.state ?? initial;
  const names = match?.names ?? [];
  const name = (seat: number) => names[seat] ?? "";
  const calm = context.settings.reducedMotion;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [aim, setAim] = useState({ angle: 0, power: 300, spin: 0 });
  const aimRef = useRef(aim);
  useEffect(() => {
    aimRef.current = aim;
  }, [aim]);
  /** Where the cue ball in hand will go (metres), once tapped; the head spot until then. */
  const [placed, setPlaced] = useState<[number, number] | null>(null);
  const placedRef = useRef(placed);
  useEffect(() => {
    placedRef.current = placed;
  }, [placed]);
  const upright = useSyncExternalStore(onUprightChange, isUpright, () => false);
  const uprightRef = useRef(upright);
  useEffect(() => {
    uprightRef.current = upright;
  }, [upright]);
  const [shown, setShown] = useState<State>(current);
  const shownRef = useRef<State>(current);
  const queueRef = useRef<Played[]>([]);
  const queuedRef = useRef(current.moves);
  const resetRef = useRef<State | null>(null);
  const [said, setSaid] = useState("");
  const human = view?.humanSeat ?? null;
  const humanRef = useRef(human);
  useEffect(() => {
    humanRef.current = human;
  }, [human]);

  // Every new shot joins the queue, played again for drawing; an undo starts over.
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
          const shot: Shot | null = last
            ? { angle: last.shot.angle, power: last.shot.power, spin: last.shot.spin }
            : null;
          queueRef.current.push({
            state: latest,
            frames: last && shot ? (play(last.before, shot, true).frames ?? null) : null,
          });
        }
      }),
    [store],
  );

  const foulText = (foul: Foul) =>
    foul === "scratch" ? t("foulScratch") : foul === "missed" ? t("foulMissed") : t("foulWrong");

  const announce = useEffectEvent((state: State) => {
    const last = state.last;
    if (!last) return;
    const balls = last.potted.filter((n) => n !== 0);
    const parts = [
      balls.length > 0
        ? t("potted", { name: name(last.seat), balls: balls.join(", ") })
        : t("nothing", { name: name(last.seat) }),
    ];
    if (last.foul) parts.push(foulText(last.foul));
    if (state.over) {
      parts.push(
        state.seats === 1
          ? state.winner === 0
            ? t("clearedIn", { shots: state.shots[0] ?? 0 })
            : t("gameOver")
          : t("wins", { name: name(state.winner ?? 0) }),
      );
    } else if (state.turn !== last.seat) parts.push(t("yourTurn", { name: name(state.turn) }));
    setSaid(parts.join(" "));
  });

  useTurnFeedback({ context, view, moves: current.moves, sounds });

  // Draws the table and plays queued shots one after another.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let started = 0;
    let item: Played | null = null;
    let sounded = 0;
    const show = (state: State) => {
      shownRef.current = state;
      setShown(state);
    };
    const css = getComputedStyle(canvas);
    const color = (n: string) => css.getPropertyValue(n).trim();
    // Metres on the cloth to the canvas, long-ways or standing up.
    const fit = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      const up = uprightRef.current;
      const s = ((up ? box.height : box.width) * dpr) / FULL_L;
      if (up) ctx.setTransform(0, s, s, 0, RAIL * s, RAIL * s);
      else ctx.setTransform(s, 0, 0, s, RAIL * s, RAIL * s);
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(canvas);

    const drawBall = (b: { n: number; x: number; y: number }) => {
      const base = BALL_COLORS[b.n > 8 ? b.n - 8 : b.n] ?? "#ffffff";
      ctx.fillStyle = b.n > 8 ? (BALL_COLORS[0] ?? "#ffffff") : base;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      if (b.n > 8) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = base;
        ctx.fillRect(b.x - BALL_R, b.y - BALL_R * 0.55, BALL_R * 2, BALL_R * 1.1);
        ctx.restore();
      }
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 0.002;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.stroke();
      if (b.n > 0) {
        // The number on a white spot, so balls never depend on colour alone.
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(b.x, b.y);
        if (uprightRef.current) ctx.transform(0, 1, 1, 0, 0, 0);
        ctx.fillStyle = "#111111";
        ctx.font = `bold ${String(BALL_R * 0.75)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(b.n), 0, BALL_R * 0.04);
        ctx.restore();
      }
    };

    const drawTable = (balls: readonly { n: number; x: number; y: number; down: boolean }[]) => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = color("--surface-2");
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.fillStyle = WOOD;
      ctx.beginPath();
      ctx.roundRect(-RAIL, -RAIL, FULL_L, FULL_W, 0.05);
      ctx.fill();
      ctx.fillStyle = CLOTH;
      ctx.fillRect(-0.04, -0.04, TABLE_L + 0.08, TABLE_W + 0.08);
      // The head string and the spots.
      ctx.strokeStyle = CLOTH_LINE;
      ctx.lineWidth = 0.004;
      ctx.beginPath();
      ctx.moveTo(HEAD_X, 0);
      ctx.lineTo(HEAD_X, TABLE_W);
      ctx.stroke();
      ctx.fillStyle = CLOTH_LINE;
      for (const [x, y] of [HEAD, [(TABLE_L * 3) / 4, TABLE_W / 2] as const]) {
        ctx.beginPath();
        ctx.arc(x, y, 0.008, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = POCKET;
      for (const [x, y, r] of POCKETS) {
        ctx.beginPath();
        ctx.arc(x, y, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
      // Diamonds on the rails.
      ctx.fillStyle = "#e8d8b0";
      for (let i = 1; i < 8; i++) {
        if (i === 4) continue;
        for (const y of [-RAIL / 2, TABLE_W + RAIL / 2]) {
          ctx.beginPath();
          ctx.arc((TABLE_L * i) / 8, y, 0.008, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let i = 1; i < 4; i++) {
        for (const x of [-RAIL / 2, TABLE_L + RAIL / 2]) {
          ctx.beginPath();
          ctx.arc(x, (TABLE_W * i) / 4, 0.008, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const b of balls) if (!b.down) drawBall(b);
    };

    // The aim: the line to where the cue ball first touches a ball (its ghost there) and that ball's path.
    const drawAim = (state: State) => {
      const seat = humanRef.current;
      const at = state.inHand
        ? (placedRef.current ?? [HEAD[0], HEAD[1]])
        : (() => {
            const cue = state.balls.find((b) => b.n === 0);
            return cue ? ([cue.x, cue.y] as [number, number]) : null;
          })();
      const balls = state.balls.map((b) =>
        b.n === 0 && at ? { ...b, x: at[0], y: at[1], down: false } : b,
      );
      drawTable(balls);
      if (seat === null || state.over || !at) return;
      const radians = ((aimRef.current.angle / 10) * Math.PI) / 180;
      const ux = Math.cos(radians);
      const uy = Math.sin(radians);
      const others = balls.filter((b) => b.n !== 0 && !b.down);
      const world = createWorld(
        others.map((b) => makeBall(b.x, b.y, BALL_R)),
        [],
      );
      const hit = castCircle(world, at[0], at[1], ux, uy, BALL_R, 3);
      const reach = hit ? hit.distance : 1.2;
      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 0.004;
      ctx.setLineDash([0.02, 0.015]);
      ctx.beginPath();
      ctx.moveTo(at[0], at[1]);
      ctx.lineTo(at[0] + ux * reach, at[1] + uy * reach);
      ctx.stroke();
      ctx.setLineDash([]);
      if (hit) {
        const gx = at[0] + ux * hit.distance;
        const gy = at[1] + uy * hit.distance;
        ctx.beginPath();
        ctx.arc(gx, gy, BALL_R, 0, Math.PI * 2);
        ctx.stroke();
        const target = others[hit.ball];
        if (target) {
          const dx = target.x - gx;
          const dy = target.y - gy;
          const d = Math.hypot(dx, dy) || 1;
          ctx.beginPath();
          ctx.moveTo(target.x, target.y);
          ctx.lineTo(target.x + (dx / d) * 0.25, target.y + (dy / d) * 0.25);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      // The cue stick behind the ball, drawn back by the power.
      const back = 0.05 + (aimRef.current.power / MAX_POWER) * 0.15;
      ctx.strokeStyle = "#d9b77a";
      ctx.lineWidth = 0.012;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(at[0] - ux * (BALL_R + back), at[1] - uy * (BALL_R + back));
      ctx.lineTo(at[0] - ux * (BALL_R + back + 0.9), at[1] - uy * (BALL_R + back + 0.9));
      ctx.stroke();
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
          sounded = 0;
          if (next.frames) sounds.play("shot");
        }
      }
      if (item?.frames) {
        const at = Math.floor(((now - started) / 1000) * 60 * (calm ? PLAYBACK * 1.5 : PLAYBACK));
        const step = item.frames[Math.min(at, item.frames.length - 1)];
        if (step) {
          drawTable(step);
          const down = step.filter((b) => b.down).length;
          if (down > sounded) {
            sounded = down;
            sounds.play("pot");
          }
        }
        if (at >= item.frames.length + 20) {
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
  }, [calm, sounds, upright]);

  const caughtUp = current.moves === shown.moves;
  const canShoot = human !== null && caughtUp && !shown.over;
  // With the cue ball in hand, it goes where it was tapped, or on the head spot.
  const cueAt = (): [number, number] | null => {
    if (!shown.inHand) {
      const cue = shown.balls.find((b) => b.n === 0);
      return cue ? [cue.x, cue.y] : null;
    }
    return placed ?? [HEAD[0], HEAD[1]];
  };
  const shoot = () => {
    if (!canShoot) return;
    const at = cueAt();
    const shot: Action =
      shown.inHand && at
        ? { ...aimRef.current, x: Math.round(at[0] * 1000), y: Math.round(at[1] * 1000) }
        : { ...aimRef.current };
    if (shown.inHand && at && !canPlace(shown, at[0], at[1])) {
      setSaid(t("cantPlace"));
      return;
    }
    setPlaced(null);
    session.act(human, shot);
  };

  // The pointer on the cloth, in metres.
  const clothPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const fx = (event.clientX - box.left) / box.width;
    const fy = (event.clientY - box.top) / box.height;
    return upright
      ? { x: fy * FULL_L - RAIL, y: fx * FULL_W - RAIL }
      : { x: fx * FULL_L - RAIL, y: fy * FULL_W - RAIL };
  };
  const pressRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const aimAt = (p: { x: number; y: number }) => {
    const at = cueAt();
    if (!at) return;
    setAim((a) => ({ ...a, angle: toAngle(p.x - at[0], p.y - at[1]) }));
  };

  const ballsDown = (seat: number) => {
    const group = seatGroup(shown, seat);
    return shown.balls
      .filter((b) => b.down && b.n !== 0 && (group === null ? false : groupOf(b.n) === group))
      .map((b) => b.n);
  };

  const groupLabel = (seat: number) => {
    if (shown.seats === 1) return t("practice");
    const group = seatGroup(shown, seat);
    return group === "solids" ? t("solids") : group === "stripes" ? t("stripes") : t("open");
  };

  const spinLabel =
    aim.spin === 0
      ? t("spinNone")
      : aim.spin > 0
        ? t("spinFollow", { n: aim.spin })
        : t("spinDraw", { n: -aim.spin });

  return (
    <div className="gbl" data-upright={upright ? "" : undefined}>
      <style>{KIT_CSS}</style>
      <style>{CSS}</style>
      <ul className="gbl-seats">
        {Array.from({ length: seats }, (_, s) => (
          <li
            key={s}
            style={seatStyle(s)}
            data-turn={!shown.over && shown.turn === s ? "" : undefined}
          >
            <span className="gbl-chip" aria-hidden="true">
              <SeatShape seat={s} />
            </span>
            <span className="gbl-name">{name(s)}</span>
            <span className="gbl-group">{groupLabel(s)}</span>
            <span className="gbl-down">{ballsDown(s).join(" ")}</span>
          </li>
        ))}
      </ul>
      <p className="gbl-turn">
        {shown.over
          ? shown.seats === 1
            ? shown.winner === 0
              ? t("clearedIn", { shots: shown.shots[0] ?? 0 })
              : t("gameOver")
            : t("wins", { name: name(shown.winner ?? 0) })
          : shown.inHand
            ? t("inHand", { name: name(shown.turn) })
            : t("toShoot", { name: name(shown.turn) })}
      </p>
      <div
        className="gbl-table-box"
        role="img"
        aria-label={t("tableLabel", {
          left: shown.balls.filter((b) => b.n !== 0 && !b.down).length,
        })}
      >
        <canvas
          ref={canvasRef}
          className="gbl-table"
          data-active={canShoot ? "" : undefined}
          onPointerMove={(event) => {
            if (!canShoot) return;
            const press = pressRef.current;
            if (event.pointerType === "mouse" && !press) {
              aimAt(clothPoint(event));
              return;
            }
            if (press) {
              const p = clothPoint(event);
              if (Math.hypot(p.x - press.x, p.y - press.y) > 0.03) press.moved = true;
              if (press.moved) aimAt(p);
            }
          }}
          onPointerDown={(event) => {
            if (!canShoot || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const p = clothPoint(event);
            pressRef.current = { ...p, moved: false };
          }}
          onPointerUp={(event) => {
            const press = pressRef.current;
            pressRef.current = null;
            if (!press || press.moved || !canShoot) return;
            const p = clothPoint(event);
            // A tap: with the cue ball in hand, it goes there; otherwise aim there.
            if (shown.inHand) {
              if (canPlace(shown, p.x, p.y)) setPlaced([p.x, p.y]);
              else setSaid(t("cantPlace"));
            } else aimAt(p);
          }}
          onPointerCancel={() => {
            pressRef.current = null;
          }}
        />
      </div>
      <div className="gbl-controls">
        <label className="gbl-slider">
          <span>
            {t("direction")} <strong>{Math.round(aim.angle / 10)}°</strong>
          </span>
          <input
            type="range"
            min={0}
            max={TURNS - 1}
            step={1}
            value={aim.angle}
            disabled={!canShoot}
            onChange={(event) => {
              setAim((a) => ({ ...a, angle: Number(event.target.value) }));
            }}
          />
        </label>
        <label className="gbl-slider">
          <span>
            {t("power")} <strong>{Math.round((aim.power / MAX_POWER) * 100)}%</strong>
          </span>
          <input
            type="range"
            min={MIN_POWER}
            max={MAX_POWER}
            step={10}
            value={aim.power}
            disabled={!canShoot}
            onChange={(event) => {
              setAim((a) => ({ ...a, power: Number(event.target.value) }));
            }}
          />
        </label>
        <label className="gbl-slider">
          <span>
            {t("spin")} <strong>{spinLabel}</strong>
          </span>
          <input
            type="range"
            min={-MAX_SPIN}
            max={MAX_SPIN}
            step={1}
            value={aim.spin}
            disabled={!canShoot}
            onChange={(event) => {
              setAim((a) => ({ ...a, spin: Number(event.target.value) }));
            }}
          />
        </label>
      </div>
      <div className="gk-bar">
        <button type="button" className="gk-btn gbl-shoot" disabled={!canShoot} onClick={shoot}>
          {t("shoot")}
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
.gbl { display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gbl-seats { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem 0.6rem; margin: 0; padding: 0; list-style: none; }
.gbl-seats li { display: flex; align-items: center; gap: 0.4rem; padding: 0.2rem 0.65rem; border-radius: 999px; background: var(--surface); }
.gbl-seats li[data-turn] { box-shadow: 0 0 0 2px var(--fill); }
.gbl-chip { display: grid; place-items: center; width: 1.3rem; height: 1.3rem; border-radius: 50%; background: var(--fill); }
.gbl-chip svg { width: 60%; height: 60%; fill: var(--ink); }
.gbl-name { max-width: 7rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.gbl-group { color: var(--muted); font-size: 0.85rem; }
.gbl-down { font-variant-numeric: tabular-nums; font-size: 0.8rem; }
.gbl-turn { margin: 0; font-weight: 600; }
.gbl-table-box { display: grid; justify-items: center; width: 100%; }
.gbl-table { direction: ltr; width: min(100%, 52rem, calc((100svh - 21rem) * ${String(FULL_L / FULL_W)})); min-width: 14rem; aspect-ratio: ${String(FULL_L)} / ${String(FULL_W)}; touch-action: none; }
.gbl[data-upright] .gbl-table { width: min(100%, calc((100svh - 21rem) * ${String(FULL_W / FULL_L)})); aspect-ratio: ${String(FULL_W)} / ${String(FULL_L)}; }
.gbl-table[data-active] { cursor: crosshair; }
.gbl-controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 0.2rem 1rem; width: min(100%, 36rem); }
.gbl-slider { display: grid; gap: 0.1rem; font-size: 0.85rem; }
.gbl-slider span { color: var(--muted); }
.gbl-slider strong { color: var(--text); font-variant-numeric: tabular-nums; }
.gbl-slider input { width: 100%; min-height: 2.75rem; accent-color: var(--brand); }
.gbl-shoot { min-width: 8rem; }
`;
