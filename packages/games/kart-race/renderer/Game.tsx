// Kart Race: the track on a Canvas, the lap, your place, the race clock and
// the item you hold above. Hold a finger (or the mouse) where you want to
// go; let go and the kart drives straight on. A quick tap, a second finger,
// Space or Enter uses the item (the arrows or WASD steer too). Against bots
// the race runs here; online the arena server runs it and this draws its
// snapshots. Two on one device: each has the half of the screen on their side.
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
  BOX_R,
  HALF_WIDTH,
  KART_R,
  LAPS,
  OIL_R,
  SIZE,
  SPARK_R,
  TICKS_PER_SECOND,
  TRACKS,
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

const BOX = "#f2b233";
const OIL = "#2b2b33";
/** Karts are drawn a little larger than they bump, to read on a phone. */
const DRAWN = 1.25;
/** The start line is black and white in either theme. */
const CHECK_DARK = "#141826";
const CHECK_LIGHT = "#ffffff";
/** A touch shorter than this, that hardly moved, is a tap (the item). */
const TAP_MS = 220;
const TAP_MOVE = 0.03;
/** A kart, nose along +x: the body and four wheels. */
const BODY = [
  [KART_R * 1.25, -0.55],
  [KART_R * 1.25, 0.55],
  [0.4, 1.05],
  [-KART_R * 1.05, 1.05],
  [-KART_R * 1.05, -1.05],
  [0.4, -1.05],
] as const;
const WHEELS = [
  [1.1, -1.35],
  [1.1, 1.35],
  [-1.3, -1.35],
  [-1.3, 1.35],
] as const;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [track] = useState(() => TRACKS[configFrom(context.match?.config).track]);
  const [hud, setHud] = useState({ lap: 1, place: 1, count: 1, item: 0, ticks: 0, go: 3 });
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const board = boardRef.current;
    if (!canvas || !board) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let last: Snapshot | null = null;
    const session = createMatchSession(context, {
      engine,
      bots,
      config: configFrom(context.match?.config),
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        const before = last;
        last = now;
        const sound = (["", "beep", "item", "use", "spin", "lap", "home"] as const)[now.h];
        if (sound) sounds.play(sound);
        const mine = session.local[0];
        const me = mine !== undefined ? now.k[mine] : undefined;
        setHud({
          lap: me ? me[4] : 1,
          place: me ? me[8] : 1,
          count: now.k.length,
          item: me ? me[5] : 0,
          ticks: now.t,
          go: now.g,
        });
        if (!before) return;
        if (now.g === 0 && before.g > 0) setSaid(t("goSaid"));
        now.k.forEach((k, seat) => {
          const was = before.k[seat];
          if (!was) return;
          if (session.local.includes(seat) && k[6] > 0 && was[6] === 0) {
            vibrate(HAPTICS.hit, context.settings.haptics);
          }
          if (k[9] === 1 && was[9] === 0) {
            setSaid(t("homeSaid", { name: names[seat] ?? "", place: k[8] }));
          } else if (seat === mine && k[4] > was[4]) {
            setSaid(t("lapSaid", { lap: k[4], laps: LAPS }));
          }
        });
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const current: Input[] = [0, 1].map(() => ({ hx: 0, hy: 0, use: 0 }));
    const pointers: ({ x: number; y: number } | null)[] = [null, null];
    const keys: { x: number; y: number }[] = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
    const touches: ({ at: number; x: number; y: number; moved: boolean } | null)[] = [null, null];
    const acting = [false, false];
    const send = (player: number, input: Input) => {
      const seat = session.local[player];
      if (seat === undefined) return;
      current[player] = input;
      session.setInput(seat, input);
    };
    const kartOf = (player: number) => {
      const seat = session.local[player];
      return seat !== undefined ? last?.k[seat] : undefined;
    };
    // Towards the finger; else the keys; else straight on.
    const headingOf = (player: number): { hx: number; hy: number } => {
      const pointer = pointers[player];
      const kart = kartOf(player);
      if (pointer && kart) {
        const dx = pointer.x - kart[0];
        const dy = pointer.y - kart[1];
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > KART_R * 1.5) return { hx: dx / d, hy: dy / d };
        return { hx: 0, hy: 0 };
      }
      const key = keys[player] ?? { x: 0, y: 0 };
      return { hx: key.x, hy: key.y };
    };
    const spendItem = (player: number) => {
      const now = current[player];
      if (now) send(player, { ...now, use: (now.use + 1) & 255 });
    };
    const controls = createSplitControls({
      board,
      players: people,
      split: "sides",
      onChange: (player, control: PlayerControl) => {
        const touch = touches[player];
        if (control.pointer) {
          if (!touch) {
            touches[player] = {
              at: performance.now(),
              x: control.pointer.x,
              y: control.pointer.y,
              moved: false,
            };
          } else if (
            Math.abs(control.pointer.x - touch.x) + Math.abs(control.pointer.y - touch.y) >
            TAP_MOVE
          ) {
            touch.moved = true;
          }
        }
        pointers[player] = control.pointer
          ? { x: control.pointer.x * SIZE, y: control.pointer.y * SIZE }
          : null;
        const diagonal = control.x !== 0 && control.y !== 0 ? Math.SQRT1_2 : 1;
        keys[player] = { x: control.x * diagonal, y: control.y * diagonal };
        send(player, { ...headingOf(player), use: current[player]?.use ?? 0 });
        // A quick tap uses the item.
        if (!control.pointer && touch) {
          touches[player] = null;
          if (!touch.moved && performance.now() - touch.at < TAP_MS) spendItem(player);
        }
        if (control.action && !acting[player]) spendItem(player);
        acting[player] = control.action;
      },
    });

    const read = () => {
      const css = getComputedStyle(board);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        grass: c("--surface-2"),
        road: c("--surface"),
        edge: c("--border-strong"),
        line: c("--border"),
        ink: c("--card-ink"),
        mine: c("--brand"),
        seats: Array.from({ length: 8 }, (_, i) => c(`--player-${String(i + 1)}`)),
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

    const road = new Path2D();
    track.points.forEach(([x, y], i) => {
      if (i === 0) road.moveTo(x, y);
      else road.lineTo(x, y);
    });
    road.closePath();
    const shape = (points: readonly (readonly [number, number])[]) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    let frame = 0;
    let lastSteer = 0;
    const draw = (time: number) => {
      // A held finger keeps steering as the kart moves.
      if (time - lastSteer > 80) {
        lastSteer = time;
        pointers.forEach((p, player) => {
          const now = current[player];
          if (p && now) send(player, { ...now, ...headingOf(player) });
        });
      }
      const f = session.frame();
      const k = canvas.width / SIZE;
      const base = () => {
        ctx.setTransform(k, 0, 0, canvas.height / SIZE, 0, 0);
      };
      base();
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors.grass;
      ctx.fillRect(0, 0, SIZE, SIZE);
      // The road: its edge, the tarmac, the middle line.
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = colors.edge;
      ctx.lineWidth = HALF_WIDTH * 2 + 1.2;
      ctx.stroke(road);
      ctx.strokeStyle = colors.road;
      ctx.lineWidth = HALF_WIDTH * 2;
      ctx.stroke(road);
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 0.4;
      ctx.setLineDash([2, 2]);
      ctx.stroke(road);
      ctx.setLineDash([]);
      // The start line: checks across the road.
      const [sx, sy] = track.points[0] ?? [50, 50];
      const [tx, ty] = track.tangents[0] ?? [1, 0];
      ctx.transform(tx, ty, -ty, tx, sx, sy);
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = (i + j) % 2 === 0 ? CHECK_DARK : CHECK_LIGHT;
          ctx.fillRect(j * 1.5 - 1.5, -HALF_WIDTH + i * 1.5, 1.5, 1.5);
        }
      }
      base();
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // Item boxes still there.
        track.boxes.forEach(([x, y], i) => {
          if ((b.x & (1 << i)) === 0) return;
          ctx.fillStyle = BOX;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.3;
          ctx.beginPath();
          ctx.roundRect(x - BOX_R, y - BOX_R, BOX_R * 2, BOX_R * 2, 0.4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = colors.ink;
          ctx.fillRect(x - 0.25, y - 0.8, 0.5, 0.9);
          ctx.fillRect(x - 0.25, y + 0.4, 0.5, 0.45);
        });
        ctx.fillStyle = OIL;
        ctx.globalAlpha = 0.75;
        for (const [x, y] of b.o) {
          ctx.beginPath();
          ctx.ellipse(x, y, OIL_R, OIL_R * 0.75, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = BOX;
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 0.15;
        for (const [x, y] of b.s) {
          ctx.beginPath();
          ctx.arc(x, y, SPARK_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        b.k.forEach(([x, y, fx, fy, , , spin, boost], seat) => {
          const from = a.k[seat];
          const px = from ? from[0] + (x - from[0]) * alpha : x;
          const py = from ? from[1] + (y - from[1]) * alpha : y;
          // A spinning kart turns round on the spot.
          const turn = spin * 0.42;
          const c = Math.cos(turn);
          const s = Math.sin(turn);
          const rx = fx * c - fy * s;
          const ry = fx * s + fy * c;
          if (session.local.includes(seat)) {
            ctx.strokeStyle = colors.mine;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.arc(px, py, KART_R * DRAWN + 1, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.transform(rx * DRAWN, ry * DRAWN, -ry * DRAWN, rx * DRAWN, px, py);
          if (boost > 0) {
            ctx.fillStyle = BOX;
            ctx.beginPath();
            ctx.moveTo(-KART_R * 1.05, -0.6);
            ctx.lineTo(-KART_R * 1.05 - 1.4 - (boost % 4) * 0.3, 0);
            ctx.lineTo(-KART_R * 1.05, 0.6);
            ctx.fill();
          }
          ctx.fillStyle = colors.ink;
          for (const [wx, wy] of WHEELS) ctx.fillRect(wx - 0.5, wy - 0.3, 1, 0.6);
          ctx.fillStyle = colors.seats[seat] ?? colors.ink;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.3;
          shape(BODY);
          ctx.fillStyle = colors.ink;
          ctx.beginPath();
          ctx.arc(-0.2, 0, 0.55, 0, Math.PI * 2);
          ctx.fill();
          base();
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
  }, [context, handle, sounds, t, names, track]);

  const seconds = hud.ticks / TICKS_PER_SECOND;
  const clock = `${String(Math.floor(seconds / 60))}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;
  const item = [t("itemNone"), t("itemBoost"), t("itemOil"), t("itemSpark")][hud.item] ?? "";
  return (
    <div className="gkr">
      <style>{CSS}</style>
      <p className="gkr-hud" aria-hidden="true">
        <strong>{t("lapShown", { lap: hud.lap, laps: LAPS })}</strong>
        <span>{t("placeShown", { place: hud.place, count: hud.count })}</span>
        <span className="gkr-time">{clock}</span>
        <span className="gkr-item" data-on={hud.item > 0 ? "" : undefined}>
          {item}
        </span>
      </p>
      <div
        ref={boardRef}
        className="gkr-track"
        role="img"
        aria-label={t("trackLabel", {
          lap: hud.lap,
          laps: LAPS,
          place: hud.place,
          count: hud.count,
          item,
        })}
      >
        <canvas ref={canvasRef} />
        {hud.go > 0 ? (
          <span className="gkr-go" aria-hidden="true">
            {hud.go}
          </span>
        ) : null}
      </div>
      <p className="gkr-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gkr- prefix; the track reads the same in every language.
const CSS = `
.gkr { --gkr-w: min(100%, 36rem, calc(100dvh - var(--gk-chrome, 15.5rem))); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gkr-hud { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; column-gap: 1rem; width: var(--gkr-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gkr-hud strong { color: var(--text); font-size: 1.3rem; }
.gkr-item { padding: 0 0.5rem; border-radius: 999px; border: 1px solid var(--border); }
.gkr-item[data-on] { color: var(--text); border-color: var(--border-strong); }
.gkr-track { position: relative; direction: ltr; width: var(--gkr-w); aspect-ratio: 1; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gkr-track canvas { display: block; width: 100%; height: 100%; }
.gkr-go { position: absolute; inset: 0; display: grid; place-items: center; font-size: 5rem; font-weight: 800; color: var(--text); text-shadow: 0 0 0.5rem var(--surface); pointer-events: none; }
.gkr-hint { width: var(--gkr-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
