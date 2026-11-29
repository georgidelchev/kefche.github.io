// Asteroid Blaster: the rock field on a Canvas, standing up, the wave and
// lives (together) or everyone's points (versus) above. A ship flies to the
// finger (or the mouse, held, or the keys) and fires by itself. Alone or
// with bots the match runs here; online the arena server runs it and this
// draws its snapshots, with your own ship drawn where your finger takes it
// straight away. Two on one device: each has the half of the screen on
// their side to point in.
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
  HEIGHT,
  ROCK_R,
  SHIP_R,
  SHIP_SPEED,
  WIDTH,
  across,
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

/** The seats' names in the HUD (stable keys). */
const SEATS = ["seat-1", "seat-2", "seat-3", "seat-4"];

/** A rock's outline: eight points at these fractions of its radius. */
const JAG = [1, 0.82, 0.95, 0.78, 1, 0.86, 0.92, 0.8];

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const [config] = useState(() => configFrom(context.match?.config));
  const [names] = useState(() => context.match?.names ?? [""]);
  const [hud, setHud] = useState({ wave: 1, lives: 0, scores: [] as number[] });
  const [said, setSaid] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const field = fieldRef.current;
    if (!canvas || !field) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = context.settings.reducedMotion;
    let last: { wave: number; lives: number; scores: number[] } | null = null;
    const session = createMatchSession(context, {
      engine,
      bots,
      config,
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        const sound = (["", "shot", "rock", "ship", "wave"] as const)[now.h];
        if (sound) sounds.play(sound);
        const mine = session.local[0];
        const meNow = mine !== undefined ? now.p[mine] : undefined;
        if (now.h === 3 && meNow && meNow[2] > 0) vibrate(HAPTICS.hit, context.settings.haptics);
        const scores = now.p.map((p) => p[4]);
        const lives = now.m === 0 ? now.v : (meNow?.[3] ?? 0);
        if (now.l === last?.wave && lives === last.lives && scores.join() === last.scores.join()) {
          return;
        }
        if (last && now.l !== last.wave) {
          setSaid(t("waveSaid", { wave: now.l, waves: config.waves }));
        } else if (last && lives < last.lives) setSaid(t("livesSaid", { lives }));
        last = { wave: now.l, lives, scores };
        setHud(last);
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const predicted = {
      x: null as number | null,
      y: 0,
      target: null as { x: number; y: number } | null,
      dx: 0,
      dy: 0,
    };
    const controls = createSplitControls({
      board: field,
      players: people,
      split: "sides",
      onChange: (player, control: PlayerControl) => {
        const seat = session.local[player];
        if (seat === undefined) return;
        const target = control.pointer
          ? { x: control.pointer.x * WIDTH, y: control.pointer.y * HEIGHT }
          : null;
        session.setInput(seat, { target, dx: control.x, dy: control.y });
        if (player === 0) {
          predicted.target = target;
          predicted.dx = control.x;
          predicted.dy = control.y;
        }
      },
    });

    const read = () => {
      const css = getComputedStyle(field);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        back: c("--surface-2"),
        rock: c("--text-muted"),
        rockEdge: c("--text"),
        shot: c("--text"),
        seats: [c("--player-1"), c("--player-2"), c("--player-3"), c("--player-4")],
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

    // Something near an edge is drawn on the far side too, as the field wraps.
    const wrapped = (x: number, y: number, r: number, paint: (x: number, y: number) => void) => {
      const xs = x < r ? [0, WIDTH] : x > WIDTH - r ? [0, -WIDTH] : [0];
      const ys = y < r ? [0, HEIGHT] : y > HEIGHT - r ? [0, -HEIGHT] : [0];
      for (const ox of xs) for (const oy of ys) paint(x + ox, y + oy);
    };

    let frame = 0;
    let lastTime = performance.now();
    const blend = (a: number, b: number, k: number, size: number) => a + across(a, b, size) * k;
    const draw = (time: number) => {
      const dt = Math.min(0.1, (time - lastTime) / 1000);
      lastTime = time;
      const f = session.frame();
      ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
      ctx.fillStyle = colors.back;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // Rocks: between snapshots when the same rocks are there, as they are otherwise.
        const same = a.r.length === b.r.length;
        b.r.forEach(([x, y, size], i) => {
          const from = same ? a.r[i] : undefined;
          const rx = from ? blend(from[0], x, alpha, WIDTH) : x;
          const ry = from ? blend(from[1], y, alpha, HEIGHT) : y;
          const r = ROCK_R[size as 0 | 1 | 2];
          wrapped(rx, ry, r, (px, py) => {
            ctx.fillStyle = colors.rock;
            ctx.strokeStyle = colors.rockEdge;
            ctx.lineWidth = 0.35;
            ctx.beginPath();
            JAG.forEach((k, j) => {
              const angle = (j / JAG.length) * Math.PI * 2 + i * 0.7;
              const vx = px + Math.cos(angle) * r * k;
              const vy = py + Math.sin(angle) * r * k;
              if (j === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          });
        });
        ctx.fillStyle = colors.shot;
        for (const [x, y] of b.t) {
          ctx.beginPath();
          ctx.arc(x, y, 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        // Ships pointing at the nearest rock; one just hit blinks. Your own online moves as you do.
        b.p.forEach(([x, y, safe, , , out], seat) => {
          if (out) return;
          // Can't be hit yet: it blinks, three times a second (half seen, still, with reduced motion).
          if (safe > 0 && !still && Math.floor(safe / 5) % 2 === 1) return;
          ctx.globalAlpha = safe > 0 && still ? 0.45 : 1;
          const from = a.p[seat];
          let sx = from ? blend(from[0], x, alpha, WIDTH) : x;
          let sy = from ? blend(from[1], y, alpha, HEIGHT) : y;
          if (session.online && session.local[0] === seat) {
            if (
              predicted.x === null ||
              Math.abs(across(predicted.x, x, WIDTH)) + Math.abs(across(predicted.y, y, HEIGHT)) >
                10
            ) {
              predicted.x = x;
              predicted.y = y;
            }
            const wx = predicted.target
              ? across(predicted.x, predicted.target.x, WIDTH)
              : predicted.dx * WIDTH;
            const wy = predicted.target
              ? across(predicted.y, predicted.target.y, HEIGHT)
              : predicted.dy * WIDTH;
            const len = Math.sqrt(wx * wx + wy * wy) || 1;
            const step = Math.min(len, SHIP_SPEED * dt);
            predicted.x = (((predicted.x + (wx / len) * step) % WIDTH) + WIDTH) % WIDTH;
            predicted.y = (((predicted.y + (wy / len) * step) % HEIGHT) + HEIGHT) % HEIGHT;
            sx = predicted.x;
            sy = predicted.y;
          }
          let nx = 0;
          let ny = -1;
          let best = Infinity;
          for (const [rx, ry] of b.r) {
            const dx = across(sx, rx, WIDTH);
            const dy = across(sy, ry, HEIGHT);
            const d = dx * dx + dy * dy;
            if (d < best) {
              best = d;
              const len = Math.sqrt(d) || 1;
              nx = dx / len;
              ny = dy / len;
            }
          }
          ctx.fillStyle = colors.seats[seat] ?? colors.shot;
          ctx.strokeStyle = colors.ring;
          ctx.lineWidth = 0.3;
          ctx.beginPath();
          ctx.moveTo(sx + nx * SHIP_R * 1.4, sy + ny * SHIP_R * 1.4);
          ctx.lineTo(sx - nx * SHIP_R - ny * SHIP_R, sy - ny * SHIP_R + nx * SHIP_R);
          ctx.lineTo(sx - nx * SHIP_R * 0.4, sy - ny * SHIP_R * 0.4);
          ctx.lineTo(sx - nx * SHIP_R + ny * SHIP_R, sy - ny * SHIP_R - nx * SHIP_R);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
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
  }, [context, handle, sounds, t, config]);

  const versus = config.mode === "versus";
  return (
    <div className="gab">
      <style>{CSS}</style>
      <p className="gab-hud" aria-hidden="true">
        <span>{t("waveShown", { wave: hud.wave, waves: config.waves })}</span>
        {versus ? (
          hud.scores.map((score, seat) => (
            <span key={SEATS[seat]} className="gab-score">
              <span
                className="gab-dot"
                style={{ background: `var(--player-${String(seat + 1)})` }}
              />
              <strong>{score.toLocaleString(context.locale)}</strong>
            </span>
          ))
        ) : (
          <>
            <span>{t("livesShown", { lives: hud.lives })}</span>
            <strong>{hud.scores.reduce((s, x) => s + x, 0).toLocaleString(context.locale)}</strong>
          </>
        )}
      </p>
      <div
        ref={fieldRef}
        className="gab-field"
        role="img"
        aria-label={
          versus
            ? t("fieldVersusLabel", {
                wave: hud.wave,
                waves: config.waves,
                scores: hud.scores.map((s, i) => `${names[i] ?? ""} ${String(s)}`).join(", "),
              })
            : t("fieldLabel", { wave: hud.wave, waves: config.waves, lives: hud.lives })
        }
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gab-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gab- prefix; the field reads the same in every language.
const CSS = `
.gab { --gab-w: min(100%, 27rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gab-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 0.75rem; width: var(--gab-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gab-hud strong { color: var(--text); font-size: 1.2rem; }
.gab-score { display: inline-flex; align-items: center; gap: 0.3rem; }
.gab-dot { width: 0.6rem; height: 0.6rem; border-radius: 50%; }
.gab-field { direction: ltr; width: var(--gab-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gab-field canvas { display: block; width: 100%; height: 100%; }
.gab-hint { width: var(--gab-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
