// Turf Painter's page styles (HUD, mode screen, notices), added once by mount.ts.
// Scoped by the gtp- prefix. Text over the arena is white on a dark glass,
// whatever the site's theme; the cards use the site's surfaces.
export const CSS = `
.gtp-hud { position: absolute; inset: 0; pointer-events: none; color: #fff; font-size: 0.875rem; line-height: 1.3; }
.gtp-hud button { font: inherit; cursor: pointer; pointer-events: auto; }
.gtp-hud button:focus-visible, .gtp-hud input:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.gtp-chip { background: rgb(8 11 24 / 0.68); border-radius: 0.65rem; padding: 0.35rem 0.55rem; }
.gtp-start { position: absolute; top: 0.5rem; inset-inline-start: 0.5rem; display: grid; justify-items: start; gap: 0.4rem; }
.gtp-stats { display: grid; gap: 0.05rem; min-width: 5.5rem; }
.gtp-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.04em; color: #c8d0ec; }
.gtp-big { font-size: 1.35rem; font-variant-numeric: tabular-nums; line-height: 1.1; }
.gtp-charge { display: grid; gap: 0.2rem; font-size: 0.75rem; color: #c8d0ec; }
.gtp-meter { display: block; inline-size: 4.5rem; block-size: 0.3rem; border-radius: 999px; background: rgba(255, 255, 255, 0.18); overflow: hidden; }
.gtp-meter > span { display: block; block-size: 100%; background: #ffd166; }
.gtp-ping { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.75rem; color: #c8d0ec; }
.gtp-dot { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: #3ddc84; }
.gtp-ping[data-quality="fair"] .gtp-dot { background: #ffbe3d; }
.gtp-ping[data-quality="poor"] .gtp-dot { background: #ff5c5c; }
.gtp-map { width: 4.5rem; height: 4.5rem; }
.gtp-map-edge { fill: rgb(8 11 24 / 0.6); stroke: #ff4d6d; stroke-width: 0.05; }
.gtp-map-you { fill: #fff; }
.gtp-icon { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; border: 0; border-radius: 50%; background: rgb(8 11 24 / 0.68); color: #fff; }
.gtp-icon svg { width: 1.4rem; height: 1.4rem; }
.gtp-board { position: absolute; top: 0.5rem; inset-inline-end: 0.5rem; width: 9.75rem; font-size: 0.75rem; background: rgb(8 11 24 / 0.8); }
.gtp-board ol { margin: 0; padding: 0; list-style: none; }
.gtp-yours { border-top: 1px solid rgb(255 255 255 / 0.25); margin-top: 0.2rem !important; padding-top: 0.2rem !important; }
.gtp-row { display: grid; grid-template-columns: 1.4rem minmax(0, 1fr) auto; gap: 0.3rem; padding: 0.05rem 0; }
.gtp-row[data-you] { color: #ffe066; font-weight: 700; }
.gtp-rank { color: #c8d0ec; font-variant-numeric: tabular-nums; }
.gtp-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gtp-name[data-bot] { color: #c8d0ec; }
.gtp-bot { color: #aab3d6; font-size: 0.65rem; }
.gtp-len { font-variant-numeric: tabular-nums; }
.gtp-feed { position: absolute; bottom: 7rem; left: 50%; transform: translateX(-50%); width: min(70%, 22rem); margin: 0; padding: 0; list-style: none; display: grid; gap: 0.25rem; justify-items: center; font-size: 0.8rem; text-align: center; }
.gtp-feed li { background: rgb(8 11 24 / 0.6); border-radius: 0.5rem; padding: 0.15rem 0.5rem; }
.gtp-feed li[data-you] { color: #ffe066; font-weight: 700; }
.gtp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.gtp-notice { position: absolute; top: 40%; left: 50%; transform: translateX(-50%); margin: 0; padding: 0.6rem 1rem; font-weight: 600; text-align: center; }
.gtp-card { pointer-events: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 1rem; padding: 1rem 1.1rem; box-shadow: 0 10px 30px rgb(0 0 0 / 0.35); }
.gtp-card h2 { margin: 0 0 0.4rem; font-size: 1.15rem; }
.gtp-card p { margin: 0 0 0.6rem; }
.gtp-hint { display: block; color: var(--text-muted); font-size: 0.8rem; }
.gtp-out { position: absolute; inset: 0; display: grid; place-items: center; padding: 1rem; pointer-events: auto; background: rgb(0 0 0 / 0.35); }
.gtp-out .gtp-card { width: min(20rem, 100%); text-align: center; }
.gtp-results { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; margin: 0.4rem 0 1rem; }
.gtp-results dt { color: var(--text-muted); font-size: 0.75rem; }
.gtp-results dd { margin: 0; font-size: 1.2rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.gtp-primary, .gtp-secondary { min-height: 2.75rem; padding: 0 1.1rem; border-radius: 0.7rem; font-weight: 700; }
.gtp-primary { border: 0; background: var(--brand); color: var(--on-brand); }
.gtp-out .gtp-primary { width: 100%; }
.gtp-card .gtp-earned { margin: -0.5rem 0 0.75rem; font-weight: 700; }
/* Kept in the page while empty, so screen readers hear the XP when it comes. */
.gtp-card .gtp-earned:empty { margin: 0; }
.gtp-secondary { border: 1px solid var(--border-strong); background: transparent; color: var(--text); }
.gtp-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; }
.gtp-panel { position: absolute; top: 0.5rem; left: 50%; transform: translateX(-50%); width: min(21rem, calc(100% - 1rem)); }
.gtp-check { display: flex; align-items: flex-start; gap: 0.6rem; margin: 0.4rem 0 0.9rem; }
.gtp-check input { width: 1.25rem; height: 1.25rem; margin: 0.1rem 0 0; accent-color: var(--brand); }
.gtp-check label { font-weight: 600; }
.gtp-check .gtp-hint { font-weight: 400; margin-top: 0.15rem; }
.gtp-editing { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%); width: min(20rem, calc(100% - 1rem)); text-align: center; }
.gtp-editing .gtp-actions { justify-content: center; }
.gtp-screen { position: absolute; inset: 0; display: grid; place-items: center; padding: 1rem; overflow: auto; background: rgb(0 0 0 / 0.4); }
.gtp-screen button { font: inherit; cursor: pointer; }
.gtp-screen button:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.gtp-screen .gtp-card { width: min(22rem, 100%); }
.gtp-modes { display: grid; gap: 0.6rem; margin-top: 0.4rem; }
.gtp-mode { display: grid; gap: 0.15rem; width: 100%; min-height: 4rem; padding: 0.7rem 0.9rem; border: 1px solid var(--border-strong); border-radius: 0.8rem; background: transparent; color: var(--text); text-align: start; }
.gtp-mode strong { font-size: 1.05rem; }
.gtp-mode span { color: var(--text-muted); font-size: 0.85rem; }
.gtp-mode[data-main] { border: 0; background: var(--brand); color: var(--on-brand); }
.gtp-mode[data-main] span { color: var(--on-brand); }
.gtp-skins { min-width: 0; margin: 0.2rem 0 0.75rem; padding: 0; border: 0; }
.gtp-skins legend { margin-bottom: 0.35rem; padding: 0; font-size: 0.9rem; font-weight: 600; }
.gtp-skin-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem; }
.gtp-skin { position: relative; display: grid; place-items: center; min-height: 2.75rem; padding: 0.3rem; border: 1px solid var(--border-strong); border-radius: 0.6rem; background: #0b1020; }
.gtp-skin > svg { grid-area: 1 / 1; }
.gtp-skin-art { width: 100%; max-width: 4rem; height: auto; }
.gtp-skin-art:dir(rtl) { transform: scaleX(-1); }
.gtp-skin[aria-pressed="true"] { border-color: transparent; box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--text); }
.gtp-skin[aria-disabled="true"] { cursor: not-allowed; }
.gtp-skin[aria-disabled="true"] .gtp-skin-art { opacity: 0.5; }
.gtp-skin-lock { position: absolute; top: 0.2rem; inset-inline-start: 0.2rem; width: 1.1rem; height: 1.1rem; padding: 0.15rem; border-radius: 50%; background: #fff; color: #0b1020; }
.gtp-card .gtp-skin-caption { min-height: 1.3em; margin: 0.45rem 0 0; color: var(--text-muted); font-size: 0.85rem; }
.gtp-skin-caption strong { color: var(--text); }
.gtp-joining { display: flex; align-items: center; justify-content: center; gap: 0.6rem; margin: 0; font-weight: 600; }
.gtp-spinner { width: 1.25rem; height: 1.25rem; border-radius: 50%; border: 3px solid var(--border-strong); border-top-color: var(--brand); animation: gtp-spin 0.9s linear infinite; }
@keyframes gtp-spin { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) { .gtp-spinner { animation: none; } }
/* Phones: a narrower board; bots keep their muted colour, and "bot" stays for screen readers. */
@media (max-width: 30rem) {
  .gtp-board { width: 8.25rem; font-size: 0.7rem; padding: 0.3rem 0.45rem; }
  .gtp-row { grid-template-columns: 1.1rem minmax(0, 1fr) auto; gap: 0.25rem; }
  .gtp-bot { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .gtp-stats { min-width: 4.75rem; }
  .gtp-big { font-size: 1.2rem; }
  .gtp-map { width: 3.75rem; height: 3.75rem; }
}
`;
