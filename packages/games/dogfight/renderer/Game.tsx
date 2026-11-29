// Dogfight: the wrapping sky on a Canvas, the clock, your plane's health and
// the planes you've shot down above. Hold a finger (or the mouse) where you
// want to head; let go and the plane flies straight on. A quick tap, a
// second finger, Space or Enter fires a burst (the arrows or WASD steer
// too). Against bots the match runs here; online the arena server runs it
// and this draws its snapshots. Two on one device: each has the half of the
// screen on their side.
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
  BULLET_R,
  DOWN_TICKS,
  HEALTH,
  MATCH_TICKS,
  PLANE_R,
  SIZE,
  TICKS_PER_SECOND,
  across,
  bots,
  configFrom,
  engine,
  wrap,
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

const BULLET = "#f2b233";
/** A touch shorter than this, that hardly moved, is a tap (a burst). */
const TAP_MS = 220;
const TAP_MOVE = 0.03;
/** Clouds drawn under the planes, for the feel of speed: [x, y, size]. */
const CLOUDS = [
  [18, 30, 7],
  [70, 18, 9],
  [42, 64, 8],
  [84, 72, 6],
  [12, 86, 7],
] as const;
/** A plane, nose along +x: the wings, the body, the tail. */
const WINGS = [
  [0.9, -PLANE_R * 1.1],
  [0.9, PLANE_R * 1.1],
  [-0.4, PLANE_R * 1.1],
  [-0.4, -PLANE_R * 1.1],
] as const;
const BODY = [
  [PLANE_R * 1.15, 0],
  [1.6, -0.6],
  [-2.2, -0.5],
  [-2.2, 0.5],
  [1.6, 0.6],
] as const;
const TAIL = [
  [-1.6, -1.2],
  [-1.6, 1.2],
  [-2.4, 1.2],
  [-2.4, -1.2],
] as const;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const [teams] = useState(() => configFrom(context.match?.config).mode === "teams");
  const [hud, setHud] = useState({
    left: MATCH_TICKS / TICKS_PER_SECOND,
    hp: HEALTH,
    kills: 0,
    mine: 0,
    theirs: 0,
  });
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const sky = skyRef.current;
    if (!canvas || !sky) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = context.settings.reducedMotion;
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
        const sound = (["", "fire", "hit", "down"] as const)[now.h];
        if (sound) sounds.play(sound);
        const mine = session.local[0];
        const me = mine !== undefined ? now.p[mine] : undefined;
        const mySide = (mine ?? 0) % 2;
        const side = (s: number) =>
          now.p.reduce((sum, p, i) => (i % 2 === s ? sum + p[7] : sum), 0);
        setHud({
          left: now.t,
          hp: me ? me[4] : 0,
          kills: me ? me[7] : 0,
          mine: side(mySide),
          theirs: side(1 - mySide),
        });
        if (!before) return;
        const shooters = now.p.flatMap((p, i) => ((before.p[i]?.[7] ?? p[7]) < p[7] ? [i] : []));
        now.p.forEach((p, seat) => {
          const was = before.p[seat];
          if (!was) return;
          if (seat === mine && p[4] < was[4]) vibrate(HAPTICS.hit, context.settings.haptics);
          if (p[5] > 0 && was[5] === 0) {
            const by = shooters.length === 1 ? shooters[0] : undefined;
            setSaid(
              by !== undefined
                ? t("downBy", { name: names[seat] ?? "", other: names[by] ?? "" })
                : t("downSaid", { name: names[seat] ?? "" }),
            );
          }
        });
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const current: Input[] = [0, 1].map(() => ({ hx: 0, hy: 0, fire: 0 }));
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
    const planeOf = (player: number) => {
      const seat = session.local[player];
      return seat !== undefined ? last?.p[seat] : undefined;
    };
    // Towards the finger, the short way round the sky; else the keys; else straight on.
    const headingOf = (player: number): { hx: number; hy: number } => {
      const pointer = pointers[player];
      const plane = planeOf(player);
      if (pointer && plane) {
        const dx = across(plane[0], pointer.x);
        const dy = across(plane[1], pointer.y);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > PLANE_R) return { hx: dx / d, hy: dy / d };
        return { hx: 0, hy: 0 };
      }
      const key = keys[player] ?? { x: 0, y: 0 };
      return { hx: key.x, hy: key.y };
    };
    const fire = (player: number) => {
      const now = current[player];
      if (now) send(player, { ...now, fire: (now.fire + 1) & 255 });
    };
    const controls = createSplitControls({
      board: sky,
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
        send(player, { ...headingOf(player), fire: current[player]?.fire ?? 0 });
        // A quick tap fires a burst.
        if (!control.pointer && touch) {
          touches[player] = null;
          if (!touch.moved && performance.now() - touch.at < TAP_MS) fire(player);
        }
        if (control.action && !acting[player]) fire(player);
        acting[player] = control.action;
      },
    });

    const read = () => {
      const css = getComputedStyle(sky);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        sky: c("--surface-2"),
        cloud: c("--surface"),
        ink: c("--card-ink"),
        teams: [c("--brand"), c("--accent")],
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

    // Something near an edge is drawn on the far side too, as the sky wraps.
    const wrapped = (x: number, y: number, r: number, paint: (x: number, y: number) => void) => {
      const xs = [x, ...(x < r ? [x + SIZE] : x > SIZE - r ? [x - SIZE] : [])];
      const ys = [y, ...(y < r ? [y + SIZE] : y > SIZE - r ? [y - SIZE] : [])];
      for (const px of xs) for (const py of ys) paint(px, py);
    };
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
    const scale = () => canvas.width / SIZE;

    let frame = 0;
    let lastSteer = 0;
    const draw = (time: number) => {
      // A held finger keeps steering as the plane moves.
      if (time - lastSteer > 80) {
        lastSteer = time;
        pointers.forEach((p, player) => {
          const now = current[player];
          if (p && now) send(player, { ...now, ...headingOf(player) });
        });
      }
      const f = session.frame();
      const k = scale();
      ctx.setTransform(k, 0, 0, canvas.height / SIZE, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors.sky;
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = colors.cloud;
      for (const [x, y, r] of CLOUDS) {
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.ellipse(x + r * 0.6, y - r * 0.25, r * 0.6, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (f) {
        const { previous: a, current: b, alpha } = f;
        b.p.forEach(([x, y, fx, fy, hp, down, safe], seat) => {
          const from = a.p[seat];
          const moving = from?.[5] === 0 && down === 0 ? from : null;
          const px = moving ? wrap(moving[0] + across(moving[0], x) * alpha) : x;
          const py = moving ? wrap(moving[1] + across(moving[1], y) * alpha) : y;
          if (down > 0) {
            // Going down: a puff of smoke that grows and fades.
            const gone = 1 - down / DOWN_TICKS;
            ctx.globalAlpha = Math.max(0, 0.6 * (1 - gone));
            ctx.fillStyle = colors.ink;
            wrapped(px, py, 6, (qx, qy) => {
              ctx.beginPath();
              ctx.arc(qx, qy, 1.5 + gone * 4, 0, Math.PI * 2);
              ctx.fill();
            });
            ctx.globalAlpha = 1;
            return;
          }
          // Can't be hit yet: it blinks, three times a second (half seen, still, with reduced motion).
          if (safe > 0 && !still && Math.floor(safe / 5) % 2 === 1) return;
          ctx.globalAlpha = safe > 0 && still ? 0.45 : 1;
          wrapped(px, py, PLANE_R * 2, (qx, qy) => {
            ctx.setTransform(k, 0, 0, canvas.height / SIZE, 0, 0);
            // In teams, a ring of the team's colour.
            if (teams) {
              ctx.strokeStyle = colors.teams[seat % 2] ?? colors.ink;
              ctx.lineWidth = 0.6;
              ctx.beginPath();
              ctx.arc(qx, qy, PLANE_R + 1.4, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.transform(fx, fy, -fy, fx, qx, qy);
            ctx.fillStyle = colors.seats[seat] ?? colors.ink;
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 0.3;
            ctx.lineJoin = "round";
            shape(WINGS);
            shape(TAIL);
            shape(BODY);
            ctx.setTransform(k, 0, 0, canvas.height / SIZE, 0, 0);
            // Health left, as pips.
            for (let i = 0; i < HEALTH; i++) {
              ctx.fillStyle = i < hp ? colors.ink : "rgba(0, 0, 0, 0.15)";
              ctx.fillRect(qx - PLANE_R + i * 1.3, qy - PLANE_R - 2, 1, 0.6);
            }
          });
        });
        ctx.globalAlpha = 1;
        ctx.setTransform(k, 0, 0, canvas.height / SIZE, 0, 0);
        ctx.fillStyle = BULLET;
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 0.15;
        for (const [x, y] of b.b) {
          ctx.beginPath();
          ctx.arc(x, y, BULLET_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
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
  }, [context, handle, sounds, t, names, teams]);

  const clock = `${String(Math.floor(hud.left / 60))}:${String(hud.left % 60).padStart(2, "0")}`;
  return (
    <div className="gdf">
      <style>{CSS}</style>
      <p className="gdf-hud" aria-hidden="true">
        <strong>{clock}</strong>
        <span>{t("healthShown", { hp: hud.hp, max: HEALTH })}</span>
        <span>
          {teams
            ? t("teamsShown", { mine: hud.mine, theirs: hud.theirs })
            : t("killsShown", { count: hud.kills })}
        </span>
      </p>
      <div
        ref={skyRef}
        className="gdf-sky"
        role="img"
        aria-label={t("skyLabel", { time: clock, hp: hud.hp, count: hud.kills })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gdf-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gdf- prefix; the sky reads the same in every language.
const CSS = `
.gdf { --gdf-w: min(100%, 36rem, calc(100dvh - var(--gk-chrome, 15.5rem))); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gdf-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--gdf-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gdf-hud strong { color: var(--text); font-size: 1.3rem; }
.gdf-sky { direction: ltr; width: var(--gdf-w); aspect-ratio: 1; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gdf-sky canvas { display: block; width: 100%; height: 100%; }
.gdf-hint { width: var(--gdf-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
