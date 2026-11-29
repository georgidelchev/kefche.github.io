// Floor Is Lava: the floor over the lava on a Canvas, the clock and how many
// are still standing above. Hold a finger (or the mouse) where you want to
// run; a quick tap, a second finger, Space or Enter jumps (the arrows or
// WASD run too). Against bots the match runs here; online the arena server
// runs it and this draws its snapshots, with your own player drawn where
// your finger takes it straight away. Two on one device: each has the half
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

import {
  COLS,
  JUMP_TICKS,
  PLAYER_R,
  ROWS,
  RUN,
  SIZE,
  TILE,
  bots,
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

const LAVA = "#e8501f";
const LAVA_GLOW = "#ffad3a";
const STONE = "#d9d2c3";
const STONE_EDGE = "#a79d8a";
const CRACK = "#6e6453";
/** A touch shorter than this, that hardly moved, is a tap (a jump). */
const TAP_MS = 220;
const TAP_MOVE = 0.03;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState({ left: 150, standing: 0 });
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const floor = floorRef.current;
    if (!canvas || !floor) return;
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
        if (now.h === 1) sounds.play("jump");
        else if (now.h === 3) sounds.play("fall");
        setHud({ left: now.t, standing: now.p.filter((p) => p[3] === 0).length });
        if (!before) return;
        now.p.forEach((p, seat) => {
          if (p[3] === 1 && before.p[seat]?.[3] === 0) {
            setSaid(t("fallSaid", { name: names[seat] ?? "" }));
            if (seat === session.local[0]) vibrate(HAPTICS.hit, context.settings.haptics);
          }
        });
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const current: Input[] = [0, 1].map(() => ({ target: null, dx: 0, dy: 0, jump: 0 }));
    const touches: ({ at: number; x: number; y: number; moved: boolean } | null)[] = [null, null];
    const acting = [false, false];
    const predicted = { x: null as number | null, y: 0 };
    const send = (player: number, input: Input) => {
      const seat = session.local[player];
      if (seat === undefined) return;
      current[player] = input;
      session.setInput(seat, input);
    };
    const jump = (player: number) => {
      const now = current[player];
      if (now) send(player, { ...now, jump: (now.jump + 1) & 255 });
    };
    const controls = createSplitControls({
      board: floor,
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
        const target = control.pointer
          ? { x: control.pointer.x * SIZE, y: control.pointer.y * SIZE }
          : null;
        send(player, {
          target,
          dx: control.x,
          dy: control.y,
          jump: current[player]?.jump ?? 0,
        });
        if (!control.pointer && touch) {
          touches[player] = null;
          if (!touch.moved && performance.now() - touch.at < TAP_MS) jump(player);
        }
        if (control.action && !acting[player]) jump(player);
        acting[player] = control.action;
      },
    });

    const read = () => {
      const css = getComputedStyle(floor);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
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
    let lastTime = performance.now();
    const draw = (time: number) => {
      const dt = Math.min(0.1, (time - lastTime) / 1000);
      lastTime = time;
      const f = session.frame();
      ctx.setTransform(canvas.width / SIZE, 0, 0, canvas.height / SIZE, 0, 0);
      // The lava, glowing a little.
      ctx.fillStyle = LAVA;
      ctx.fillRect(0, 0, SIZE, SIZE);
      const glow = 0.5 + 0.5 * Math.sin(time / 600);
      ctx.fillStyle = LAVA_GLOW;
      ctx.globalAlpha = 0.25 + glow * 0.2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(((i * 37) % SIZE) + 4, ((i * 23) % SIZE) + 6, 4 + ((i * 7) % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (f) {
        const { previous: a, current: b, alpha } = f;
        for (let k = 0; k < COLS * ROWS; k++) {
          const ch = b.g[k];
          if (ch === "x" || ch === undefined) continue;
          const x = (k % COLS) * TILE;
          const y = Math.floor(k / COLS) * TILE;
          const stage = ch === "0" ? 0 : Number(ch);
          // A cracking tile shrinks and reddens as it goes.
          const inset = 0.25 + stage * 0.12;
          ctx.fillStyle = STONE;
          ctx.globalAlpha = 1 - stage * 0.05;
          ctx.fillRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = STONE_EDGE;
          ctx.lineWidth = 0.15;
          ctx.strokeRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
          if (stage > 0) {
            ctx.strokeStyle = CRACK;
            ctx.lineWidth = 0.18;
            ctx.beginPath();
            ctx.moveTo(x + TILE * 0.3, y + inset);
            ctx.lineTo(x + TILE * 0.5, y + TILE * 0.5);
            ctx.lineTo(x + TILE * 0.35, y + TILE - inset);
            if (stage > 4) {
              ctx.moveTo(x + TILE * 0.5, y + TILE * 0.5);
              ctx.lineTo(x + TILE - inset, y + TILE * 0.6);
            }
            ctx.stroke();
          }
        }
        b.p.forEach(([x, y, air, out], seat) => {
          if (out) return;
          const from = a.p[seat];
          let px = from ? from[0] + (x - from[0]) * alpha : x;
          let py = from ? from[1] + (y - from[1]) * alpha : y;
          // Online, your own player runs as you do, not a round trip later.
          if (session.online && session.local[0] === seat) {
            const target = current[0]?.target ?? null;
            if (predicted.x === null || Math.abs(predicted.x - x) + Math.abs(predicted.y - y) > 6) {
              predicted.x = x;
              predicted.y = y;
            }
            if (target) {
              const wx = target.x - predicted.x;
              const wy = target.y - predicted.y;
              const len = Math.sqrt(wx * wx + wy * wy) || 1;
              const step = Math.min(len, (air > 0 ? RUN * 1.4 : RUN) * dt);
              predicted.x += (wx / len) * step;
              predicted.y += (wy / len) * step;
            } else {
              predicted.x = x;
              predicted.y = y;
            }
            px = predicted.x;
            py = predicted.y;
          }
          // In the air: a shadow below, the player a little above and bigger.
          const lift = air > 0 ? Math.sin((air / JUMP_TICKS) * Math.PI) : 0;
          if (lift > 0) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
            ctx.beginPath();
            ctx.ellipse(px, py + 0.6, PLAYER_R, PLAYER_R * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          const r = PLAYER_R * (1 + lift * 0.3);
          const cy = py - lift * 1.6;
          ctx.fillStyle = colors.seats[seat] ?? colors.eye;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.25;
          ctx.beginPath();
          ctx.arc(px, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = colors.eye;
          for (const ex of [-0.5, 0.5]) {
            ctx.beginPath();
            ctx.arc(px + ex, cy - 0.3, 0.32, 0, Math.PI * 2);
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
    <div className="gfl">
      <style>{CSS}</style>
      <p className="gfl-hud" aria-hidden="true">
        <strong>{clock}</strong>
        <span>{t("standingShown", { count: hud.standing })}</span>
      </p>
      <div
        ref={floorRef}
        className="gfl-floor"
        role="img"
        aria-label={t("floorLabel", { time: clock, count: hud.standing })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gfl-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gfl- prefix; the floor reads the same in every language.
const CSS = `
.gfl { --gfl-w: min(100%, 36rem, calc(100dvh - var(--gk-chrome, 15.5rem))); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gfl-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--gfl-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gfl-hud strong { color: var(--text); font-size: 1.3rem; }
.gfl-floor { direction: ltr; width: var(--gfl-w); aspect-ratio: 1; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gfl-floor canvas { display: block; width: 100%; height: 100%; }
.gfl-hint { width: var(--gfl-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
