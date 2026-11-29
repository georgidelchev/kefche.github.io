// Beach Volleyball: the beach seen from the side on a Canvas, the score
// above. A player runs to where the finger is (or the mouse, held, or the
// keys) and jumps when it slides up above the net (or W, Up, Space). Against
// bots the match runs here; online the arena server runs it and this draws
// its snapshots, with your own player's running drawn from your own input
// straight away. Online on the right, you see the beach mirrored, so you're
// always on the left. Two on one device: each has the half on their side.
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
  GROUND,
  HEIGHT,
  NET_HALF,
  NET_TOP,
  NET_X,
  PLAYER_R,
  RUN,
  WIDTH,
  bots,
  configFrom,
  engine,
  range,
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

const SAND = "#e9cd8c";
const SAND_EDGE = "#c9a862";
const STRIPE = "#f2b233";

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const beachRef = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [serving, setServing] = useState(-1);
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? ["", ""]);
  // Each side's names: one player, or a pair.
  const [sides] = useState(() =>
    [0, 1].map((side) => {
      const on = names.filter((_, seat) => sideOf(seat) === side);
      return on.length > 1 ? t("pair", { a: on[0] ?? "", b: on[1] ?? "" }) : (on[0] ?? "");
    }),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const beach = beachRef.current;
    if (!canvas || !beach) return;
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
        setServing(now.v);
        if (now.h === 1) sounds.play("touch");
        else if (now.h === 2) sounds.play("net");
        else if (now.h === 3) sounds.play("sand");
        if (!before || (now.s[0] === before.s[0] && now.s[1] === before.s[1])) return;
        const mine = session.local[0];
        const won = now.o;
        const ours = mine === undefined || sideOf(mine) === won;
        sounds.play(ours ? "won" : "lost");
        if (!ours) vibrate(HAPTICS.hit, context.settings.haptics);
        setScore([now.s[0], now.s[1]]);
        const words = {
          name: sides[won] ?? "",
          a: sides[0] ?? "",
          b: sides[1] ?? "",
          sa: now.s[0],
          sb: now.s[1],
        };
        setSaid(now.c === 2 ? t("touchesSaid", words) : t("pointSaid", words));
      },
    });
    handle.attach(session);
    // Online on the right: the beach mirrored, so you're on the left.
    const mirrored = () => session.online && sideOf(session.local[0] ?? 0) === 1;

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    // Your own player's running, drawn ahead of the server online.
    const predicted = { x: 0, target: null as number | null, dx: 0, set: false };
    const controls = createSplitControls({
      board: beach,
      players: people,
      split: "sides",
      onChange: (player, control: PlayerControl) => {
        const seat = session.local[player];
        if (seat === undefined) return;
        const flip = mirrored();
        const target = control.pointer
          ? (flip ? 1 - control.pointer.x : control.pointer.x) * WIDTH
          : null;
        // A finger above the top of the net jumps.
        const high = control.pointer !== null && control.pointer.y * HEIGHT < NET_TOP;
        const input: Input = {
          target,
          dx: flip ? -control.x : control.x,
          jump: high || control.y < 0 || control.action,
        };
        session.setInput(seat, input);
        if (player === 0) {
          predicted.target = target;
          predicted.dx = input.dx;
        }
      },
    });

    const read = () => {
      const css = getComputedStyle(beach);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        sky: c("--surface-2"),
        line: c("--border-strong"),
        text: c("--text"),
        ball: c("--card-face"),
        eye: c("--card-face"),
        pupil: c("--card-ink"),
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
      const f = session.frame();
      const sx = canvas.width / WIDTH;
      const sy = canvas.height / HEIGHT;
      const flip = mirrored();
      ctx.setTransform(flip ? -sx : sx, 0, 0, sy, flip ? canvas.width : 0, 0);
      ctx.fillStyle = colors.sky;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = SAND;
      ctx.fillRect(0, GROUND, WIDTH, HEIGHT - GROUND);
      ctx.fillStyle = SAND_EDGE;
      ctx.fillRect(0, GROUND, WIDTH, 0.5);
      // The net: a post, the mesh and its top band.
      ctx.fillStyle = colors.text;
      ctx.fillRect(NET_X - NET_HALF, NET_TOP, NET_HALF * 2, GROUND - NET_TOP);
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 0.25;
      ctx.beginPath();
      for (let y = NET_TOP + 1.5; y < GROUND - 4; y += 1.6) {
        ctx.moveTo(NET_X - 1.6, y);
        ctx.lineTo(NET_X + 1.6, y);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(NET_X, NET_TOP, NET_HALF * 1.4, 0, Math.PI * 2);
      ctx.fillStyle = colors.text;
      ctx.fill();
      if (f) {
        const { previous: a, current: b, alpha } = f;
        const jump = Math.abs(b.b[0] - a.b[0]) + Math.abs(b.b[1] - a.b[1]) > 12 ? 1 : alpha;
        const bx = lerp(a.b[0], b.b[0], jump);
        const by = lerp(a.b[1], b.b[1], jump);
        const at = b.p.map((to, seat) => {
          const from = a.p[seat] ?? to;
          const moved = Math.abs(to[0] - from[0]) > 8;
          return [lerp(from[0], to[0], moved ? 1 : alpha), lerp(from[1], to[1], moved ? 1 : alpha)];
        });
        // Online, your own player runs as you do, not a round trip later.
        const mine = session.local[0];
        const server = mine !== undefined ? b.p[mine] : undefined;
        if (session.online && mine !== undefined && server) {
          if (!predicted.set || Math.abs(server[0] - predicted.x) > 10) predicted.x = server[0];
          predicted.set = true;
          const want =
            predicted.target !== null ? predicted.target - predicted.x : predicted.dx * RUN;
          const step = Math.min(Math.abs(want), RUN * dt) * (want < 0 ? -1 : 1);
          const { x0, x1 } = range(mine);
          predicted.x = Math.max(x0, Math.min(x1, predicted.x + step));
          at[mine] = [predicted.x, at[mine]?.[1] ?? GROUND];
        }
        // The ball's shadow on the sand, smaller the higher it is.
        const height = Math.max(0, GROUND - by);
        ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
        ctx.beginPath();
        ctx.ellipse(bx, GROUND + 0.6, Math.max(0.6, 2.4 - height * 0.03), 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        at.forEach(([x = 0, y = GROUND], seat) => {
          ctx.fillStyle = colors.seats[seat] ?? colors.text;
          ctx.beginPath();
          ctx.arc(x, y, PLAYER_R, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = colors.text;
          ctx.lineWidth = 0.3;
          ctx.stroke();
          // An eye that follows the ball.
          const ex = x + (sideOf(seat) === 0 ? 1.8 : -1.8);
          const ey = y - PLAYER_R * 0.55;
          const lx = bx - ex;
          const ly = by - ey;
          const len = Math.sqrt(lx * lx + ly * ly) || 1;
          ctx.fillStyle = colors.eye;
          ctx.beginPath();
          ctx.arc(ex, ey, 1.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = colors.pupil;
          ctx.beginPath();
          ctx.arc(ex + (lx / len) * 0.6, ey + (ly / len) * 0.6, 0.6, 0, Math.PI * 2);
          ctx.fill();
        });
        if (by + BALL_R < 0) {
          // Above the top of the view: a marker where it will come down.
          ctx.fillStyle = colors.text;
          ctx.beginPath();
          ctx.moveTo(bx, 0.4);
          ctx.lineTo(bx - 1.4, 2.2);
          ctx.lineTo(bx + 1.4, 2.2);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = colors.ball;
          ctx.beginPath();
          ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = STRIPE;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.arc(bx, by - BALL_R * 1.6, BALL_R * 1.4, Math.PI * 0.3, Math.PI * 0.7);
          ctx.stroke();
          ctx.strokeStyle = colors.text;
          ctx.lineWidth = 0.3;
          ctx.beginPath();
          ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (b.w > 0 && b.c === 2) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = colors.text;
          ctx.font = `700 ${String(Math.round(canvas.height * 0.07))}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(t("callTouches"), canvas.width / 2, canvas.height * 0.3);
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
  }, [context, handle, sounds, t, sides]);

  // Your side first when you're on the right online (the beach is mirrored for you).
  const order =
    context.match?.mode === "online" && sideOf(context.match.localSeat ?? 0) === 1
      ? [1, 0]
      : [0, 1];
  return (
    <div className="gbv">
      <style>{CSS}</style>
      <p className="gbv-score" aria-hidden="true">
        {order.map((side, i) => (
          <span key={side} className="gbv-side">
            {i === 1 && <span className="gbv-dash">:</span>}
            {serving === side && <span className="gbv-serve" />}
            <span className="gbv-name">{sides[side]}</span> <strong>{score[side]}</strong>
          </span>
        ))}
      </p>
      <div
        ref={beachRef}
        className="gbv-beach"
        role="img"
        aria-label={t("beachLabel", {
          a: sides[0] ?? "",
          b: sides[1] ?? "",
          sa: score[0],
          sb: score[1],
        })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gbv-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gbv- prefix; the beach reads the same in every language.
const CSS = `
.gbv { --gbv-w: min(100%, 44rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gbv-score { direction: ltr; display: flex; justify-content: center; align-items: baseline; gap: 0.75rem; margin: 0; font-variant-numeric: tabular-nums; }
.gbv-side { display: inline-flex; align-items: baseline; gap: 0.4rem; }
.gbv-side strong { font-size: 1.6rem; }
.gbv-name { unicode-bidi: plaintext; max-width: 9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); }
.gbv-dash { margin-inline-end: 0.75rem; color: var(--text-muted); }
.gbv-serve { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--card-face); box-shadow: 0 0 0 1px var(--border-strong); align-self: center; }
.gbv-beach { direction: ltr; width: var(--gbv-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gbv-beach canvas { display: block; width: 100%; height: 100%; }
.gbv-hint { width: var(--gbv-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
