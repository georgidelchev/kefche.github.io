// Air Hockey: the rink on a Canvas, standing up, with the score above. Your
// mallet follows your finger (or the mouse, held) or your keys, within your
// half. Against a bot the match runs here; online the arena server runs it
// and this draws its snapshots, with your own mallet drawn from your own
// input straight away (prediction). Seated at the top online, you see the
// rink turned round, so your goal is always at the bottom. Two on one
// device, a tablet flat between them: each has the half by their goal and
// their own keys (WASD, or the arrows).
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
  GOAL_W,
  HEIGHT,
  MALLET_R,
  PUCK_R,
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

/** A mallet's top speed a second (the engine's), for drawing your own ahead of the server. */
const MALLET_SPEED = 55;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rinkRef = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? ["", ""]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const rink = rinkRef.current;
    if (!canvas || !rink) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let lastScore: [number, number] = [0, 0];
    let lastHit = 0;
    const session = createMatchSession(context, {
      engine,
      bots,
      config: configFrom(context.match?.config),
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        if (now.h !== lastHit && now.h !== 0) {
          if (now.h === 1) sounds.play("mallet");
          else if (now.h === 2) sounds.play("board");
        }
        lastHit = now.h;
        if (now.s[0] !== lastScore[0] || now.s[1] !== lastScore[1]) {
          const mine = session.local[0];
          const scored = now.s[0] !== lastScore[0] ? 0 : 1;
          sounds.play(mine === undefined || mine === scored ? "goal" : "conceded");
          if (mine !== undefined && mine !== scored) vibrate(HAPTICS.hit, context.settings.haptics);
          lastScore = [now.s[0], now.s[1]];
          setScore(lastScore);
          setSaid(
            t("scoreSaid", { a: names[0] ?? "", b: names[1] ?? "", sa: now.s[0], sb: now.s[1] }),
          );
        }
      },
    });
    handle.attach(session);
    // Online at the top: everything turned round, so your goal is at the bottom.
    const flipped = () => session.online && session.local[0] === 1;

    const people = session.online ? 1 : Math.max(1, session.local.length);
    const predicted = {
      x: WIDTH / 2,
      y: HEIGHT * 0.88,
      target: null as { x: number; y: number } | null,
      dx: 0,
      dy: 0,
      set: false,
    };
    const controls = createSplitControls({
      board: rink,
      players: people,
      split: "ends",
      onChange: (player, control: PlayerControl) => {
        const seat = session.local[player];
        if (seat === undefined) return;
        const flip = flipped();
        const target = control.pointer
          ? {
              x: (flip ? 1 - control.pointer.x : control.pointer.x) * WIDTH,
              y: (flip ? 1 - control.pointer.y : control.pointer.y) * HEIGHT,
            }
          : null;
        const input: Input = {
          target,
          dx: flip ? -control.x : control.x,
          dy: flip ? -control.y : control.y,
        };
        session.setInput(seat, input);
        if (player === 0) {
          predicted.target = target;
          predicted.dx = input.dx;
          predicted.dy = input.dy;
        }
      },
    });

    const read = () => {
      const css = getComputedStyle(rink);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        rink: c("--surface-2"),
        line: c("--border-strong"),
        goal: c("--text-muted"),
        puck: c("--text"),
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

    let frame = 0;
    let last = performance.now();
    const mallet = (x: number, y: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, MALLET_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = colors.ring;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(x, y, MALLET_R * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    };
    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const f = session.frame();
      const sx = canvas.width / WIDTH;
      const sy = canvas.height / HEIGHT;
      const flip = flipped();
      ctx.setTransform(
        flip ? -sx : sx,
        0,
        0,
        flip ? -sy : sy,
        flip ? canvas.width : 0,
        flip ? canvas.height : 0,
      );
      ctx.fillStyle = colors.rink;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      // The centre line and circle, and the goal mouths.
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT / 2);
      ctx.lineTo(WIDTH, HEIGHT / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(WIDTH / 2, HEIGHT / 2, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = colors.goal;
      ctx.fillRect((WIDTH - GOAL_W) / 2, 0, GOAL_W, 1.2);
      ctx.fillRect((WIDTH - GOAL_W) / 2, HEIGHT - 1.2, GOAL_W, 1.2);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        const jump = Math.abs(b.k[0] - a.k[0]) + Math.abs(b.k[1] - a.k[1]) > 20;
        const k = jump ? 1 : alpha;
        const px = a.k[0] + (b.k[0] - a.k[0]) * k;
        const py = a.k[1] + (b.k[1] - a.k[1]) * k;
        const mallets = [0, 1].map((s) => {
          const from = a.m[s] ?? [0, 0];
          const to = b.m[s] ?? [0, 0];
          return [from[0] + (to[0] - from[0]) * alpha, from[1] + (to[1] - from[1]) * alpha] as [
            number,
            number,
          ];
        });
        // Online, your own mallet moves as you do, not a round trip later.
        const mine = session.local[0];
        if (session.online && mine !== undefined) {
          const server = b.m[mine] ?? [WIDTH / 2, HEIGHT / 2];
          if (
            !predicted.set ||
            Math.abs(server[0] - predicted.x) + Math.abs(server[1] - predicted.y) > 14
          ) {
            predicted.x = server[0];
            predicted.y = server[1];
          }
          predicted.set = true;
          const wantX = predicted.target
            ? predicted.target.x - predicted.x
            : predicted.dx * MALLET_SPEED;
          const wantY = predicted.target
            ? predicted.target.y - predicted.y
            : predicted.dy * MALLET_SPEED;
          const len = Math.sqrt(wantX * wantX + wantY * wantY) || 1;
          const step = Math.min(len, MALLET_SPEED * dt);
          const half =
            mine === 0
              ? [HEIGHT / 2 + MALLET_R, HEIGHT - MALLET_R]
              : [MALLET_R, HEIGHT / 2 - MALLET_R];
          predicted.x = Math.max(
            MALLET_R,
            Math.min(WIDTH - MALLET_R, predicted.x + (wantX / len) * step),
          );
          predicted.y = Math.max(
            half[0] ?? 0,
            Math.min(half[1] ?? HEIGHT, predicted.y + (wantY / len) * step),
          );
          mallets[mine] = [predicted.x, predicted.y];
        }
        mallets.forEach(([x, y], seat) => {
          mallet(x, y, colors.seats[seat] ?? colors.puck);
        });
        if (b.w === 0 || a.w === 0 || b.w < 25) {
          ctx.fillStyle = colors.puck;
          ctx.beginPath();
          ctx.arc(px, py, PUCK_R, 0, Math.PI * 2);
          ctx.fill();
        }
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

  // Your score first when you're at the top online (the rink is turned round for you).
  const order = context.match?.mode === "online" && context.match.localSeat === 1 ? [1, 0] : [0, 1];
  return (
    <div className="gah">
      <style>{CSS}</style>
      <p className="gah-score" aria-hidden="true">
        {order.map((seat, i) => (
          <span key={seat} className="gah-side">
            {i === 1 && <span className="gah-dash">:</span>}
            <span className="gah-name">{names[seat]}</span> <strong>{score[seat]}</strong>
          </span>
        ))}
      </p>
      <div
        ref={rinkRef}
        className="gah-rink"
        role="img"
        aria-label={t("rinkLabel", {
          a: names[0] ?? "",
          b: names[1] ?? "",
          sa: score[0],
          sb: score[1],
        })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gah-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gah- prefix; the rink reads the same in every language.
const CSS = `
.gah { --gah-w: min(100%, 26rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gah-score { display: flex; justify-content: center; align-items: baseline; gap: 0.75rem; margin: 0; font-variant-numeric: tabular-nums; }
.gah-side { display: inline-flex; align-items: baseline; gap: 0.4rem; }
.gah-side strong { font-size: 1.6rem; }
.gah-name { max-width: 8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); }
.gah-dash { margin-inline-end: 0.75rem; color: var(--text-muted); }
.gah-rink { direction: ltr; width: var(--gah-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 1.25rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gah-rink canvas { display: block; width: 100%; height: 100%; }
.gah-hint { width: var(--gah-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
@media (pointer: coarse) { .gah-hint { display: none; } }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
