// Brick Breaker: the wall of bricks on a Canvas, standing up, with the level,
// lives and score above. A paddle follows the finger (or the mouse, or the
// keys) within its lane; a touch, a click, Space, Enter or Up sends a held
// ball. Alone or with a bot partner the match runs here; online the arena
// server runs it and this draws its snapshots, with your own paddle drawn
// where your finger is straight away. Two on one device: each has the half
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
  BALL_R,
  BRICK_H,
  BRICK_W,
  COLS,
  HEIGHT,
  PADDLE_H,
  PADDLE_Y,
  POWER_R,
  WIDTH,
  bots,
  brickX,
  brickY,
  configFrom,
  engine,
  lane,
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

/** Row colours, top to bottom, from the category palette. */
const ROW_TOKENS = [
  "--cat-party",
  "--cat-arcade",
  "--cat-speed",
  "--cat-word",
  "--cat-sports",
  "--cat-logic",
  "--cat-board",
  "--cat-strategy",
];

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const levels = configFrom(context.match?.config).levels;
  const [hud, setHud] = useState({ level: 1, lives: 3, score: 0 });
  const [said, setSaid] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const wall = wallRef.current;
    if (!canvas || !wall) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let last = { level: 1, lives: 3, score: 0 };
    const session = createMatchSession(context, {
      engine,
      bots,
      config: configFrom(context.match?.config),
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        const sound = ["", "paddle", "brick", "steel", "wall", "power", "lost", "level"][now.h];
        if (sound) sounds.play(sound as Parameters<typeof sounds.play>[0]);
        if (now.h === 6) vibrate(HAPTICS.hit, context.settings.haptics);
        if (now.l === last.level && now.v === last.lives && now.s === last.score) return;
        if (now.l !== last.level) setSaid(t("levelSaid", { level: now.l, levels }));
        else if (now.v < last.lives) setSaid(t("livesSaid", { lives: now.v }));
        last = { level: now.l, lives: now.v, score: now.s };
        setHud(last);
      },
    });
    handle.attach(session);

    const seats = Math.max(1, context.match?.seats.length ?? 1);
    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    // Your own paddle online, drawn where your finger (or keys) put it.
    const predicted = { x: null as number | null, dx: 0 };
    const controls = createSplitControls({
      board: wall,
      players: people,
      split: "sides",
      onChange: (player, control: PlayerControl) => {
        const seat = session.local[player];
        if (seat === undefined) return;
        const target = control.pointer ? control.pointer.x * WIDTH : null;
        const input: Input = {
          target,
          dx: control.x,
          // A touch or click (or the keys) sends a held ball.
          launch: control.pointer !== null || control.action || control.y < 0,
        };
        session.setInput(seat, input);
        if (player === 0) {
          predicted.x = target;
          predicted.dx = control.x;
        }
      },
    });

    const read = () => {
      const css = getComputedStyle(wall);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        back: c("--surface-2"),
        line: c("--border-strong"),
        text: c("--text"),
        muted: c("--text-muted"),
        ball: c("--text"),
        steel: c("--border-strong"),
        rows: ROW_TOKENS.map(c),
        seats: [c("--player-1"), c("--player-2")],
        ring: c("--surface"),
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

    // A power-up's mark: wider (arrows), three balls, slow (bars), a life (a heart).
    const mark = (x: number, y: number, power: number) => {
      ctx.fillStyle = colors.ring;
      ctx.strokeStyle = colors.ring;
      ctx.lineWidth = 0.35;
      if (power === 0) {
        ctx.beginPath();
        ctx.moveTo(x - 0.9, y);
        ctx.lineTo(x - 0.3, y - 0.5);
        ctx.lineTo(x - 0.3, y + 0.5);
        ctx.closePath();
        ctx.moveTo(x + 0.9, y);
        ctx.lineTo(x + 0.3, y - 0.5);
        ctx.lineTo(x + 0.3, y + 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (power === 1) {
        for (const dx of [-0.6, 0, 0.6]) {
          ctx.beginPath();
          ctx.arc(x + dx, y, 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (power === 2) {
        ctx.fillRect(x - 0.55, y - 0.55, 0.35, 1.1);
        ctx.fillRect(x + 0.2, y - 0.55, 0.35, 1.1);
      } else {
        ctx.beginPath();
        ctx.arc(x - 0.32, y - 0.15, 0.36, Math.PI, 0);
        ctx.arc(x + 0.32, y - 0.15, 0.36, Math.PI, 0);
        ctx.lineTo(x, y + 0.65);
        ctx.closePath();
        ctx.fill();
      }
    };
    const POWER_COLORS = ["--cat-sports", "--cat-arcade", "--cat-logic", "--cat-party"];
    let frame = 0;
    let lastTime = performance.now();
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    const draw = (time: number) => {
      const dt = Math.min(0.1, (time - lastTime) / 1000);
      lastTime = time;
      const f = session.frame();
      ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
      ctx.fillStyle = colors.back;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      if (seats > 1) {
        // The lanes' meeting point, under the paddles.
        ctx.strokeStyle = colors.line;
        ctx.lineWidth = 0.2;
        ctx.setLineDash([0.8, 0.8]);
        ctx.beginPath();
        ctx.moveTo(WIDTH / 2, PADDLE_Y - 6);
        ctx.lineTo(WIDTH / 2, HEIGHT);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // Bricks.
        for (let i = 0; i < b.k.length; i++) {
          const kind = b.k.charCodeAt(i) - 48;
          if (kind === 0) continue;
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          const x = brickX(col);
          const y = brickY(row);
          ctx.fillStyle = kind === 9 ? colors.steel : (colors.rows[row] ?? colors.text);
          ctx.fillRect(x, y, BRICK_W, BRICK_H);
          if (kind === 2 || kind === 3) {
            // Strong: a frame; once hit, a crack.
            ctx.strokeStyle = colors.text;
            ctx.lineWidth = 0.3;
            ctx.strokeRect(x + 0.3, y + 0.3, BRICK_W - 0.6, BRICK_H - 0.6);
            if (kind === 3) {
              ctx.beginPath();
              ctx.moveTo(x + BRICK_W * 0.3, y + 0.3);
              ctx.lineTo(x + BRICK_W * 0.5, y + BRICK_H * 0.6);
              ctx.lineTo(x + BRICK_W * 0.4, y + BRICK_H - 0.3);
              ctx.stroke();
            }
          } else if (kind === 9) {
            ctx.fillStyle = colors.ring;
            ctx.fillRect(x + 0.4, y + 0.4, BRICK_W - 0.8, 0.35);
          }
        }
        // Power-ups falling.
        const css = getComputedStyle(wall);
        for (const [x, y, power] of b.d) {
          ctx.fillStyle = css.getPropertyValue(POWER_COLORS[power] ?? "--text").trim();
          ctx.beginPath();
          ctx.arc(x, y, POWER_R, 0, Math.PI * 2);
          ctx.fill();
          mark(x, y, power);
        }
        // Paddles; your own online drawn where you put it.
        b.p.forEach(([x, w], seat) => {
          const from = a.p[seat]?.[0] ?? x;
          let px = lerp(from, x, alpha);
          if (session.online && session.local[0] === seat) {
            const { x0, x1 } = lane(seat, seats, w);
            if (predicted.x !== null) px = Math.max(x0, Math.min(x1, predicted.x));
            else if (predicted.dx !== 0)
              px = Math.max(x0, Math.min(x1, x + predicted.dx * 60 * dt));
          }
          ctx.fillStyle = colors.seats[seat] ?? colors.text;
          ctx.beginPath();
          ctx.roundRect(px - w / 2, PADDLE_Y - PADDLE_H / 2, w, PADDLE_H, PADDLE_H / 2);
          ctx.fill();
        });
        // Balls.
        ctx.fillStyle = colors.ball;
        b.b.forEach(([x, y], i) => {
          const from = a.b[i] ?? [x, y];
          const far = Math.abs(from[0] - x) + Math.abs(from[1] - y) > 8;
          ctx.beginPath();
          ctx.arc(
            lerp(from[0], x, far ? 1 : alpha),
            lerp(from[1], y, far ? 1 : alpha),
            BALL_R,
            0,
            Math.PI * 2,
          );
          ctx.fill();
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
    <div className="gbb">
      <style>{CSS}</style>
      <p className="gbb-hud" aria-hidden="true">
        <span>{t("levelShown", { level: hud.level, levels })}</span>
        <span>{t("livesShown", { lives: hud.lives })}</span>
        <strong>{hud.score.toLocaleString(context.locale)}</strong>
      </p>
      <div
        ref={wallRef}
        className="gbb-wall"
        role="img"
        aria-label={t("wallLabel", {
          level: hud.level,
          levels,
          lives: hud.lives,
          score: hud.score,
        })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gbb-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gbb- prefix; the wall reads the same in every language.
const CSS = `
.gbb { --gbb-w: min(100%, 27rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gbb-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--gbb-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gbb-hud strong { color: var(--text); font-size: 1.3rem; }
.gbb-wall { direction: ltr; width: var(--gbb-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gbb-wall canvas { display: block; width: 100%; height: 100%; }
.gbb-hint { width: var(--gbb-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
