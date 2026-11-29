// Space Defenders: the formation, the bunkers and the ships on a Canvas,
// standing up, with the wave, lives and score above. A ship follows the
// finger (or the mouse, or the keys) within its lane and fires by itself.
// Alone or with a bot partner the match runs here; online the arena server
// runs it and this draws its snapshots, with your own ship drawn where your
// finger takes it straight away. Two on one device: each has the half of the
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
  ALIEN_H,
  ALIEN_W,
  BLOCK,
  COLS,
  HEIGHT,
  SHIP_H,
  SHIP_SPEED,
  SHIP_W,
  SHIP_Y,
  WIDTH,
  alienX,
  alienY,
  bots,
  bunkers,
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

/** The invaders' colours by row, from the category palette. */
const ROW_TOKENS = ["--cat-party", "--cat-arcade", "--cat-arcade", "--cat-sports"];
const BLOCKS = bunkers();

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const waves = configFrom(context.match?.config).waves;
  const [hud, setHud] = useState({ wave: 1, lives: 3, score: 0 });
  const [said, setSaid] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const sky = skyRef.current;
    if (!canvas || !sky) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = context.settings.reducedMotion;
    let last: { wave: number; lives: number; score: number } | null = null;
    const session = createMatchSession(context, {
      engine,
      bots,
      config: configFrom(context.match?.config),
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        const sound = (["", "shot", "alien", "block", "ship", "wave"] as const)[now.h];
        if (sound) sounds.play(sound);
        if (now.h === 4) vibrate(HAPTICS.hit, context.settings.haptics);
        if (now.l === last?.wave && now.v === last.lives && now.s === last.score) return;
        if (last && now.l !== last.wave) setSaid(t("waveSaid", { wave: now.l, waves }));
        else if (last && now.v < last.lives) setSaid(t("livesSaid", { lives: now.v }));
        last = { wave: now.l, lives: now.v, score: now.s };
        setHud(last);
      },
    });
    handle.attach(session);

    const seats = Math.max(1, context.match?.seats.length ?? 1);
    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    const predicted = { x: null as number | null, target: null as number | null, dx: 0 };
    const controls = createSplitControls({
      board: sky,
      players: people,
      split: "sides",
      onChange: (player, control: PlayerControl) => {
        const seat = session.local[player];
        if (seat === undefined) return;
        const target = control.pointer ? control.pointer.x * WIDTH : null;
        session.setInput(seat, { target, dx: control.x });
        if (player === 0) {
          predicted.target = target;
          predicted.dx = control.x;
        }
      },
    });

    const read = () => {
      const css = getComputedStyle(sky);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        back: c("--surface-2"),
        text: c("--text"),
        muted: c("--text-muted"),
        bunker: c("--success"),
        bomb: c("--danger"),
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

    const ROWS_LAST = ROW_TOKENS.length - 1;
    // kefche's own invaders: a crown (top row), orbs, and darts (bottom row).
    const alien = (x: number, y: number, row: number, flap: boolean) => {
      ctx.fillStyle = colors.rows[row] ?? colors.text;
      ctx.beginPath();
      if (row === 0) {
        ctx.moveTo(x, y + ALIEN_H);
        ctx.lineTo(x, y + 0.6);
        ctx.lineTo(x + ALIEN_W * 0.25, y + 1.4);
        ctx.lineTo(x + ALIEN_W / 2, y);
        ctx.lineTo(x + ALIEN_W * 0.75, y + 1.4);
        ctx.lineTo(x + ALIEN_W, y + 0.6);
        ctx.lineTo(x + ALIEN_W, y + ALIEN_H);
      } else if (row === ROWS_LAST) {
        ctx.moveTo(x + ALIEN_W / 2, y + ALIEN_H);
        ctx.lineTo(x, y + (flap ? 0.4 : 1));
        ctx.lineTo(x + ALIEN_W / 2, y + 1.2);
        ctx.lineTo(x + ALIEN_W, y + (flap ? 0.4 : 1));
      } else {
        ctx.ellipse(
          x + ALIEN_W / 2,
          y + ALIEN_H / 2,
          ALIEN_W / 2,
          ALIEN_H / 2.2,
          0,
          0,
          Math.PI * 2,
        );
      }
      ctx.closePath();
      ctx.fill();
      // Eyes.
      ctx.fillStyle = colors.ring;
      for (const ex of [0.36, 0.64]) {
        ctx.beginPath();
        ctx.arc(x + ALIEN_W * ex, y + ALIEN_H * 0.55, 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    };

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
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // The formation, between the last two snapshots (a new wave jumps).
        const fresh = Math.abs(b.f[1] - a.f[1]) > 4;
        const fx = fresh ? b.f[0] : lerp(a.f[0], b.f[0], alpha);
        const fy = fresh ? b.f[1] : lerp(a.f[1], b.f[1], alpha);
        const flap = Math.floor(time / 400) % 2 === 0;
        for (let i = 0; i < b.a.length; i++) {
          if (b.a[i] !== "1") continue;
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          alien(alienX(fx, col), alienY(fy, row), row, flap);
        }
        // Bunkers, fading as they wear.
        ctx.fillStyle = colors.bunker;
        BLOCKS.forEach((block, i) => {
          const hp = Number(b.k[i] ?? "0");
          if (hp <= 0) return;
          ctx.globalAlpha = 0.35 + hp * 0.2;
          ctx.fillRect(block.x, block.y, BLOCK, BLOCK);
        });
        ctx.globalAlpha = 1;
        // Shots up and bombs down.
        ctx.fillStyle = colors.text;
        for (const [x, y] of b.t) ctx.fillRect(x - 0.2, y, 0.4, 1.6);
        ctx.strokeStyle = colors.bomb;
        ctx.lineWidth = 0.35;
        for (const [x, y] of b.b) {
          ctx.beginPath();
          ctx.moveTo(x, y - 1.4);
          ctx.lineTo(x + 0.4, y - 0.9);
          ctx.lineTo(x - 0.4, y - 0.4);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        // Ships; one just hit blinks. Your own online moves as you do.
        b.p.forEach(([x, safe], seat) => {
          // Can't be hit yet: it blinks, three times a second (half seen, still, with reduced motion).
          if (safe > 0 && !still && Math.floor(safe / 5) % 2 === 1) return;
          ctx.globalAlpha = safe > 0 && still ? 0.45 : 1;
          let sx = lerp(a.p[seat]?.[0] ?? x, x, alpha);
          if (session.online && session.local[0] === seat) {
            const { x0, x1 } = lane(seat, seats);
            predicted.x ??= x;
            if (Math.abs(predicted.x - x) > 10) predicted.x = x;
            // Towards the finger, or the way the keys point, at the ship's speed.
            const want =
              predicted.target !== null ? predicted.target - predicted.x : predicted.dx * WIDTH;
            const step = Math.max(-SHIP_SPEED * dt, Math.min(SHIP_SPEED * dt, want));
            predicted.x = Math.max(x0, Math.min(x1, predicted.x + step));
            sx = predicted.x;
          }
          ctx.fillStyle = colors.seats[seat] ?? colors.text;
          ctx.beginPath();
          ctx.moveTo(sx, SHIP_Y - SHIP_H);
          ctx.lineTo(sx + SHIP_W / 2, SHIP_Y);
          ctx.lineTo(sx - SHIP_W / 2, SHIP_Y);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(sx - SHIP_W / 2, SHIP_Y - 0.4, SHIP_W, 0.8);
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
  }, [context, handle, sounds, t, waves]);

  return (
    <div className="gsd">
      <style>{CSS}</style>
      <p className="gsd-hud" aria-hidden="true">
        <span>{t("waveShown", { wave: hud.wave, waves })}</span>
        <span>{t("livesShown", { lives: hud.lives })}</span>
        <strong>{hud.score.toLocaleString(context.locale)}</strong>
      </p>
      <div
        ref={skyRef}
        className="gsd-sky"
        role="img"
        aria-label={t("skyLabel", { wave: hud.wave, waves, lives: hud.lives, score: hud.score })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gsd-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gsd- prefix; the sky reads the same in every language.
const CSS = `
.gsd { --gsd-w: min(100%, 27rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(WIDTH / HEIGHT)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gsd-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--gsd-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gsd-hud strong { color: var(--text); font-size: 1.3rem; }
.gsd-sky { direction: ltr; width: var(--gsd-w); aspect-ratio: ${String(WIDTH)} / ${String(HEIGHT)}; border-radius: 1rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gsd-sky canvas { display: block; width: 100%; height: 100%; }
.gsd-hint { width: var(--gsd-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
