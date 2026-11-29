// Bumper Cars: the round platform on a Canvas, the clock and how many cars
// are still on above. Hold a finger (or the mouse) where you want to drive;
// a quick tap, a second finger, Space or Enter boosts (the arrows or WASD
// drive too). Against bots the match runs here; online the arena server
// runs it and this draws its snapshots. Two on one device: each has the half
// of the screen on their side.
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

import { CAR_R, CENTRE, SIZE, bots, engine, type Input, type Snapshot } from "../engine";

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

const RIM = "#f2b233";
/** A touch shorter than this, that hardly moved, is a tap (a boost). */
const TAP_MS = 220;
const TAP_MOVE = 0.03;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rinkRef = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState({ left: 150, on: 0, ready: true });
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const rink = rinkRef.current;
    if (!canvas || !rink) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let last: Snapshot | null = null;
    const session = createMatchSession(context, {
      engine,
      bots,
      config: undefined,
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        const before = last;
        last = now;
        const sound = (["", "bump", "boost", "out"] as const)[now.h];
        if (sound) sounds.play(sound);
        const mine = session.local[0];
        const me = mine !== undefined ? now.c[mine] : undefined;
        setHud({
          left: now.t,
          on: now.c.filter((c) => c[4] === 0).length,
          ready: !me || me[5] === 0,
        });
        if (!before) return;
        now.c.forEach((c, seat) => {
          if (c[4] === 1 && before.c[seat]?.[4] === 0) {
            setSaid(t("outSaid", { name: names[seat] ?? "" }));
            if (seat === mine) vibrate(HAPTICS.hit, context.settings.haptics);
          }
        });
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const current: Input[] = [0, 1].map(() => ({ x: 0, y: 0, boost: 0 }));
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
    // Towards the finger from the car, full speed beyond a car's length.
    const steerOf = (player: number): { x: number; y: number } => {
      const pointer = pointers[player];
      const seat = session.local[player];
      const car = seat !== undefined ? last?.c[seat] : undefined;
      if (pointer && car) {
        const dx = pointer.x - car[0];
        const dy = pointer.y - car[1];
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const k = Math.min(1, d / (CAR_R * 3)) / d;
        return { x: dx * k, y: dy * k };
      }
      return keys[player] ?? { x: 0, y: 0 };
    };
    const boost = (player: number) => {
      const now = current[player];
      if (now) send(player, { ...now, boost: (now.boost + 1) & 255 });
    };
    const controls = createSplitControls({
      board: rink,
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
        send(player, { ...steerOf(player), boost: current[player]?.boost ?? 0 });
        if (!control.pointer && touch) {
          touches[player] = null;
          if (!touch.moved && performance.now() - touch.at < TAP_MS) boost(player);
        }
        if (control.action && !acting[player]) boost(player);
        acting[player] = control.action;
      },
    });

    const read = () => {
      const css = getComputedStyle(rink);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        back: c("--surface"),
        floor: c("--surface-2"),
        line: c("--border-strong"),
        ink: c("--card-ink"),
        eye: c("--card-face"),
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

    let frame = 0;
    let lastSteer = 0;
    const draw = (time: number) => {
      // A held finger keeps steering from where the car is now.
      if (time - lastSteer > 80) {
        lastSteer = time;
        pointers.forEach((p, player) => {
          if (p) send(player, { ...steerOf(player), boost: current[player]?.boost ?? 0 });
        });
      }
      const f = session.frame();
      ctx.setTransform(canvas.width / SIZE, 0, 0, canvas.height / SIZE, 0, 0);
      ctx.fillStyle = colors.back;
      ctx.fillRect(0, 0, SIZE, SIZE);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        const r = a.r + (b.r - a.r) * alpha;
        ctx.fillStyle = colors.floor;
        ctx.beginPath();
        ctx.arc(CENTRE, CENTRE, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = RIM;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        b.c.forEach(([x, y, vx, vy, out, , boosted], seat) => {
          if (out) return;
          const from = a.c[seat];
          const px = from ? from[0] + (x - from[0]) * alpha : x;
          const py = from ? from[1] + (y - from[1]) * alpha : y;
          // A boost glows behind the car.
          if (boosted < 15) {
            ctx.fillStyle = RIM;
            ctx.globalAlpha = 1 - boosted / 15;
            ctx.beginPath();
            ctx.arc(px, py, CAR_R * 1.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          ctx.fillStyle = colors.seats[seat] ?? colors.ink;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.4;
          ctx.beginPath();
          ctx.arc(px, py, CAR_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // A bumper ring, and a mark the way it's going.
          ctx.strokeStyle = colors.eye;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.arc(px, py, CAR_R * 0.62, 0, Math.PI * 2);
          ctx.stroke();
          const sp = Math.sqrt(vx * vx + vy * vy);
          if (sp > 1) {
            ctx.fillStyle = colors.eye;
            ctx.beginPath();
            ctx.arc(
              px + (vx / sp) * CAR_R * 0.62,
              py + (vy / sp) * CAR_R * 0.62,
              0.55,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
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
  }, [context, handle, sounds, t, names]);

  const clock = `${String(Math.floor(hud.left / 60))}:${String(hud.left % 60).padStart(2, "0")}`;
  return (
    <div className="gbc">
      <style>{CSS}</style>
      <p className="gbc-hud" aria-hidden="true">
        <strong>{clock}</strong>
        <span>{t("onShown", { count: hud.on })}</span>
        <span className={hud.ready ? "gbc-ready" : "gbc-wait"}>{t("boostShown")}</span>
      </p>
      <div
        ref={rinkRef}
        className="gbc-rink"
        role="img"
        aria-label={t("rinkLabel", { time: clock, count: hud.on })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gbc-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gbc- prefix; the rink reads the same in every language.
const CSS = `
.gbc { --gbc-w: min(100%, 36rem, calc(100dvh - var(--gk-chrome, 15.5rem))); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gbc-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--gbc-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gbc-hud strong { color: var(--text); font-size: 1.3rem; }
.gbc-ready { color: var(--text); font-weight: 600; }
.gbc-wait { color: var(--text-muted); }
.gbc-rink { direction: ltr; width: var(--gbc-w); aspect-ratio: 1; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gbc-rink canvas { display: block; width: 100%; height: 100%; }
.gbc-hint { width: var(--gbc-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
