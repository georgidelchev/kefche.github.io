// Cell Clash's page styles (HUD, mode screen, notices), added once by mount.ts.
// Scoped by the gcc- prefix. Text over the arena is white on a dark glass,
// whatever the site's theme; the cards use the site's surfaces.
export const CSS = `
.gcc-hud { position: absolute; inset: 0; pointer-events: none; color: #fff; font-size: 0.875rem; line-height: 1.3; }
.gcc-hud button { font: inherit; cursor: pointer; pointer-events: auto; }
.gcc-hud button:focus-visible, .gcc-hud input:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.gcc-chip { background: rgb(8 11 24 / 0.68); border-radius: 0.65rem; padding: 0.35rem 0.55rem; }
.gcc-start { position: absolute; top: 0.5rem; inset-inline-start: 0.5rem; display: grid; justify-items: start; gap: 0.4rem; }
.gcc-stats { display: grid; gap: 0.05rem; min-width: 5.5rem; }
.gcc-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.04em; color: #c8d0ec; }
.gcc-big { font-size: 1.35rem; font-variant-numeric: tabular-nums; line-height: 1.1; }
.gcc-ping { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.75rem; color: #c8d0ec; }
.gcc-dot { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: #3ddc84; }
.gcc-ping[data-quality="fair"] .gcc-dot { background: #ffbe3d; }
.gcc-ping[data-quality="poor"] .gcc-dot { background: #ff5c5c; }
.gcc-map { width: 4.5rem; height: 4.5rem; }
.gcc-map-edge { fill: rgb(8 11 24 / 0.6); stroke: #ff4d6d; stroke-width: 0.05; }
.gcc-map-you { fill: #fff; }
.gcc-icon { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; border: 0; border-radius: 50%; background: rgb(8 11 24 / 0.68); color: #fff; }
.gcc-icon svg { width: 1.4rem; height: 1.4rem; }
.gcc-board { position: absolute; top: 0.5rem; inset-inline-end: 0.5rem; width: 9.75rem; font-size: 0.75rem; background: rgb(8 11 24 / 0.8); }
.gcc-board ol { margin: 0; padding: 0; list-style: none; }
.gcc-yours { border-top: 1px solid rgb(255 255 255 / 0.25); margin-top: 0.2rem !important; padding-top: 0.2rem !important; }
.gcc-row { display: grid; grid-template-columns: 1.4rem minmax(0, 1fr) auto; gap: 0.3rem; padding: 0.05rem 0; }
.gcc-row[data-you] { color: #ffe066; font-weight: 700; }
.gcc-rank { color: #c8d0ec; font-variant-numeric: tabular-nums; }
.gcc-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gcc-name[data-bot] { color: #c8d0ec; }
.gcc-bot { color: #aab3d6; font-size: 0.65rem; }
.gcc-len { font-variant-numeric: tabular-nums; }
.gcc-feed { position: absolute; bottom: 7rem; left: 50%; transform: translateX(-50%); width: min(70%, 22rem); margin: 0; padding: 0; list-style: none; display: grid; gap: 0.25rem; justify-items: center; font-size: 0.8rem; text-align: center; }
.gcc-feed li { background: rgb(8 11 24 / 0.6); border-radius: 0.5rem; padding: 0.15rem 0.5rem; }
.gcc-feed li[data-you] { color: #ffe066; font-weight: 700; }
.gcc-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.gcc-notice { position: absolute; top: 40%; left: 50%; transform: translateX(-50%); margin: 0; padding: 0.6rem 1rem; font-weight: 600; text-align: center; }
.gcc-card { pointer-events: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 1rem; padding: 1rem 1.1rem; box-shadow: 0 10px 30px rgb(0 0 0 / 0.35); }
.gcc-card h2 { margin: 0 0 0.4rem; font-size: 1.15rem; }
.gcc-card p { margin: 0 0 0.6rem; }
.gcc-hint { display: block; color: var(--text-muted); font-size: 0.8rem; }
.gcc-out { position: absolute; inset: 0; display: grid; place-items: center; padding: 1rem; pointer-events: auto; background: rgb(0 0 0 / 0.35); }
.gcc-out .gcc-card { width: min(20rem, 100%); text-align: center; }
.gcc-results { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; margin: 0.4rem 0 1rem; }
.gcc-results dt { color: var(--text-muted); font-size: 0.75rem; }
.gcc-results dd { margin: 0; font-size: 1.2rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.gcc-primary, .gcc-secondary { min-height: 2.75rem; padding: 0 1.1rem; border-radius: 0.7rem; font-weight: 700; }
.gcc-primary { border: 0; background: var(--brand); color: var(--on-brand); }
.gcc-out .gcc-primary { width: 100%; }
.gcc-card .gcc-earned { margin: -0.5rem 0 0.75rem; font-weight: 700; }
/* Kept in the page while empty, so screen readers hear the XP when it comes. */
.gcc-card .gcc-earned:empty { margin: 0; }
.gcc-secondary { border: 1px solid var(--border-strong); background: transparent; color: var(--text); }
.gcc-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; }
.gcc-panel { position: absolute; top: 0.5rem; left: 50%; transform: translateX(-50%); width: min(21rem, calc(100% - 1rem)); }
.gcc-check { display: flex; align-items: flex-start; gap: 0.6rem; margin: 0.4rem 0 0.9rem; }
.gcc-check input { width: 1.25rem; height: 1.25rem; margin: 0.1rem 0 0; accent-color: var(--brand); }
.gcc-check label { font-weight: 600; }
.gcc-check .gcc-hint { font-weight: 400; margin-top: 0.15rem; }
.gcc-editing { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%); width: min(20rem, calc(100% - 1rem)); text-align: center; }
.gcc-editing .gcc-actions { justify-content: center; }
.gcc-screen { position: absolute; inset: 0; display: grid; place-items: center; padding: 1rem; overflow: auto; background: rgb(0 0 0 / 0.4); }
.gcc-screen button { font: inherit; cursor: pointer; }
.gcc-screen button:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.gcc-screen .gcc-card { width: min(22rem, 100%); }
.gcc-modes { display: grid; gap: 0.6rem; margin-top: 0.4rem; }
.gcc-mode { display: grid; gap: 0.15rem; width: 100%; min-height: 4rem; padding: 0.7rem 0.9rem; border: 1px solid var(--border-strong); border-radius: 0.8rem; background: transparent; color: var(--text); text-align: start; }
.gcc-mode strong { font-size: 1.05rem; }
.gcc-mode span { color: var(--text-muted); font-size: 0.85rem; }
.gcc-mode[data-main] { border: 0; background: var(--brand); color: var(--on-brand); }
.gcc-mode[data-main] span { color: var(--on-brand); }
.gcc-skins { min-width: 0; margin: 0.2rem 0 0.75rem; padding: 0; border: 0; }
.gcc-skins legend { margin-bottom: 0.35rem; padding: 0; font-size: 0.9rem; font-weight: 600; }
.gcc-skin-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem; }
.gcc-skin { position: relative; display: grid; place-items: center; min-height: 2.75rem; padding: 0.3rem; border: 1px solid var(--border-strong); border-radius: 0.6rem; background: #0b1020; }
.gcc-skin > svg { grid-area: 1 / 1; }
.gcc-skin-art { width: 100%; max-width: 4rem; height: auto; }
.gcc-skin-art:dir(rtl) { transform: scaleX(-1); }
.gcc-skin[aria-pressed="true"] { border-color: transparent; box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--text); }
.gcc-skin[aria-disabled="true"] { cursor: not-allowed; }
.gcc-skin[aria-disabled="true"] .gcc-skin-art { opacity: 0.5; }
.gcc-skin-lock { position: absolute; top: 0.2rem; inset-inline-start: 0.2rem; width: 1.1rem; height: 1.1rem; padding: 0.15rem; border-radius: 50%; background: #fff; color: #0b1020; }
.gcc-card .gcc-skin-caption { min-height: 1.3em; margin: 0.45rem 0 0; color: var(--text-muted); font-size: 0.85rem; }
.gcc-skin-caption strong { color: var(--text); }
.gcc-joining { display: flex; align-items: center; justify-content: center; gap: 0.6rem; margin: 0; font-weight: 600; }
.gcc-spinner { width: 1.25rem; height: 1.25rem; border-radius: 50%; border: 3px solid var(--border-strong); border-top-color: var(--brand); animation: gcc-spin 0.9s linear infinite; }
@keyframes gcc-spin { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) { .gcc-spinner { animation: none; } }
/* Phones: a narrower board; bots keep their muted colour, and "bot" stays for screen readers. */
@media (max-width: 30rem) {
  .gcc-board { width: 8.25rem; font-size: 0.7rem; padding: 0.3rem 0.45rem; }
  .gcc-row { grid-template-columns: 1.1rem minmax(0, 1fr) auto; gap: 0.25rem; }
  .gcc-bot { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .gcc-stats { min-width: 4.75rem; }
  .gcc-big { font-size: 1.2rem; }
  .gcc-map { width: 3.75rem; height: 3.75rem; }
}
`;
