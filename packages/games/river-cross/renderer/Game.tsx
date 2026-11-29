// River Cross: the lanes on a Canvas, standing up, the level, lives and
// score above. A tap hops forward, a swipe hops its way, and each press of
// an arrow (or WASD) is a hop. Alone or with bots the match runs here;
// online the arena server runs it and this draws its snapshots. Two on one
// device: each taps and swipes in the half of the screen on their side.
import { useEffect, useRef, useState } from "react";

import {
  createMatchSession,
  createSplitControls,
  HAPTICS,
  vibrate,
  type GameContext,
  type MatchSession,
  type PlayerControl,
} from "@kefche/game-sdk/browser";

import {
  BAYS,
  CELL,
  COLS,
  HEIGHT,
  RIVER,
  RIVER_END,
  ROAD,
  ROAD_FIRST,
  ROAD_LAST,
  START,
  WIDTH,
  bots,
  configFrom,
  engine,
  type Input,
  type Snapshot,
} from "../engine";

import type { Sounds } from "./sounds";

/** How the player's pause reaches the match: the game hands over its session. */
export interface GameHandle {
  attach(session: MatchSession<Input, Snapshot> | null): void;
}

interface Props {
  context: GameContext;
  handle: GameHandle;
  sounds: Sounds;
}

const GRASS = "#7cc47f";
const GRASS_DARK = "#5aa55e";
const WATER = "#4f8fd6";
const ROAD_GREY = "#5b5f6b";
const LOG = "#9a6b3f";
const LOG_EDGE = "#6e4a29";
const MARK = "rgba(255, 255, 255, 0.55)";
/** The cars' colours, lane by lane, from the category palette. */
const CAR_TOKENS = ["--cat-party", "--cat-arcade", "--cat-speed", "--cat-word", "--cat-board"];
/** A swipe shorter than this (a fraction of the screen) is a tap: a hop forward. */
const SWIPE = 0.04;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const riverRef = useRef<HTMLDivElement>(null);
  const levels = configFrom(context.match?.config).levels;
  const [hud, setHud] = useState({ level: 1, lives: 3, score: 0 });
  const [said, setSaid] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const river = riverRef.current;
    if (!canvas || !river) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let last: { level: number; lives: number; score: number } | null = null;
    const session = createMatchSession(context, {
      engine,
      bots,
      config: configFrom(context.match?.config),
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        const sound = (["", "hop", "splash", "crash", "bay", "level"] as const)[now.h];
        if (sound) sounds.play(sound);
        if (now.h === 2 || now.h === 3) vibrate(HAPTICS.hit, context.settings.haptics);
        if (now.l === last?.level && now.v === last.lives && now.s === last.score) return;
        if (last && now.l !== last.level) setSaid(t("levelSaid", { level: now.l, levels }));
        else if (last && now.v < last.lives) setSaid(t("livesSaid", { lives: now.v }));
        last = { level: now.l, lives: now.v, score: now.s };
        setHud(last);
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    // Each hop is a new number; a touch's start, and the keys last seen.
    const count = [0, 0];
    const touches: ({ x: number; y: number; ex: number; ey: number } | null)[] = [null, null];
    const keys = ["", ""];
    const hop = (player: number, dir: number) => {
      const seat = session.local[player];
      if (seat === undefined) return;
      count[player] = ((count[player] ?? 0) + 1) & 63;
      session.setInput(seat, { n: count[player] ?? 0, dir });
    };
    const controls = createSplitControls({
      board: river,
      players: people,
      split: "sides",
      onChange: (player, control: PlayerControl) => {
        const touch = touches[player];
        if (control.pointer) {
          if (touch) {
            touch.ex = control.pointer.x;
            touch.ey = control.pointer.y;
          } else {
            touches[player] = {
              x: control.pointer.x,
              y: control.pointer.y,
              ex: control.pointer.x,
              ey: control.pointer.y,
            };
          }
        } else if (touch) {
          // A swipe hops its way; a tap hops forward.
          touches[player] = null;
          const dx = touch.ex - touch.x;
          const dy = touch.ey - touch.y;
          if (Math.abs(dx) < SWIPE && Math.abs(dy) < SWIPE) hop(player, 0);
          else if (Math.abs(dx) > Math.abs(dy)) hop(player, dx > 0 ? 1 : 3);
          else hop(player, dy > 0 ? 2 : 0);
        }
        // Each new press of a direction key is a hop.
        const pressed = `${String(control.x)},${String(control.y)}`;
        if (pressed !== keys[player]) {
          keys[player] = pressed;
          if (control.y < 0) hop(player, 0);
          else if (control.y > 0) hop(player, 2);
          else if (control.x > 0) hop(player, 1);
          else if (control.x < 0) hop(player, 3);
        }
      },
    });

    const read = () => {
      const css = getComputedStyle(river);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        cars: CAR_TOKENS.map(c),
        seats: [c("--player-1"), c("--player-2"), c("--player-3"), c("--player-4")],
        eye: c("--card-face"),
        pupil: c("--card-ink"),
        ink: c("--card-ink"),
      };
    };
    let colors = read();
    const fit = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(canvas);

    // A round hopper with two eyes.
    const hopper = (x: number, y: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.arc(x, y, CELL * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const ex of [-0.9, 0.9]) {
        ctx.fillStyle = colors.eye;
        ctx.beginPath();
        ctx.arc(x + ex, y - 0.7, 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = colors.pupil;
        ctx.beginPath();
        ctx.arc(x + ex, y - 0.9, 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    let frame = 0;
    const draw = () => {
      const f = session.frame();
      ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
      // The ground: the far bank with its bays, the river, the middle bank, the road, the start.
      ctx.fillStyle = GRASS_DARK;
      ctx.fillRect(0, 0, WIDTH, CELL);
      ctx.fillStyle = WATER;
      ctx.fillRect(0, CELL, WIDTH, RIVER.length * CELL);
      ctx.fillStyle = GRASS;
      ctx.fillRect(0, (RIVER.length + 1) * CELL, WIDTH, CELL);
      ctx.fillStyle = ROAD_GREY;
      ctx.fillRect(0, ROAD_FIRST * CELL, WIDTH, ROAD.length * CELL);
      ctx.fillStyle = GRASS;
      ctx.fillRect(0, START * CELL, WIDTH, CELL);
      ctx.strokeStyle = MARK;
      ctx.lineWidth = 0.35;
      ctx.setLineDash([2, 2]);
      for (let r = ROAD_FIRST + 1; r <= ROAD_LAST; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(WIDTH, r * CELL);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // Bays: water pockets in the far bank, a hopper sitting in each full one.
        BAYS.forEach((col, i) => {
          ctx.fillStyle = WATER;
          ctx.fillRect(col * CELL + 0.6, 0.8, CELL - 1.2, CELL - 0.8);
          if (b.b[i] === "1") hopper(col * CELL + CELL / 2, CELL / 2, colors.eye);
        });
        // Logs and cars, between snapshots (they wrap round, so a jump isn't blended).
        b.n.forEach(([row, w, xs], laneIndex) => {
          const before = a.n[laneIndex]?.[2];
          const river = row <= RIVER_END;
          xs.forEach((x, k) => {
            const from = before?.[k] ?? x;
            const at = Math.abs(x - from) > 10 ? x : from + (x - from) * alpha;
            const y = row * CELL;
            if (river) {
              ctx.fillStyle = LOG;
              ctx.beginPath();
              ctx.roundRect(at, y + 0.9, w, CELL - 1.8, 1.6);
              ctx.fill();
              ctx.strokeStyle = LOG_EDGE;
              ctx.lineWidth = 0.3;
              ctx.stroke();
            } else {
              ctx.fillStyle = colors.cars[laneIndex % colors.cars.length] ?? colors.ink;
              ctx.beginPath();
              ctx.roundRect(at, y + 1.2, w, CELL - 2.4, 1);
              ctx.fill();
              ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
              ctx.fillRect(at + w * 0.25, y + 1.8, w * 0.5, 1);
            }
          });
        });
        // Players, hopping between their last two places.
        b.p.forEach(([x, row, down], seat) => {
          if (down > 0) return;
          const from = a.p[seat];
          const jumped = !from || Math.abs(from[1] - row) > 1 || Math.abs(from[0] - x) > CELL * 1.5;
          const px = !from || jumped ? x : from[0] + (x - from[0]) * alpha;
          const py = (!from || jumped ? row : from[1] + (row - from[1]) * alpha) * CELL + CELL / 2;
          hopper(px, py, colors.seats[seat] ?? colors.eye);
        });
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const recolor = () => {
      colors = read();
    };
    const theme = new MutationObserver(recolor);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    scheme.addEventListener("change", recolor);
    session.start();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      session.dispose();
      handle.attach(null);
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [context, handle, sounds, t, levels]);

  return (
    <div className="grc">
      <style>{CSS}</style>
      <p className="grc-hud" aria-hidden="true">
        <span>{t("levelShown", { level: hud.level, levels })}</span>
        <span>{t("livesShown", { lives: hud.lives })}</span>
        <strong>{hud.score.toLocaleString(context.locale)}</strong>
      </p>
      <div
        ref={riverRef}
        className="grc-river"
        role="img"
        aria-label={t("riverLabel", {
          level: hud.level,
          levels,
          lives: hud.lives,
          score: hud.score,
        })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="grc-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the grc- prefix; the lanes read the same in every language.
const CSS = `
.grc { --grc-w: min(100%, 30rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(COLS / 13)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.grc-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--grc-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.grc-hud strong { color: var(--text); font-size: 1.3rem; }
.grc-river { direction: ltr; width: var(--grc-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.grc-river canvas { display: block; width: 100%; height: 100%; }
.grc-hint { width: var(--grc-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
