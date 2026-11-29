// Mini Soccer: the pitch on a Canvas, standing up, the score above. A player
// runs to where the finger is held (or the mouse, or the keys); a quick tap
// runs at that spot and kicks towards it, and a second finger (or Space,
// Enter) kicks the way they're running. Against bots the match runs here;
// online the arena server runs it and this draws its snapshots, with your
// own player drawn from your own input straight away. Online at the top, you
// see the pitch turned round, so you always attack upwards. Two on one
// device, a tablet flat between them: each has the half by their goal.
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
  GOAL_W,
  HEIGHT,
  PLAYER_R,
  RUN,
  WIDTH,
  bots,
  configFrom,
  engine,
  sideOf,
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

const GRASS = "#2f8f4e";
const STRIPE = "rgba(255, 255, 255, 0.05)";
const LINE = "rgba(255, 255, 255, 0.75)";
/** A touch shorter than this, that hardly moved, is a tap (a kick). */
const TAP_MS = 220;
const TAP_MOVE = 0.03;
/** How long a kick is held down, so it reaches the match (and the server). */
const KICK_MS = 250;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pitchRef = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [left, setLeft] = useState(() => configFrom(context.match?.config).minutes * 60);
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? ["", ""]);
  const [sides] = useState(() =>
    [0, 1].map((side) => {
      const on = names.filter((_, seat) => sideOf(seat) === side);
      return on.length > 1 ? t("pair", { a: on[0] ?? "", b: on[1] ?? "" }) : (on[0] ?? "");
    }),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const pitch = pitchRef.current;
    if (!canvas || !pitch) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let lastScore: [number, number] = [0, 0];
    const session = createMatchSession(context, {
      engine,
      bots,
      config: configFrom(context.match?.config),
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        setLeft(now.t);
        if (now.h === 1) sounds.play("kick");
        else if (now.h === 2) sounds.play("touch");
        else if (now.h === 3) sounds.play("board");
        if (now.s[0] === lastScore[0] && now.s[1] === lastScore[1]) return;
        const mine = session.local[0];
        const ours = mine === undefined || sideOf(mine) === now.o;
        sounds.play(ours ? "goal" : "conceded");
        if (!ours) vibrate(HAPTICS.hit, context.settings.haptics);
        lastScore = [now.s[0], now.s[1]];
        setScore(lastScore);
        setSaid(
          t("goalSaid", {
            name: sides[now.o] ?? "",
            a: sides[0] ?? "",
            b: sides[1] ?? "",
            sa: now.s[0],
            sb: now.s[1],
          }),
        );
      },
    });
    handle.attach(session);
    // Online at the top: everything turned round, so you attack upwards.
    const flipped = () => session.online && sideOf(session.local[0] ?? 0) === 1;

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const predicted = {
      x: WIDTH / 2,
      y: HEIGHT * 0.75,
      target: null as { x: number; y: number } | null,
      dx: 0,
      dy: 0,
      set: false,
    };
    // Each person's current input, a touch just started, and a kick being held.
    const current: Input[] = [0, 1].map(() => ({
      target: null,
      dx: 0,
      dy: 0,
      kick: false,
      aim: null,
    }));
    const touches: ({ at: number; x: number; y: number; moved: boolean } | null)[] = [null, null];
    // When each person's kick is let go (it's held a moment, to reach the match).
    const kickUntil = [0, 0];
    const send = (player: number, input: Input) => {
      const seat = session.local[player];
      if (seat === undefined) return;
      current[player] = input;
      session.setInput(seat, input);
      if (player === 0) {
        predicted.target = input.target;
        predicted.dx = input.dx;
        predicted.dy = input.dy;
      }
    };
    const kick = (player: number, aim: { x: number; y: number } | null) => {
      const now = current[player];
      if (!now) return;
      send(player, { ...now, kick: true, aim });
      kickUntil[player] = performance.now() + KICK_MS;
    };
    const controls = createSplitControls({
      board: pitch,
      players: people,
      split: "ends",
      onChange: (player, control: PlayerControl) => {
        const flip = flipped();
        const at = control.pointer
          ? {
              x: (flip ? 1 - control.pointer.x : control.pointer.x) * WIDTH,
              y: (flip ? 1 - control.pointer.y : control.pointer.y) * HEIGHT,
            }
          : null;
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
        const before = current[player];
        const input: Input = {
          target: at,
          dx: flip ? -control.x : control.x,
          dy: flip ? -control.y : control.y,
          kick: before?.kick ?? false,
          aim: before?.aim ?? null,
        };
        send(player, input);
        // A quick tap that hardly moved: a kick towards where it was.
        if (!control.pointer && touch) {
          touches[player] = null;
          if (!touch.moved && performance.now() - touch.at < TAP_MS) {
            const fx = flip ? 1 - touch.x : touch.x;
            const fy = flip ? 1 - touch.y : touch.y;
            kick(player, { x: fx * WIDTH, y: fy * HEIGHT });
          }
        }
        // The action key (or a second finger): a kick the way they're running.
        if (control.action && !(before?.kick ?? false)) kick(player, null);
      },
    });

    const read = () => {
      const css = getComputedStyle(pitch);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        text: c("--text"),
        ball: c("--card-face"),
        ink: c("--card-ink"),
        ring: c("--surface"),
        seats: [c("--player-1"), c("--player-2"), c("--player-3"), c("--player-4")],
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
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    const draw = (time: number) => {
      const dt = Math.min(0.1, (time - lastTime) / 1000);
      lastTime = time;
      kickUntil.forEach((until, player) => {
        const now = current[player];
        if (until > 0 && time >= until && now) {
          kickUntil[player] = 0;
          send(player, { ...now, kick: false, aim: null });
        }
      });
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
      ctx.fillStyle = GRASS;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = STRIPE;
      for (let y = 0; y < HEIGHT; y += 20) ctx.fillRect(0, y, WIDTH, 10);
      // The lines: halfway, the centre circle and the boxes.
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT / 2);
      ctx.lineTo(WIDTH, HEIGHT / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(WIDTH / 2, HEIGHT / 2, 9, 0, Math.PI * 2);
      ctx.stroke();
      const box = GOAL_W + 12;
      ctx.strokeRect((WIDTH - box) / 2, 0, box, 12);
      ctx.strokeRect((WIDTH - box) / 2, HEIGHT - 12, box, 12);
      // The goal mouths.
      ctx.fillStyle = colors.ring;
      ctx.fillRect((WIDTH - GOAL_W) / 2, 0, GOAL_W, 1);
      ctx.fillRect((WIDTH - GOAL_W) / 2, HEIGHT - 1, GOAL_W, 1);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        const jump = Math.abs(b.b[0] - a.b[0]) + Math.abs(b.b[1] - a.b[1]) > 20 ? 1 : alpha;
        const at = b.p.map((to, seat) => {
          const from = a.p[seat] ?? to;
          const moved = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]) > 12;
          return [lerp(from[0], to[0], moved ? 1 : alpha), lerp(from[1], to[1], moved ? 1 : alpha)];
        });
        // Online, your own player moves as you do, not a round trip later.
        const mine = session.local[0];
        const server = mine !== undefined ? b.p[mine] : undefined;
        if (session.online && mine !== undefined && server) {
          if (
            !predicted.set ||
            Math.abs(server[0] - predicted.x) + Math.abs(server[1] - predicted.y) > 14
          ) {
            predicted.x = server[0];
            predicted.y = server[1];
          }
          predicted.set = true;
          const wantX = predicted.target ? predicted.target.x - predicted.x : predicted.dx * RUN;
          const wantY = predicted.target ? predicted.target.y - predicted.y : predicted.dy * RUN;
          const len = Math.sqrt(wantX * wantX + wantY * wantY) || 1;
          const step = Math.min(len, RUN * dt);
          predicted.x = Math.max(
            PLAYER_R,
            Math.min(WIDTH - PLAYER_R, predicted.x + (wantX / len) * step),
          );
          predicted.y = Math.max(
            PLAYER_R,
            Math.min(HEIGHT - PLAYER_R, predicted.y + (wantY / len) * step),
          );
          at[mine] = [predicted.x, predicted.y];
        }
        const bx = lerp(a.b[0], b.b[0], jump);
        const by = lerp(a.b[1], b.b[1], jump);
        at.forEach(([x = 0, y = 0], seat) => {
          ctx.fillStyle = colors.seats[seat] ?? colors.text;
          ctx.beginPath();
          ctx.arc(x, y, PLAYER_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = colors.ring;
          ctx.lineWidth = 0.5;
          ctx.stroke();
          // A mark towards the ball: which way they face.
          const lx = bx - x;
          const ly = by - y;
          const len = Math.sqrt(lx * lx + ly * ly) || 1;
          ctx.fillStyle = colors.ring;
          ctx.beginPath();
          ctx.arc(
            x + (lx / len) * PLAYER_R * 0.55,
            y + (ly / len) * PLAYER_R * 0.55,
            0.7,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        });
        // A kicked ball flies a moment: bigger, over its shadow.
        const air = b.a > 0 ? Math.sin((b.a / 4) * Math.PI) : 0;
        if (air > 0) {
          ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
          ctx.beginPath();
          ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
          ctx.fill();
        }
        const lift = (flip ? 1 : -1) * air * 2;
        ctx.fillStyle = colors.ball;
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.arc(bx, by + lift, BALL_R * (1 + air * 0.3), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = colors.ink;
        ctx.beginPath();
        ctx.arc(bx, by + lift, BALL_R * 0.35, 0, Math.PI * 2);
        ctx.fill();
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
  }, [context, handle, sounds, t, sides]);

  // Your side first when you're at the top online (the pitch is turned round for you).
  const order =
    context.match?.mode === "online" && sideOf(context.match.localSeat ?? 0) === 1
      ? [1, 0]
      : [0, 1];
  return (
    <div className="gms">
      <style>{CSS}</style>
      <p className="gms-score" aria-hidden="true">
        {order.map((side, i) => (
          <span key={side} className="gms-side">
            {i === 1 && <span className="gms-clock">{clock(left)}</span>}
            <span className="gms-name">{sides[side]}</span> <strong>{score[side]}</strong>
          </span>
        ))}
      </p>
      <div
        ref={pitchRef}
        className="gms-pitch"
        role="img"
        aria-label={t("pitchLabel", {
          a: sides[0] ?? "",
          b: sides[1] ?? "",
          sa: score[0],
          sb: score[1],
        })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gms-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

/** Minutes and seconds left, as on a match clock. */
const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;

// Scoped by the gms- prefix; the pitch reads the same in every language.
const CSS = `
.gms { --gms-w: min(100%, 26rem, calc((100dvh - var(--gk-chrome, 15.5rem) - 1.5rem) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gms-score { display: flex; justify-content: center; align-items: baseline; gap: 0.75rem; margin: 0; font-variant-numeric: tabular-nums; }
.gms-side { display: inline-flex; align-items: baseline; gap: 0.4rem; }
.gms-side strong { font-size: 1.6rem; }
.gms-name { max-width: 9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); }
.gms-clock { margin-inline-end: 0.75rem; padding: 0.05rem 0.45rem; border-radius: 0.4rem; background: var(--surface-2); color: var(--text); font-weight: 600; }
.gms-pitch { direction: ltr; width: var(--gms-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gms-pitch canvas { display: block; width: 100%; height: 100%; }
.gms-hint { width: var(--gms-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
