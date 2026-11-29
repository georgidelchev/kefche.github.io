// Tennis: the court on a Canvas, seen from above and standing up, with the
// games and the points above. Players run to the ball by themselves; a
// person's swipe (or keys) before the ball reaches them chooses the shot, and
// a ring shows where it's aimed. Against a bot the match runs here; online
// the arena server runs it and this draws its snapshots. Seated at the top
// online, you see the court turned round, so you're always at the bottom.
// Two on one device, a tablet flat between them: each swipes in their half.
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
  COURT,
  HEIGHT,
  NET_Y,
  PLAYER_R,
  SWIPE_MIN,
  WIDTH,
  aimOf,
  bots,
  configFrom,
  engine,
  forward,
  swipeFor,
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

const BALL = "#d9ef3a";
const POINTS = ["0", "15", "30", "40"];

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const courtRef = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [points, setPoints] = useState<[number, number]>([0, 0]);
  const [server, setServer] = useState(-1);
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? ["", ""]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const court = courtRef.current;
    if (!canvas || !court) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // The points as said: 15–30, deuce, advantage.
    const pointsText = (q: readonly number[]) => {
      const [a = 0, b = 0] = q;
      if (a >= 3 && b >= 3) {
        if (a === b) return t("deuce");
        return t("advantage", { name: names[a > b ? 0 : 1] ?? "" });
      }
      return `${POINTS[a] ?? "40"}–${POINTS[b] ?? "40"}`;
    };
    let last: Snapshot | null = null;
    // Each local person's swipe not yet used, to show where it's aimed.
    const pending: ({ x: number; y: number } | null)[] = [null, null];
    const count = [0, 0];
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
        setServer(now.v);
        if (now.h === 1) sounds.play("racket");
        else if (now.h === 2) sounds.play("bounce");
        else if (now.h === 3) sounds.play("net");
        // A shot by a local person uses their swipe.
        if (before && now.l !== before.l && now.l >= 0) {
          const player = session.local.indexOf(now.l);
          if (player >= 0) pending[player] = null;
        }
        const pointOver =
          before &&
          (now.q[0] !== before.q[0] ||
            now.q[1] !== before.q[1] ||
            now.s[0] !== before.s[0] ||
            now.s[1] !== before.s[1]);
        if (!pointOver) return;
        pending[0] = null;
        pending[1] = null;
        const mine = session.local[0];
        const won = now.o;
        sounds.play(mine === undefined || mine === won ? "won" : "lost");
        if (mine !== undefined && mine !== won) vibrate(HAPTICS.hit, context.settings.haptics);
        setScore([now.s[0], now.s[1]]);
        setPoints([now.q[0], now.q[1]]);
        const name = names[won] ?? "";
        const gameWon = now.s[0] !== before.s[0] || now.s[1] !== before.s[1];
        const games = { a: names[0] ?? "", b: names[1] ?? "", sa: now.s[0], sb: now.s[1] };
        if (gameWon) setSaid(t("gameSaid", { name, ...games }));
        else {
          const p = pointsText(now.q);
          setSaid(
            now.c === 2
              ? t("pointOut", { name, points: p })
              : now.c === 3
                ? t("pointNet", { name, points: p })
                : t("pointWon", { name, points: p }),
          );
        }
      },
    });
    handle.attach(session);
    // Online at the top: everything turned round, so you're at the bottom.
    const flipped = () => session.online && session.local[0] === 1;

    const people = session.online ? 1 : Math.max(1, session.local.length);
    const swipe = (player: number, aim: { x: number; y: number }) => {
      const seat = session.local[player];
      if (seat === undefined) return;
      count[player] = ((count[player] ?? 0) + 1) & 127;
      session.setInput(seat, { n: count[player] ?? 0, aim });
      pending[player] = aim;
      sounds.play("swipe");
    };
    const where = (seat: number) => last?.p[seat] ?? [WIDTH / 2, seat === 0 ? 90 : 10];
    const strokes: ({ x: number; y: number; ex: number; ey: number } | null)[] = [null, null];
    const keys: string[] = ["", ""];
    const controls = createSplitControls({
      board: court,
      players: people,
      split: "ends",
      onChange: (player, control: PlayerControl) => {
        const seat = session.local[player];
        if (seat === undefined) return;
        const flip = flipped() ? -1 : 1;
        // A swipe: from where the finger went down to where it came up.
        if (control.pointer) {
          const stroke = strokes[player];
          if (stroke) {
            stroke.ex = control.pointer.x;
            stroke.ey = control.pointer.y;
          } else {
            strokes[player] = {
              x: control.pointer.x,
              y: control.pointer.y,
              ex: control.pointer.x,
              ey: control.pointer.y,
            };
          }
        } else {
          const stroke = strokes[player];
          strokes[player] = null;
          if (stroke) {
            const aim = {
              x: (stroke.ex - stroke.x) * WIDTH * flip,
              y: (stroke.ey - stroke.y) * HEIGHT * flip,
            };
            if (Math.sqrt(aim.x * aim.x + aim.y * aim.y) >= SWIPE_MIN) swipe(player, aim);
          }
        }
        // Keys: arrows aim on the screen (towards your rival is deep, back
        // towards you short), the action key the middle.
        const pressed = `${String(control.x)},${String(control.y)},${String(control.action)}`;
        if (pressed === keys[player]) return;
        keys[player] = pressed;
        if (control.x === 0 && control.y === 0 && !control.action) return;
        const ahead = forward(seat) * flip;
        const depth = control.y === ahead ? 34 : control.y === -ahead ? 14 : 24;
        const [px, py] = where(seat);
        const to = {
          x: WIDTH / 2 + control.x * flip * 11,
          y: NET_Y + forward(seat) * depth,
        };
        swipe(player, swipeFor({ x: px, y: py }, seat, to));
      },
    });

    const read = () => {
      const css = getComputedStyle(court);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        around: c("--card-green"),
        court: c("--card-blue"),
        line: c("--card-face"),
        text: c("--text"),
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
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    const draw = () => {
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
      ctx.fillStyle = colors.around;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = colors.court;
      ctx.fillRect(COURT.left, COURT.top, COURT.right - COURT.left, COURT.bottom - COURT.top);
      // The lines: the court, the service lines and the centre line.
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 0.45;
      ctx.strokeRect(COURT.left, COURT.top, COURT.right - COURT.left, COURT.bottom - COURT.top);
      ctx.beginPath();
      ctx.moveTo(COURT.left, NET_Y - 21);
      ctx.lineTo(COURT.right, NET_Y - 21);
      ctx.moveTo(COURT.left, NET_Y + 21);
      ctx.lineTo(COURT.right, NET_Y + 21);
      ctx.moveTo(WIDTH / 2, NET_Y - 21);
      ctx.lineTo(WIDTH / 2, NET_Y + 21);
      ctx.moveTo(WIDTH / 2, COURT.top);
      ctx.lineTo(WIDTH / 2, COURT.top + 1.2);
      ctx.moveTo(WIDTH / 2, COURT.bottom);
      ctx.lineTo(WIDTH / 2, COURT.bottom - 1.2);
      ctx.stroke();
      // The net, with its posts.
      ctx.strokeStyle = colors.text;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(COURT.left - 2.5, NET_Y);
      ctx.lineTo(COURT.right + 2.5, NET_Y);
      ctx.stroke();
      ctx.fillStyle = colors.text;
      ctx.fillRect(COURT.left - 3.2, NET_Y - 0.7, 1.4, 1.4);
      ctx.fillRect(COURT.right + 1.8, NET_Y - 0.7, 1.4, 1.4);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // A new point puts everyone back at once, without sliding there.
        const jump = Math.abs(b.b[0] - a.b[0]) + Math.abs(b.b[1] - a.b[1]) > 12 ? 1 : alpha;
        // Where each local person's swipe is aimed, from where they stand now.
        pending.forEach((aim, player) => {
          const seat = session.local[player];
          if (!aim || seat === undefined) return;
          const at = b.p[seat];
          if (!at) return;
          const to = aimOf({ x: at[0], y: at[1] }, seat, aim);
          ctx.strokeStyle = colors.seats[seat] ?? colors.text;
          ctx.lineWidth = 0.5;
          ctx.setLineDash([0.9, 0.7]);
          ctx.beginPath();
          ctx.arc(to.x, to.y, 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        });
        [0, 1].forEach((seat) => {
          const from = a.p[seat] ?? [0, 0];
          const to = b.p[seat] ?? [0, 0];
          const moved = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]) > 6;
          const x = lerp(from[0], to[0], moved ? 1 : alpha);
          const y = lerp(from[1], to[1], moved ? 1 : alpha);
          // The racket, on the side of the ball.
          const side = lerp(a.b[0], b.b[0], jump) >= x ? 1 : -1;
          ctx.strokeStyle = colors.text;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.ellipse(x + side * 2.9, y, 1.1, 1.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = colors.seats[seat] ?? colors.text;
          ctx.beginPath();
          ctx.arc(x, y, PLAYER_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = colors.ring;
          ctx.lineWidth = 0.45;
          ctx.stroke();
        });
        // The ball's shadow on the court, and the ball above it (higher up the
        // screen the higher it flies, and a little bigger).
        const bx = lerp(a.b[0], b.b[0], jump);
        const by = lerp(a.b[1], b.b[1], jump);
        const bz = lerp(a.b[2], b.b[2], jump);
        ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
        ctx.beginPath();
        ctx.ellipse(bx, by, BALL_R, BALL_R * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        const lift = (flip ? 1 : -1) * bz * 0.45;
        ctx.fillStyle = BALL;
        ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
        ctx.lineWidth = 0.25;
        ctx.beginPath();
        ctx.arc(bx, by + lift, BALL_R * (1 + bz * 0.04), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // The call, on the court, while the next point waits.
        if (b.w > 0 && (b.c === 2 || b.c === 3)) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = colors.line;
          ctx.font = `700 ${String(Math.round(canvas.height * 0.05))}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(
            b.c === 2 ? t("callOut") : t("callNet"),
            canvas.width / 2,
            canvas.height * 0.5,
          );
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

  const [a, b] = points;
  const pointsShown =
    a >= 3 && b >= 3
      ? a === b
        ? t("deuce")
        : t("advantage", { name: names[a > b ? 0 : 1] ?? "" })
      : `${POINTS[a] ?? "40"}–${POINTS[b] ?? "40"}`;
  // Your score first when you're at the top online (the court is turned round for you).
  const order = context.match?.mode === "online" && context.match.localSeat === 1 ? [1, 0] : [0, 1];
  return (
    <div className="gtn">
      <style>{CSS}</style>
      <div className="gtn-score" aria-hidden="true">
        <p className="gtn-games">
          {order.map((seat, i) => (
            <span key={seat} className="gtn-side">
              {i === 1 && <span className="gtn-dash">:</span>}
              {server === seat && <span className="gtn-serve" />}
              <span className="gtn-name">{names[seat]}</span> <strong>{score[seat]}</strong>
            </span>
          ))}
        </p>
        <p className="gtn-points">{pointsShown}</p>
      </div>
      <div
        ref={courtRef}
        className="gtn-court"
        role="img"
        aria-label={t("courtLabel", {
          a: names[0] ?? "",
          b: names[1] ?? "",
          sa: score[0],
          sb: score[1],
          points: pointsShown,
        })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gtn-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gtn- prefix; the court reads the same in every language.
const CSS = `
.gtn { --gtn-w: min(100%, 26rem, calc((100dvh - var(--gk-chrome, 15.5rem) - 4rem) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.4rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gtn-score { display: grid; justify-items: center; gap: 0.1rem; }
.gtn-games { display: flex; justify-content: center; align-items: baseline; gap: 0.75rem; margin: 0; font-variant-numeric: tabular-nums; }
.gtn-side { display: inline-flex; align-items: baseline; gap: 0.4rem; }
.gtn-side strong { font-size: 1.6rem; }
.gtn-name { max-width: 8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); }
.gtn-dash { margin-inline-end: 0.75rem; color: var(--text-muted); }
.gtn-serve { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: ${BALL}; box-shadow: 0 0 0 1px var(--border-strong); align-self: center; }
.gtn-points { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
.gtn-court { direction: ltr; width: var(--gtn-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 0.75rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gtn-court canvas { display: block; width: 100%; height: 100%; }
.gtn-hint { width: var(--gtn-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
