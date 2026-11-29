// Tank Battle: the walled arena on a Canvas, the clock and your armour
// above. Hold a finger (or the mouse) where you want to drive; a quick tap
// fires towards the tap, and a second finger, Space or Enter fires the way
// the tank faces (the arrows or WASD drive too). Against bots the match runs
// here; online the arena server runs it and this draws its snapshots. Two
// on one device: each has the half of the screen on their side.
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
  HEALTH,
  SHELL_R,
  SIZE,
  TANK_R,
  WALLS,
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

const SHELL = "#f2b233";
/** A touch shorter than this, that hardly moved, is a tap (a shot towards it). */
const TAP_MS = 220;
const TAP_MOVE = 0.03;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const [teams] = useState(() => configFrom(context.match?.config).mode === "teams");
  const [hud, setHud] = useState({ left: 180, hp: HEALTH, in: 0 });
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const arena = arenaRef.current;
    if (!canvas || !arena) return;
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
        const sound = (["", "fire", "bounce", "hit", "out"] as const)[now.h];
        if (sound) sounds.play(sound);
        const mine = session.local[0];
        const me = mine !== undefined ? now.k[mine] : undefined;
        setHud({ left: now.t, hp: me ? me[4] : 0, in: now.k.filter((k) => k[6] === 0).length });
        if (!before) return;
        now.k.forEach((k, seat) => {
          const was = before.k[seat];
          if (!was) return;
          if (seat === mine && k[4] < was[4]) vibrate(HAPTICS.hit, context.settings.haptics);
          if (k[6] === 1 && was[6] === 0) setSaid(t("outSaid", { name: names[seat] ?? "" }));
        });
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const current: Input[] = [0, 1].map(() => ({ mx: 0, my: 0, ax: 0, ay: 0, fire: 0 }));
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
    const tankOf = (player: number) => {
      const seat = session.local[player];
      return seat !== undefined ? last?.k[seat] : undefined;
    };
    const driveOf = (player: number): { mx: number; my: number } => {
      const pointer = pointers[player];
      const tank = tankOf(player);
      if (pointer && tank) {
        const dx = pointer.x - tank[0];
        const dy = pointer.y - tank[1];
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const k = Math.min(1, d / (TANK_R * 2)) / d;
        return { mx: dx * k, my: dy * k };
      }
      const key = keys[player] ?? { x: 0, y: 0 };
      return { mx: key.x, my: key.y };
    };
    const fire = (player: number, at: { x: number; y: number } | null) => {
      const now = current[player];
      const tank = tankOf(player);
      if (!now) return;
      let ax = 0;
      let ay = 0;
      if (at && tank) {
        const dx = at.x - tank[0];
        const dy = at.y - tank[1];
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        ax = dx / d;
        ay = dy / d;
      }
      send(player, { ...now, ax, ay, fire: (now.fire + 1) & 255 });
    };
    const controls = createSplitControls({
      board: arena,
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
        const now = current[player];
        send(player, {
          ...driveOf(player),
          ax: now?.ax ?? 0,
          ay: now?.ay ?? 0,
          fire: now?.fire ?? 0,
        });
        // A quick tap fires towards it (and the tank stays put).
        if (!control.pointer && touch) {
          touches[player] = null;
          if (!touch.moved && performance.now() - touch.at < TAP_MS) {
            const stop = current[player];
            if (stop) send(player, { ...stop, mx: 0, my: 0 });
            fire(player, { x: touch.x * SIZE, y: touch.y * SIZE });
          }
        }
        if (control.action && !acting[player]) fire(player, null);
        acting[player] = control.action;
      },
    });

    const read = () => {
      const css = getComputedStyle(arena);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        floor: c("--surface-2"),
        wall: c("--border-strong"),
        ink: c("--card-ink"),
        eye: c("--card-face"),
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

    let frame = 0;
    let lastSteer = 0;
    const draw = (time: number) => {
      if (time - lastSteer > 80) {
        lastSteer = time;
        pointers.forEach((p, player) => {
          const now = current[player];
          if (p && now) send(player, { ...now, ...driveOf(player) });
        });
      }
      const f = session.frame();
      ctx.setTransform(canvas.width / SIZE, 0, 0, canvas.height / SIZE, 0, 0);
      ctx.fillStyle = colors.floor;
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = colors.wall;
      for (const [x, y, w, h] of WALLS) ctx.fillRect(x, y, w, h);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        b.k.forEach(([x, y, fx, fy, hp, safe, out], seat) => {
          if (out) return;
          // Can't be hit yet: it blinks, three times a second (half seen, still, with reduced motion).
          if (safe > 0 && !still && Math.floor(safe / 5) % 2 === 1) return;
          ctx.globalAlpha = safe > 0 && still ? 0.45 : 1;
          const from = a.k[seat];
          const px = from ? from[0] + (x - from[0]) * alpha : x;
          const py = from ? from[1] + (y - from[1]) * alpha : y;
          // In teams, a ring of the team's colour.
          if (teams) {
            ctx.strokeStyle = colors.teams[seat % 2] ?? colors.ink;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.arc(px, py, TANK_R + 1, 0, Math.PI * 2);
            ctx.stroke();
          }
          // The barrel, the body, the turret.
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 1.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + fx * TANK_R * 1.6, py + fy * TANK_R * 1.6);
          ctx.stroke();
          ctx.fillStyle = colors.seats[seat] ?? colors.ink;
          ctx.lineWidth = 0.35;
          ctx.beginPath();
          ctx.roundRect(px - TANK_R, py - TANK_R, TANK_R * 2, TANK_R * 2, 0.8);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, py, TANK_R * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Armour left, as pips.
          for (let i = 0; i < HEALTH; i++) {
            ctx.fillStyle = i < hp ? colors.ink : "rgba(0, 0, 0, 0.15)";
            ctx.fillRect(px - TANK_R + i * 1.9, py - TANK_R - 1.4, 1.4, 0.7);
          }
        });
        ctx.globalAlpha = 1;
        ctx.fillStyle = SHELL;
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 0.2;
        for (const [x, y] of b.s) {
          ctx.beginPath();
          ctx.arc(x, y, SHELL_R, 0, Math.PI * 2);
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
    <div className="gtb">
      <style>{CSS}</style>
      <p className="gtb-hud" aria-hidden="true">
        <strong>{clock}</strong>
        <span>{t("armourShown", { hp: hud.hp, max: HEALTH })}</span>
        <span>{t("inShown", { count: hud.in })}</span>
      </p>
      <div
        ref={arenaRef}
        className="gtb-arena"
        role="img"
        aria-label={t("arenaLabel", { time: clock, hp: hud.hp, count: hud.in })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gtb-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gtb- prefix; the arena reads the same in every language.
const CSS = `
.gtb { --gtb-w: min(100%, 36rem, calc(100dvh - var(--gk-chrome, 15.5rem))); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gtb-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--gtb-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gtb-hud strong { color: var(--text); font-size: 1.3rem; }
.gtb-arena { direction: ltr; width: var(--gtb-w); aspect-ratio: 1; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gtb-arena canvas { display: block; width: 100%; height: 100%; }
.gtb-hint { width: var(--gtb-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
