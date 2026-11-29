// Paddle Duel: the court on a Canvas, standing up, with the score above.
// Your paddle follows your finger (or the mouse, held) or your keys. Against
// a bot the match runs here; online the arena server runs it and this draws
// its snapshots, with your own paddle drawn from your own input straight away
// (prediction). Seated at the top online, you see the court turned round, so
// your paddle is always at the bottom. Two on one device share the screen end
// to end: the bottom half and WASD for one, the top half and the arrows for
// the other.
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
  HEIGHT,
  LINE,
  PADDLE_H,
  PADDLE_W,
  TICKS_PER_SECOND,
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

/** A paddle's speed per tick (the engine's), for drawing your own ahead of the server. */
const PADDLE_SPEED = 1.5;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const courtRef = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? ["", ""]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const court = courtRef.current;
    if (!canvas || !court) return;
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
          if (now.h === 1) sounds.play("paddle");
          else if (now.h === 2) sounds.play("wall");
        }
        lastHit = now.h;
        if (now.s[0] !== lastScore[0] || now.s[1] !== lastScore[1]) {
          const mine = session.local[0];
          const scored = now.s[0] !== lastScore[0] ? 0 : 1;
          sounds.play(mine === undefined || mine === scored ? "point" : "miss");
          if (mine !== undefined && mine !== scored) vibrate(HAPTICS.hit, context.settings.haptics);
          lastScore = [now.s[0], now.s[1]];
          setScore(lastScore);
          setSaid(
            t("scoreSaid", {
              a: names[0] ?? "",
              b: names[1] ?? "",
              sa: now.s[0],
              sb: now.s[1],
            }),
          );
        }
      },
    });
    handle.attach(session);
    // Online at the top: everything turned round, so your paddle is at the bottom.
    const flipped = () => session.online && session.local[0] === 1;

    // Inputs: each person's control to their paddle, as a target or keys.
    const people = session.online ? 1 : Math.max(1, session.local.length);
    const predicted = { x: WIDTH / 2, target: null as number | null, dir: 0, set: false };
    const controls = createSplitControls({
      board: court,
      players: people,
      split: "ends",
      onChange: (player, control: PlayerControl) => {
        const seat = session.local[player];
        if (seat === undefined) return;
        const flip = flipped();
        const target = control.pointer
          ? (flip ? 1 - control.pointer.x : control.pointer.x) * WIDTH
          : null;
        const input: Input = { target, dir: flip ? -control.x : control.x };
        session.setInput(seat, input);
        if (player === 0) {
          predicted.target = target;
          predicted.dir = input.dir;
        }
      },
    });

    const css = getComputedStyle(court);
    const color = (name: string) => css.getPropertyValue(name).trim();
    let colors = {
      court: color("--surface-2"),
      line: color("--border-strong"),
      ball: color("--text"),
      seats: [color("--player-1"), color("--player-2")],
      text: color("--text-muted"),
    };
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
      ctx.fillStyle = colors.court;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 0.4;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT / 2);
      ctx.lineTo(WIDTH, HEIGHT / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // A serve teleports the ball: no sliding across the court.
        const jump = Math.abs(b.b[0] - a.b[0]) + Math.abs(b.b[1] - a.b[1]) > 12;
        const k = jump ? 1 : alpha;
        const bx = a.b[0] + (b.b[0] - a.b[0]) * k;
        const by = a.b[1] + (b.b[1] - a.b[1]) * k;
        const paddles = [0, 1].map((s) => (a.p[s] ?? 0) + ((b.p[s] ?? 0) - (a.p[s] ?? 0)) * alpha);
        // Online, your own paddle moves as you do, not a round trip later.
        const mine = session.local[0];
        if (session.online && mine !== undefined) {
          const server = b.p[mine] ?? WIDTH / 2;
          if (!predicted.set || Math.abs(server - predicted.x) > 10) predicted.x = server;
          predicted.set = true;
          const want =
            predicted.target !== null
              ? predicted.target - predicted.x
              : predicted.dir * PADDLE_SPEED * TICKS_PER_SECOND;
          const step = PADDLE_SPEED * TICKS_PER_SECOND * dt;
          predicted.x = Math.max(
            PADDLE_W / 2,
            Math.min(WIDTH - PADDLE_W / 2, predicted.x + Math.max(-step, Math.min(step, want))),
          );
          paddles[mine] = predicted.x;
        }
        for (const seat of [0, 1] as const) {
          ctx.fillStyle = colors.seats[seat] ?? colors.ball;
          const y = seat === 0 ? LINE[0] : LINE[1] - PADDLE_H;
          ctx.beginPath();
          ctx.roundRect((paddles[seat] ?? 0) - PADDLE_W / 2, y, PADDLE_W, PADDLE_H, PADDLE_H / 2);
          ctx.fill();
        }
        if (b.w === 0 || a.w === 0) {
          ctx.fillStyle = colors.ball;
          ctx.beginPath();
          ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const recolor = () => {
      const fresh = getComputedStyle(court);
      const c = (name: string) => fresh.getPropertyValue(name).trim();
      colors = {
        court: c("--surface-2"),
        line: c("--border-strong"),
        ball: c("--text"),
        seats: [c("--player-1"), c("--player-2")],
        text: c("--text-muted"),
      };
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

  // Your score first when you're at the top online (the court is turned round for you).
  const order = context.match?.mode === "online" && context.match.localSeat === 1 ? [1, 0] : [0, 1];
  return (
    <div className="gpd">
      <style>{CSS}</style>
      <p className="gpd-score" aria-hidden="true">
        {order.map((seat, i) => (
          <span key={seat} className="gpd-side" data-seat={seat}>
            {i === 1 && <span className="gpd-dash">:</span>}
            <span className="gpd-name">{names[seat]}</span> <strong>{score[seat]}</strong>
          </span>
        ))}
      </p>
      <div
        ref={courtRef}
        className="gpd-court"
        role="img"
        aria-label={t("courtLabel", {
          a: names[0] ?? "",
          b: names[1] ?? "",
          sa: score[0],
          sb: score[1],
        })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gpd-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gpd- prefix; the court reads the same in every language.
const CSS = `
.gpd { --gpd-w: min(100%, 26rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gpd-score { display: flex; justify-content: center; align-items: baseline; gap: 0.75rem; margin: 0; font-variant-numeric: tabular-nums; }
.gpd-side { display: inline-flex; align-items: baseline; gap: 0.4rem; }
.gpd-side strong { font-size: 1.6rem; }
.gpd-name { max-width: 8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); }
.gpd-dash { margin-inline-end: 0.75rem; color: var(--text-muted); }
.gpd-court { direction: ltr; width: var(--gpd-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 0.75rem; overflow: hidden; touch-action: none; border: 2px solid var(--border-strong); }
.gpd-court canvas { display: block; width: 100%; height: 100%; }
.gpd-hint { width: var(--gpd-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
@media (pointer: coarse) { .gpd-hint { display: none; } }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
