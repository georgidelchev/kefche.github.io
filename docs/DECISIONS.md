# Architecture Decision Records

Short ADRs: context, decision, consequences. Newest last. Never rewrite an accepted ADR; supersede it with a new one.

---

## ADR-0001: pnpm 12 workspaces, with Node.js pinned by pnpm

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** The spec requires a pnpm monorepo with exact versions. The owner's machine had an older Node 24 (24.15.0) and no admin rights to install globally. pnpm 11+ blocks dependency build scripts by default and supports a release-age gate.

**Decision.**

- pnpm 12.14.0 via `packageManager`, activated with Corepack.
- Node.js 24.22.1 (Active LTS) via `devEngines.runtime` with `onFail: download`. pnpm downloads it, records per-platform checksums in the lockfile, and runs all scripts with it. `.nvmrc` mirrors it for other tools.
- `saveExact: true`, and `minimumReleaseAge: 1440` set explicitly so it is strict: a version newer than 24 h fails resolution instead of silently falling back.
- Build scripts are allowed only per package in `allowBuilds` (esbuild, workerd and supabase allowed; unrs-resolver denied).
- Plain `pnpm -r --if-present` scripts with no task runner (Turborepo/Nx) until build times justify one.

**Consequences.** CI and every machine run the same Node without manual installs. Brand-new releases can't be added the same day. Each new package that needs a build script requires a reviewed `allowBuilds` entry.

---

## ADR-0002: Astro 7 with React islands, static-first

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** SEO pages (100 games × 11 locales) should be static. A few routes (public profiles, room invites) need on-demand rendering for link previews.

**Decision.** Astro 7.4 (Vite 8, Rust compiler) with `@astrojs/react` 7.1 and `@astrojs/cloudflare` 14.4. Output stays `static`, and individual routes opt into on-demand rendering later. The adapter is configured with `imageService: "compile"` (build-time optimization) and Astro sessions are off (`session: false`), so no Cloudflare Images or KV bindings are provisioned. Auth sessions belong to Supabase.

**Consequences.** Near-zero JS on content pages by default. `astro dev`/`astro preview` run on workerd, matching production. Astro 7's Rust compiler rejects invalid HTML (unclosed tags, bad nesting).

---

## ADR-0003: Host on Cloudflare Workers (static assets), deploy from GitHub Actions

**Date:** 2026-10-21 · **Status:** Accepted (owner approved Workers instead of Pages)

**Context.** The spec says Cloudflare Pages. `@astrojs/cloudflare` v13+ no longer supports Pages; it targets Workers with static assets, which is also where Cloudflare is moving Pages users. Workers static assets support `_headers` and `_redirects`. Workers Builds (Cloudflare's Git integration) preinstalls pnpm 10, which can't read our pnpm 12 lockfile, and it doesn't wait for our checks.

**Decision.** Deploy the `kefche` Worker with Wrangler from the CI workflow after lint/typecheck/build pass: `wrangler deploy` on `main` and `wrangler versions upload --preview-alias pr-<n>` for same-repo PRs. Credentials are the repo variable `CLOUDFLARE_ACCOUNT_ID` and the secret `CLOUDFLARE_API_TOKEN`. The deploy job is skipped until both exist.

**Consequences.** One toolchain for check and deploy, and deploys are gated on green checks. `_headers` covers static assets only, so on-demand routes must set security headers in middleware. Free plan: static asset requests are free; Worker invocations count toward the daily request limit.

---

## ADR-0004: Tailwind CSS 4 with CSS-variable design tokens

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** We need light/dark/system themes without a flash, tokens shared by the app and games, and RTL support.

**Decision.** Tailwind 4.3 via `@tailwindcss/vite`. Tokens are plain CSS variables in `@kefche/ui/tokens.css`: a light set on `:root`, and a dark set under `prefers-color-scheme: dark` (unless `data-theme="light"`) and under `[data-theme="dark"]`. `@kefche/ui/theme.css` maps them to Tailwind colors with `@theme inline`, so utilities switch with the theme and `dark:` variants aren't needed for colors.

**Consequences.** Theme switching is just an attribute change. `@theme inline` doesn't emit `--color-*` aliases, so hand-written CSS uses the raw token variables.

---

## ADR-0005: TypeScript 6.0, not 7

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** TypeScript 7 (native) is the latest release, but `typescript-eslint` 8.72 supports `<6.1` and `@astrojs/check` supports `^5 || ^6`.

**Decision.** Pin TypeScript 6.0.3 everywhere. The base tsconfig avoids options deprecated in 6.0 (no `baseUrl`, `moduleResolution: bundler`). Revisit when both tools support 7.

**Consequences.** Type-aware linting and `astro check` work. The upgrade later should be small because no deprecated options are used.

---

## ADR-0006: ESLint 10 and plugin choices

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** The spec asks for typescript-eslint strict, React, jsx-a11y and import-order rules with zero warnings. On ESLint 10, `eslint-plugin-react` and `eslint-plugin-jsx-a11y` don't support it, and `eslint-plugin-astro` 3 requires ESLint ≥ 10.

**Decision.** One flat config run from the root (`packages/config/eslint-preset.js`): typescript-eslint `strictTypeChecked` + `stylisticTypeChecked` with the project service; `@eslint-react/eslint-plugin` `strict-type-checked` (the maintained React plugin for flat config and ESLint 10) + `eslint-plugin-react-hooks`; `eslint-plugin-jsx-a11y-x` `strict` (an ESLint 10 fork of jsx-a11y, also used by eslint-plugin-astro); `eslint-plugin-import-x` for ordering; `eslint-plugin-astro` recommended + jsx-a11y-strict; `eslint-config-prettier` last. `dangerouslySetInnerHTML` and `set:html` are errors. Type-aware rules are disabled inside `.astro` files, whose virtual script files belong to no tsconfig program, so logic belongs in `.ts`.

**Consequences.** Full type-aware linting for TS/TSX. Unresolved-import checks are left to TypeScript.

---

## ADR-0007: Supabase publishable keys instead of the legacy anon key

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** The spec says to use the "anon key" in the client. Supabase replaced it with publishable keys (`sb_publishable_…`) and secret keys (`sb_secret_…`), and is deprecating the legacy JWT keys by the end of 2026.

**Decision.** The client uses `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which has the same role as the anon key. Env validation rejects anything not starting with `sb_publishable_`, so a secret key can't be bundled by mistake.

**Consequences.** Same security model (RLS-protected, safe to expose). Edge Functions will use the secret key from function secrets.

---

## ADR-0008: Self-hosted fonts via the Astro Fonts API

**Date:** 2026-10-21 · **Status:** Accepted (final faces confirmed with the logo, Phase 1 step 7)

**Context.** SPEC §5/§6.4 asks for one legible variable UI font (Latin, Cyrillic, Greek), a playful display face (Latin, Cyrillic), Noto subsets only for the active script, and no CJK webfonts. Loading fonts from Google's CDN sends visitor IPs to a third party, which is a GDPR problem in the EU.

**Decision.** The Astro Fonts API (stable since Astro 6) with the Fontsource provider downloads the files at build time and serves them from `/_astro/fonts/`. **Inter** (variable 100–900) is the UI face, **Unbounded** (variable 200–900) the display face, and **Noto Sans Arabic** / **Noto Sans Devanagari** the script faces. `Fonts.astro` emits only the faces for the page's script and preloads one file (the UI face's primary subset). `packages/ui/typography.css` picks stacks with `:lang()`, and zh/ja use system CJK stacks. The type scale is a 1.2 modular ratio.

**Consequences.** No third-party font requests and no consent needed for fonts. `unicode-range` means each page downloads only the subsets it uses. Astro also generates metric-matched fallbacks to reduce layout shift (CLS).

---

## ADR-0009: i18n with i18next + ICU, translated at build time

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** SPEC §5 requires i18next/react-i18next with ICU messages, namespaced JSON, 11 locales with RTL, and a CI check for missing or unused keys. The content-page JS budget is 120 KB gzip.

**Decision.**

- `src/i18n/locales.ts` is the single locale registry (code, native name, BCP 47 tag, `dir`, script, OG locale). Astro's i18n routing uses it with `prefixDefaultLocale`, so every URL carries its locale.
- Messages live in `apps/web/locales/<locale>/<namespace>.json`, with English as the source. `getT(locale)` returns a cached, synchronously initialized i18next instance (`i18next-icu`) with **no fallback language**. Keys are always written in full as `"<namespace>:<key>"` and type-checked against the English JSON.
- Pages translate on the server at build time. **React islands receive translated strings as props**, so i18next isn't shipped to the browser for content pages. react-i18next is added when the first island needs runtime translation (expected with the games in Phase 3).
- `pnpm i18n:check` (CI) fails on missing or extra locales, namespaces or keys; empty values; invalid ICU; placeholder mismatches; unused keys; and references to undefined keys.

**Consequences.** Zero i18n runtime JS on content pages. Adding a key means adding it in all 11 files, and the check enforces it. Dynamic key construction isn't allowed, because the check finds keys only as literals.

---

## ADR-0010: Component library in `@kefche/ui` (shadcn/ui source, Radix primitives)

**Date:** 2026-10-21 · **Status:** Accepted

**Context.** SPEC §3 wants shadcn/ui components on Radix primitives, copied into the repo and themed. SPEC §2/§6.5 require 44 px touch targets, visible focus, RTL with logical properties, reduced motion and no hard-coded strings.

**Decision.**

- Components live in `packages/ui/src/components/` (SPEC §4: themed primitives shared by the app and games). They're adapted by hand from the shadcn/ui `new-york-v4` registry source rather than generated by the CLI, which would rewrite our config and CSS. They use the unified `radix-ui` package, `class-variance-authority`, and `cn()` (clsx + tailwind-merge).
- Adaptations: our tokens; minimum 44 px controls; logical sides (the sheet has `start`/`end`, and animations use `:dir()`); every visible or accessible label is a prop; corner close buttons appear only when a translated `closeLabel` is given.
- **Toast** is built on the Radix Toast primitive with a dependency-free store (`toast()` + `<Toaster />`), instead of shadcn v4's Sonner, which also needs next-themes.
- Additional components: `UserAvatar` (initials from graphemes, a stable color from the user id via the contrast-checked player palette), `PlayerMarker` (player color + unique shape), `EmptyState`/`ErrorState`, and pixel-style `new`/`hot` badges.
- `components.css` adds `tw-animate-css`, the `@source` for the package, and a global reduced-motion rule that also honors a future in-app `data-motion` override.

**Consequences.** Static components render to plain HTML in Astro with zero JS. Only interactive ones (dialog, sheet, tabs, toast) need a client island.

---

## ADR-0011: Browser-held Supabase sessions, lazy client, optional accounts per build

**Date:** 2026-10-22 · **Status:** Accepted

**Context.** Every SEO page is pre-rendered static HTML (ADR-0002), and the content-page JS budget is 120 KB gzip (SPEC §2). The header must still show whether someone is signed in. supabase-js is about 55 KB gzip. Production has no hosted Supabase project until Phase 21, and real accounts shouldn't be collected before the privacy policy exists (Phase 17).

**Decision.**

- **Sessions live in the browser** (supabase-js with `localStorage`, key `kefche:auth`, PKCE flow). There are no auth cookies, so static pages stay static and cacheable, and the Worker never handles sessions. Worker-rendered pages, such as public profiles, show only public data.
- **supabase-js loads lazily.** It's fetched only on pages that need it, or in idle time when a stored session exists, to refresh the session and the header.
- **A cached account summary** (`kefche:account`: id, nickname, avatar URL, validated with Zod) lets the inline boot script mark `<html data-account="signed-in">` before first paint. The header shows the avatar or "Sign in" with no flash and no network request. Guests (anonymous sessions) count as signed out in the header.
- **Accounts are optional per build.** With no `PUBLIC_SUPABASE_*` variables, the build leaves out all account UI. Setting only one, or an invalid value (for example a secret key), fails the build.

**Consequences.** Signed-out visitors load about 8 KB of JS on content pages, and signed-in visitors load supabase-js after the page is idle. Server-side rendering for the signed-in user isn't possible; pages that need it would need cookie sessions (`@supabase/ssr`), which would require a new ADR. A stolen `localStorage` token is an XSS risk, which the strict CSP (Phase 17) and the ban on HTML injection mitigate.

---

## ADR-0012: Public profiles, owner-only settings, rules enforced in the database

**Date:** 2026-10-22 · **Status:** Accepted

**Context.** SPEC §13 lists birth year, locale, theme and privacy as `profiles` columns. Profiles are public: anyone can read them, including through the Worker-rendered profile page. Row-level security works per row, not per column, so private columns on a public row are one careless `select *` away from leaking. The rules (13+, nickname format, reserved and blocked words, the 30-day limit) must also hold for any client, not just our forms.

**Decision.**

- **Two tables:** `profiles` holds public fields only; `user_settings` holds private ones (birth year, locale, theme, sound, haptics, motion, privacy) and is readable and writable by its owner only.
- **Column privileges** limit what users can update (for example, not `xp`, `level` or `birth_year`). Triggers enforce nickname rules, the cooldown, avatar paths and the bio check on every update. A before-user-created auth hook refuses under-13 email sign-ups before anything is stored, and `complete_profile()` applies the same checks to OAuth sign-ups and guests.
- **Privileged writes** go through `security definer` functions with `search_path = ''`. They live in `public` only when clients may call them, and each grants `execute` explicitly. Internals live in the `private` schema, which the Data API doesn't expose.
- **Errors meant for players** carry stable codes as the message (`nickname_taken`, `age_restricted`), which the app translates.
- **Rate limiting** is a Postgres token bucket (`private.rate_limit_take`) called inside the functions it protects. Privileged actions write to an append-only `audit_log`, and IPs are stored only as salted hashes.

**Consequences.** Private data can't leak through public reads, and the rules can't be bypassed by calling the API directly. Every new per-user table must decide public or private up front. `merge_guest()` and `purge_account()` must be extended whenever a phase adds per-user data.

---

## ADR-0013: Edge Functions on Deno, scheduled jobs through pg_cron

**Date:** 2026-10-22 · **Status:** Accepted

**Context.** A few operations need the service role, which must never reach the browser (SPEC §18):

- merging a guest into an account;
- exporting a user's data;
- deleting Storage files and auth users after the 7-day deletion grace period (SPEC §17).

Storage files must be deleted through the Storage API, because deleting rows in SQL orphans them.

**Decision.**

- Supabase Edge Functions (Deno 2) in `supabase/functions/<name>/index.ts`. Exact npm versions are pinned in `supabase/functions/deno.json`, and `deno.lock` is committed. Helpers for CORS, JSON errors and structured logs are shared from `_shared/http.ts`. CI runs `deno lint` and `deno check --frozen` with the Deno version of the edge runtime.
- **User-facing functions** (`merge-guest`, `export-data`) verify every token with Supabase Auth, validate input with Zod, rate-limit, and return stable error codes.
- **Scheduled work:** `pg_cron` runs `private.invoke_purge_accounts()` hourly, and it calls `purge-accounts` through `pg_net`. That function accepts only a shared secret (`verify_jwt = false`), compared in constant time. The function's URL and secret live in Vault, so the job does nothing until they're configured (RUNBOOK, "Account deletion job").

**Consequences.** No service-role key appears outside Supabase. Scheduled work needs per-environment setup (Vault entries plus a function secret), which is documented in the RUNBOOK and part of Phase 21. Deno code follows its own lint rules rather than the repo's ESLint.

---

## ADR-0014: No offline mode

**Date:** 2026-10-23 · **Status:** Accepted (owner decision)

**Context.** The SPEC asked for single-player games that work offline after the first play, through a Workbox service worker (`@vite-pwa/astro`), an offline page and an `offline` flag per game. Phase 3 was about to add a minimal version. `@vite-pwa/astro` supports Astro only up to version 5, and the site runs Astro 7.

**Decision.** The owner dropped offline mode from the requirements:

- no service worker that caches pages, games or assets;
- no offline page;
- no `offline` field in game manifests, and no "works offline" badge or claim in any language.

The Web Push service worker (Phase 8) is still allowed and handles push events only. Errors for a lost connection stay, as ordinary error states.

**Consequences.**

- The site needs a connection, and the game texts never promise otherwise.
- A deploy reaches players on their next page load, so there is no update prompt to build, and no risk of an update mid-game.
- Phase 16 covers install to the home screen, audio and haptics.
- Adding offline play later would need a new ADR, a service worker and the claims put back.

---

## ADR-0015: Synthesized sound effects instead of recorded ones

**Date:** 2026-10-23 · **Status:** Accepted (owner decision)

**Context.** The SPEC named Howler.js for audio, and Phase 3 first shipped CC0 recordings from Kenney's Interface Sounds and Music Jingles. The owner found them too computer-like and too loud. Other recorded libraries either have uneven quality (Freesound, OpenGameArt) or licences that forbid sharing the raw files, which a public repository does (Pixabay, Mixkit).

**Decision.** Sound effects are synthesized in code, sample by sample, in `@kefche/game-sdk/browser` (`synth.ts`):

- The voices are soft acoustic ones: marimba, wood, kalimba, music box, Karplus–Strong plucked strings, bubbles, bells, a felt tap and a swish.
- Each design is normalized to the same peak, with frequent sounds softer.
- Games map their moments to named designs in a shared palette. The owner picked each game's sounds and the "Quiet" level (volume 0.22) in a sound picker page.
- Playback is plain Web Audio, unlocked by the first tap or key press; Howler.js is removed.

**Consequences.**

- There are no audio files, licences or credits to track, and nothing to download beyond a few KB of code.
- Sounds stay consistent across games and can be tuned in code.
- The palette can't produce realistic recorded sounds (a real crash, a voice). A game that needs those brings Howler.js back, with licensed and credited files.
- New designs go into `SOUND_DESIGNS`. The picker's other designs are a starting point.
- **Phase 16:** background music is made the same way (`music.ts`): seeded loops of the same voices, one mood per category, played at half the effects' level (owner's answer Q1).

---

## ADR-0016: Game SDK as plain contracts, a mount interface and a build-time registry

**Date:** 2026-10-23 · **Status:** Accepted

**Context.** SPEC §9 asks for 100+ games added without touching core code. Engines must also run in Web Workers, in tests and in Deno, which validates results on the server (Phase 7). SPEC §9.4 sketches factory functions (`createTurnEngine`, `createRaceEngine`). SPEC §9.3 lists modes starting at `solo-bots`, with no plain solo mode for puzzles like Sudoku.

**Decision.**

- **Engines are interfaces, not factories.** `RaceEngine`, `TurnEngine`, `RealtimeEngine` and `RoundEngine` in `@kefche/game-sdk` are plain objects with pure functions. State is plain data: randomness comes from the seeded sfc32 `Rng`, whose state lives in the game state, and time comes in as actions. `replay()` rebuilds any game from its seed and actions. A factory would add nothing a type doesn't already check.
- **Two entry points.** `@kefche/game-sdk` holds the isomorphic code: contracts, PRNG, manifest types. Its tsconfig has no DOM, so a browser global in an engine is a type error. `@kefche/game-sdk/browser` has the runtime helpers: a fixed-step loop, canvas stage, keyboard and swipe input, sound, haptics, a stopwatch and the worker runner.
- **A game is a `mount(container, context)` function.** It returns `pause`, `resume`, `restart` and `destroy`. The site's player owns the chrome: full screen, the pause menu, results, mute and wake lock. The game owns everything inside its container. It receives its seed, its translated strings, settings, device storage and a `report()` callback, and it never imports app code.
- **The registry is `import.meta.glob`.** It covers `packages/games/*/manifest.ts`, the i18n files and the art. Every manifest and translation file is checked with Zod at build time, so a bad game fails the build, and no validation code ships to players. A second glob over `index.ts` gives each game its own chunk, loaded only when Play is pressed.
- **A `solo` mode** is added beside `solo-bots`, for games with no opponent. The page shows "1 player" when it is a game's only mode.

**Consequences.**

- Adding a game means adding a folder: `pnpm new:game` scaffolds it, and nothing else changes.
- A game page loads 96 KB of JS gzip (React plus the player) before Play, and each game adds 4–10 KB on Play.
- Games may render with React, DOM or Canvas, but each must clean up after itself in `destroy()`.
- Manifests also carry fields for later phases (leaderboards, score validation, timers). The build already validates them.

---

## ADR-0017: Renderers for the first games: React DOM and Canvas 2D

**Date:** 2026-10-23 · **Status:** Accepted

**Context.** SPEC §3 allows DOM, Canvas and PixiJS renderers. The first three games are a sliding-tile puzzle (2048), a 9 × 9 grid with notes (Sudoku) and a fast grid game (Snake). Each game page must stay small (SPEC §2).

**Decision.**

- **2048 and Sudoku** render with React into the DOM. Tiles and cells are real elements, so they get keyboard focus, screen-reader labels and CSS transitions. Sudoku uses a roving-focus grid and generates its puzzles in a Web Worker (`runInWorker`, with a main-thread fallback).
- **Snake** renders on Canvas 2D through the SDK's canvas stage, which caps devicePixelRatio at 2. The engine steps on a fixed timestep, and the renderer interpolates between steps, so the snake glides at the display's frame rate.
- **No PixiJS or Matter.js yet.** They arrive with the first game that needs them, in its own chunk.
- **Boards are never mirrored** in right-to-left languages: boards and direction pads set `direction: ltr` in CSS, while the text around them follows the page.

**Consequences.**

- React is already on the game page for the player, so DOM games add only their own code.
- Canvas games must describe the board themselves: Snake's board is `role="img"` with a label that includes the score, and its D-pad buttons have labels.
- A game that needs sprites or many moving objects should use PixiJS, behind a new ADR if it changes the budget.

---

## ADR-0018: Turn games: one session runtime, bots in a worker, timers as state

**Date:** 2026-10-23 · **Status:** Accepted

**Context.** Phase 4 adds bots, hotseat and timers (SPEC §9.5, §11) with Four in a Row, Reversi, and Dots and Boxes, and many more turn-based games follow. Bots must never freeze the page, a match must replay exactly from its moves, and Phase 5 will run the same matches online with the host's browser in charge.

**Decision.**

- **Seats** are a person or a bot (difficulty and a name id). A seat's number picks its `--player-<n>` colour and a shape (`SHAPE_PATHS`), so colour is never the only cue. Bot names are translated by the site; games get display names in `MatchSetup.names`.
- **Bots are pure strategies** (`Bot.choose(state, seat, { rng, deadline, now })`) in each game's isomorphic `bots/` folder. The SDK offers `searchBestAction`: iterative-deepening alpha-beta against the deadline, "paranoid" for three or more players, which stops early on a forced result or a fully searched tree. Each difficulty has a budget (150, 400 and 900 ms), so a slow phone plays a little weaker, never slower.
- **One runtime, `createTurnSession`,** drives every match. It runs one long-lived bot worker (`serveBots`), cancelled on pause, undo or exit, and shows each bot move after at least 400 ms. It matches the worker's answer against the legal moves, so a failed or illegal answer becomes a seeded random move. It also runs the clocks, applies the timer's expiry rule and offers undo against bots. `runTurnGame` wraps it as a game's `mount()`, so a game only renders the state.
- **Timers are pure state** (`createTimers`, `elapse`, `endTurn`…) fed elapsed milliseconds by the runtime: per-move countdowns, Fischer clocks and match countdowns, with low-time thresholds and expiry rules (random move, pass, loss).
- **The site's player owns the setup screen, the HUD and the results.** The setup screen covers players, a person or a bot per seat, and the timer, remembered per game and mode. The HUD shows seats, turns, bots thinking and clocks with a low-time warning. Games report turns with a `turn` event. The setup screen and HUD load only for turn-based games.
- **Per-game bots:** Four in a Row scores open lines of four; Reversi uses square weights, mobility and an exact endgame; Dots and Boxes uses chain rules and an exact double-dealing decision from the chains and loops still to come.

**Consequences.**

- A new turn-based game needs an engine, bots and a renderer; `pnpm new:game --kind=turn` scaffolds a working one.
- On a 4× slowed CPU, hard bots answered within their 900 ms budget and the main thread stayed free.
- Online play (Phase 5) can reuse seats, timers and the engine contract, with the host running the session and bots.
- Unfinished matches aren't saved yet.

## ADR-0019: QR codes for room invites with uqr

**Date:** 2026-10-24 · **Status:** Accepted

**Context.** The lobby's invite panel shows a QR code of the room link (SPEC §10.2), so a friend in the same room can join from their phone. Pages stay small (SPEC §2), the QR code is needed only when someone asks for it, and the site's CSP and "no HTML injection" rule rule out libraries that write markup into the page.

**Decision.**

- **uqr 0.1.3** (MIT, no dependencies, 11 KB minified and 4 KB gzipped) encodes the link and renders an SVG string. The lobby loads it with a dynamic import when Show QR code is pressed, and shows the SVG as a `data:` URL in an `<img>` with a translated `alt`, never as inline markup.
- The code holds the short link `/r/<CODE>`: fewer characters make a smaller code that scans more easily. A Worker route looks up the room's game (`room_invite`, which reveals only the game id of an open room) and redirects to `/<locale>/play/<game>/?room=<CODE>` in the visitor's language.
- Vite pre-bundles uqr in dev, since a dynamic import is found too late otherwise.

**Consequences.**

- The QR code costs nothing until it's used. If the chunk fails to load, the panel hides the code; the room code and the link still work.
- Changing the short-link format means keeping `/r/` working for codes already shared.

## ADR-0020: Online play over Supabase Realtime, on private channels

**Date:** 2026-10-24 · **Status:** Accepted

**Context.** Phase 5 puts turn games and races online (SPEC §10) on the free Supabase plan, about 200 concurrent connections and 2 million Realtime messages a month (SPEC §10.9). There is no game server: the backend is Supabase, and the site runs on Cloudflare Workers, which can't hold a match's connections.

**Decision.**

- **One transport contract** in the isomorphic SDK (`Transport`: connect, send, broadcast, onMessage, presence, latency, close) with a versioned envelope `{ v, type, seq, roomId, from, payload }`. Every message type has a Zod schema and the envelope is capped at 32 KB. An in-memory transport serves tests, and a BroadcastChannel one serves several tabs on one machine.
- **The site's transport** uses Supabase Realtime: Broadcast and Presence on the private channel `room:<code>`. Realtime Authorization (RLS on `realtime.messages`) lets only joined members listen or send, and the project's "Allow public access" is off, so no public channel can be opened at all.
- **Presence** says who is here, and a player missing from it shows as away. Latency comes from a probe every 10 s, and the channel reconnects with backoff, after which the session asks for the state again.
- **Room data** (the rooms row and its members) arrives as Realtime database changes, which respect RLS, and every change reads the room again, so a view is always one consistent read.
- **The lobby list** can't use database changes: a room that turns private would never tell those who no longer may read it. Triggers announce every change that can alter the list on the private topic `lobbies`, with no data in it; anyone may listen there and nobody may send. Heartbeats don't announce anything.

**Consequences.**

- Measured (step 11, two players, per minute): an idle lobby about 40 messages, a turn game about 3.5 per move, and a race only when a standing changes (Snake about 24, a fast 2048 race about 84). Relayed messages reach every member, the sender included (ADR-0021), so a room's traffic grows with the square of its size.
- Real-time arenas (Phase 9) need far more messages; they get their own budget and may need their own transport.

## ADR-0021: Host authority, with server-stamped match messages

**Date:** 2026-10-24 · **Status:** Accepted

**Context.** Without a game server, someone's browser has to run each match. Broadcast doesn't verify who sent a message: during step 9, a spectator moved for a player by writing that player's id into `from`. Matches are unrated until Phases 6 and 7.

**Decision.**

- **The host's browser runs the match.** Turn games run the existing `createTurnSession` there, bots included (ADR-0018). The host checks each move with the engine, applies it and sends the whole new state with a sequence number every turn. Turn-game states are a few hundred bytes, so snapshots are simpler and safer than diffs. Guests send moves and draw what the host sends; a hash of the state with sorted keys (the database reorders JSON keys) finds a desync, and the guest then asks again.
- **Messages that change a match go through `room_relay`,** a security-definer function: a move, progress or finish needs a seated, joined player, and a state or race standings need the host. It stamps `from` with the caller's real id and sends on `room-relay:<code>`, which members may hear and nobody may write to. Those types are dropped when they arrive on `room:<code>`. It's rate-limited (a burst of 120, then 20 a second) and deleted with its room.
- **Host migration:** after 5 s without the host, the seated member who joined first claims the room (`claim_host`, the first claim wins) and carries on from the last state. An absent player's turns are skipped (`skipTurn`), and their clock keeps running. A returning player gets their seat back; an old host comes back as a player.

**Consequences.**

- Step 11 checked it with five browsers: the host of a five-player Dots and Boxes match left mid-match, another player took over, and the old host came back and played its seat to the end. A non-member can't relay at all, and a player who isn't host can't send a state.
- The host could still cheat in its own match. Rated games get server-side checks in Phases 6 and 7.

## ADR-0022: Rooms in Postgres, written only through RPCs, deleted when empty

**Date:** 2026-10-24 · **Status:** Accepted

**Context.** Rooms need codes to share, seats, readiness, host controls and a lobby list (SPEC §10.2), and the privacy notice promises that nothing about a room is kept once it empties.

**Decision.**

- **Tables:** `rooms` (game and version, a six-character code from an unambiguous alphabet, host, players, bot seats, settings, public or private, spectators allowed, status, locked) and `room_members` (seat, player or spectator, joined/left/kicked, ready, joined and last-seen times).
- **Reads by RLS:** members read their own rooms and each other; anyone reads public rooms in a lobby or a match. Nobody writes the tables directly: security-definer RPCs create, join (`join_room`), leave, ready, change settings, kick, transfer host, lock, start, finish, reopen and claim host, each checking `auth.uid()` and rate-limited per user. `quick_match` seats a player in the oldest public lobby with a free seat, under a per-game advisory lock so two players who press at once share a room, and otherwise opens one. No bots fill seats (owner decision).
- **Lifetime:** a room is deleted as soon as no player is left, and its chat and relayed messages go with it. A page that closes says goodbye and counts as gone 15 s later; a `pg_cron` sweep every 30 s removes members gone that long or silent for 5 minutes, with a heartbeat each minute. Guests are anonymous Supabase users, deleted after 30 days without activity.

**Consequences.**

- Nothing about a room outlives it, which keeps the privacy notice true and the tables small.
- Match history and results come with stats in Phase 6, in tables of their own.

## ADR-0023: Lobby chat through one RPC, deleted with its room

**Date:** 2026-10-24 · **Status:** Accepted

**Context.** Rooms get a text chat (SPEC §8.2, §10.2) before the moderation tools exist (Phase 8). Guests chat too, and the owner decided against an age question (2026-10-24).

**Decision.**

- **`send_room_message`** is the only way in: it checks membership, trims the text and turns line breaks into spaces, allows 1–300 characters, rate-limits to 5 messages per 10 s, and masks blocked terms from `supabase/blocked-terms/` (whole words, digit look-alikes included, with an allow list so words like "Scunthorpe" stay). Members read the room's messages under RLS, and Realtime delivers new ones.
- A room keeps its latest 200 messages, and they're deleted with the room (ADR-0022). Members who were removed lose access at once.
- **The layout:** the chat is a fixed pane, on the right from 768 px and along the bottom on phones. It folds into a strip that counts new messages and stays mounted during a match.

**Consequences.**

- With no reports or blocking yet, the masking and the room's short life are the safeguards; reports and moderation arrive in Phase 8.

## ADR-0024: Race mode: one seed, live standings, finishes checked by replay

**Date:** 2026-10-24 · **Status:** Accepted

**Context.** 2048, Sudoku and Snake are single-player games. The owner wanted them online as races, with a live leaderboard (2026-10-23), without a server to run them and without letting a player simply claim a score.

**Decision.**

- **Same game for everyone:** the room's seed and the host's race options (Sudoku's difficulty, Snake's speed and edges) make the engine config, and the manifest's countdowns are the time limits.
- **A simultaneous start:** `start_room` records `startedAt`, and every browser counts down to `startedAt` + 3 s on the database's clock (`server_time`, the fastest of three round trips), loading the game meanwhile, so a device whose clock is off still starts with the rest.
- **Live standings:** each game records every action (`context.race.record`; since Phase 7, `context.log.record`, the same hook in every mode). The browser mirrors its own game with the engine and relays its score and progress, at most every 0.5 s and only when they change. The leaderboard lists every player with their avatar and points. Live mini boards of the other players were tried and dropped (owner decision).
- **Checked results:** at a finish or when the time runs out, the packed moves go to the host, which replays them on the seed (`checkRace`). Only checked results count. The host relays them, ends the race when everyone has finished or the time is up, and offers a rematch. A new host asks everyone to send again.
- **A hidden tab doesn't pause a race:** Snake keeps moving, because the race's clock doesn't stop.

**Consequences.**

- A five-player Snake race gave places 1 to 5, all checked.
- Unrated, so these limits are accepted for now: a reload mid-race starts that player's game again; Sudoku's time is when the host received the moves; Snake's tick speed comes from the player's browser. Global leaderboards come in Phase 7.

## ADR-0025: Chess rules on chess.js; bots and analysis on Stockfish 19 lite in the browser

**Date:** 2026-10-25 · **Status:** Accepted

**Context.** Chess is the flagship 1v1 game (Phase 6). Its rules have many edge cases: castling rights, en passant, promotion, and draws by repetition, the fifty-move rule or insufficient material. It needs bots from beginner to strong and an evaluation bar for finished games. There's no game server and the plan is free, and the game must play well on a 360 px phone.

**Decision.**

- **Rules: chess.js 1.4.0** (BSD-2-Clause), wrapped as a `TurnEngine` (`packages/games/chess/engine`). The state is the FEN plus the move list. Resign, draw offers and takeback requests are side actions, so they leave the clocks alone and bots never pick them. The engine detects every ending itself, except a flag fall, which is the session's to call; running out of time against a lone king, or a king and one minor piece, is a draw (`timeoutResult`). The same version is pinned in `supabase/functions/deno.json`, so the server replays rated games with the same rules (ADR-0026).
- **Engine: Stockfish 19 "lite, single-threaded"** (GPL-3.0), vendored in `packages/games/chess/vendor/stockfish/` (1.87 MB, hashes in its README) rather than installed: the npm package is a 161 MB download that carries two unused 99 MB builds.
  - It runs in a worker nested in the game's bot worker, and in the analysis view's own worker. It's served from the site and loaded only when a bot plays or the player turns analysis on.
  - Bot levels: easy is Skill Level 0 at depth 2, medium 6 at depth 8, hard 15 on the full time budget, and a custom level picks any of 0–20. Analysis searches to depth 18 and stops when the position changes.
- **Licence:** a credit line under the board (when a bot plays) and under the analysis links Stockfish's source and the GPL-3.0, as does `CREDITS.md` (owner decision Q2). The engine is a separate program that talks UCI over messages, so kefche's own code keeps its licence.
- **Rejected:** the full build, about 94 MB, and the multi-threaded builds, which need cross-origin isolation headers (COOP/COEP) that would break other embeds; an engine of our own, which would be much weaker; and running an engine on a server, which would cost money for every bot move and every analysis.

**Consequences.**

- The first bot game or analysis downloads 1.87 MB, and the browser caches it after that. The site and the Worker carry no Stockfish code: play adds 22 KB gzip, and the analysis is an 8 KB chunk plus a 1 KB worker.
- Measured: hard replies in 1.7 s on a 4× slowed CPU with no long tasks on the main thread. Self-play: medium beat easy 6–0, and hard beat medium 6–0. The first analysis score arrives in about 0.2 s.
- A Stockfish update means vendoring the new files and updating the hashes and credits (the vendor README says how).

## ADR-0026: Rated results decided by the server from its own record

**Date:** 2026-10-25 · **Status:** Accepted

**Context.** Online matches run in the host's browser (ADR-0021), so a host could fake a result or a clock. That's acceptable for casual games, but rated games change ratings, which show on profiles and later on leaderboards (SPEC §12.5). There's still no game server, and Edge Functions on the free plan allow 500,000 calls a month.

**Decision.**

- **Who and how:** only signed-in accounts play rated games (owner decision Q1). Rated rooms come only from matchmaking (`rated_search`), each room holds one game, and rated games have no takebacks. _(Amended 2026-10-26, owner decision: a lobby's host can also make its games rated. See "Rated lobbies" below.)_
- **The server's own record:** each player's browser records its own actions through `rated_action`. The database takes the seat from the caller's membership and the time from its own clock, and stores them in `private.rated_moves`. A player can only ever record actions for their own seat.
- **The server's verdict:** when a game ends, the Edge Function `submit-match` replays the record with chess.js (`_shared/chess-rated.ts`). It never reads a result from a client: the request names only the room and the match's seed.
  - It runs both clocks from the server's times plus the increment, starting white's clock when the 3 s countdown ends.
  - A flag falls 2 s after the clock reaches zero, a grace for network delay and loading.
  - The two players' records can cross on the way, so a move recorded out of turn waits for its turn and takes no time.
  - A record with an illegal move, junk, or a move that never got its turn is stored for review (`matches.status = 'review'`) and changes no rating.
  - The match and both ratings (ADR-0027) are stored once, whichever player asks first.
- **Who asks:** both players, at the end of the game. If everyone left first, a `pg_cron` job asks every minute about rated games whose room is gone.
- **Data:** `matches`, `match_participants`, `ratings` and `rating_history` are readable by anyone, and no client can write them. The recorded moves are deleted a day after the result is in, or after a week if the game was never decided.
- **The host still runs the live game,** so play feels the same as in casual games. The server decides only the result.

**Consequences.**

- Checked end to end with two browsers through matchmaking: checkmate, a draw by agreement, a resignation and a flag fall, each decided by the server and shown on both boards.
- Checked the same way: forged records (a move for the other seat, a claimed win) are stored as the sender's own and send the game to review. A result claimed in the request to `submit-match` is ignored. Unit tests cover forged draw acceptances and times.
- **The host and the record have to agree:** a move the host turns down but the player's browser has already recorded leaves an extra move in the record, and sends the game to review. So the host also takes a move made on an earlier state when that state offered the same moves (a draw offer or its answer came in between; found in step 10). Rated games have no takebacks, so nothing else can change the position under the player whose turn it is.
- Network delay counts against the mover on the server's clock, within the 2 s grace.
- A player who never moves (paired just as they closed the tab) loses on time instead of the game being aborted (Known issues).
- Each rated game costs one or two function calls.

**Rated lobbies (amendment, 2026-10-26).** The owner asked for "Play casual" and "Play rated" on the chess page, and for a custom lobby that can be casual or rated.

- **Choosing:** "Play casual" is quick match, which only ever seats players in casual lobbies. "Play rated" offers the rated clocks, then searches as before.
- **Rated lobbies:** the lobby's host switches it to rated (`set_room_rated`). `rooms.rated` then carries `"lobby": true`, and its pool and clock follow the lobby's timer, which must be one of `private.rated_clocks`. The room holds two people and no bots, and every seat needs an account: a guest who joins watches, and switching to rated with a guest seated is refused.
- **The game is decided the same way:** `begin_match` writes the rated game, and `submit-match` decides it from the server's own record.
- **Unlike matchmaking,** a rated lobby stays a lobby: the host can change the clock between games and offer a rematch, which is another rated game. Matchmaking's rooms keep their fixed terms.
- **The risk accepted:** friends, or one person with two accounts, can play each other for rating on purpose. Matchmaking alone made that harder, though two accounts searching the same clock at once could already meet. Leaderboards (step 10) and the admin panel (Phase 14) may need a check for pairs that keep playing each other.

## ADR-0027: Glicko-2 per game and pool, rated after every game

**Date:** 2026-10-25 · **Status:** Accepted

**Context.** SPEC §12.3 asks for Glicko-2 ratings per time-control pool. A rating should settle quickly for new players and show how sure it is.

**Decision.**

- **Glicko-2 as in Glickman's paper** ("Example of the Glicko-2 system", 2012), in `supabase/functions/_shared/glicko2.ts`, unit-tested against the paper's worked example to the second decimal.
- **Parameters:** a new player is 1500 ± 350 with volatility 0.06, and τ is 0.5 (the paper suggests 0.3–1.2). Uncertainty never exceeds a new player's 350.
- **Each game is a rating period of its own:** both players are rated from their ratings before the game, at once, and every change goes into `rating_history`.
- **One rating per player, game and pool** (chess: bullet, blitz, rapid, classical). The first 10 games are provisional and show with a "?".
- **Rejected:** Elo, which has no measure of certainty, so new players' ratings settle slowly; Glicko-1, which has no volatility; TrueSkill, which is built for teams and many players and isn't needed for 1v1.

**Consequences.**

- Two new players: the winner gains 162 and the loser drops 162, and a draw between equals leaves both ratings unchanged.
- Uncertainty doesn't grow yet while a player is away: `rate()` supports an empty rating period, but nothing applies one. Phase 7's leaderboards can apply it, or filter by uncertainty.

## ADR-0028: One engine on both sides: the games bundled for the Edge Functions

**Date:** 2026-11-01 · **Status:** Accepted

**Context.** From Phase 7, results count for stats, XP, achievements and leaderboards (SPEC §12), so the server has to check them. The browser runs each game's engine (ADR-0016), written in TypeScript with extensionless imports that Deno can't load as they are. Writing every game's rules a second time for the server would let the two drift apart.

**Decision.**

- **One bundle:** `pnpm functions:engines` (esbuild) bundles every game's engine and manifest into `supabase/functions/_shared/engines.gen.js`, with the SDK's isomorphic helpers the server needs: the action-log format, the XP curve and achievement tiers. `engines.ts` types it by hand. It's committed, and CI rebuilds it and fails on any difference, like `database.gen.ts`.
- **Fixtures:** `--fixtures` plays one seeded game of each game in Node and stores its result and a hash of its final state (`engines.fixtures.json`). Deno replays them and must reach the same end, so a bundle that plays differently from the browser fails the tests. A new game needs a fixture policy in `scripts/functions-engines.mjs`.
- **Chess** is in the bundle like the others: its engine wraps chess.js (ADR-0025), and rated games keep their own replay (ADR-0026).
- **Rejected:** rules written twice; replaying in the database; a game server.

**Consequences.**

- The bundle is 127 KB, most of it chess.js. A replay fits well within an Edge Function's CPU limit: 300 moves of chess take 0.29 s, and generating a hard Sudoku takes 29 ms.
- **Updating a game:** rerun `pnpm functions:engines` after changing an engine or a manifest (with `--fixtures` when the change alters how the game plays). Deploy `submit-match` together with the site.
- **Versions:** each play records the game's `manifest.version`. A game played to other rules than the server's is refused (`game_updated`) and isn't recorded.

## ADR-0029: Results are the server's replay, on seeds it issued

**Date:** 2026-11-01 · **Status:** Accepted

**Context.** A result that counts reaches stats, XP, achievements and leaderboards, so a forged one costs honest players. The games run in the browser, and SPEC §22 asks that suspicious results be quarantined. Phase 6 already decided rated chess from the server's own record (ADR-0026).

**Decision.**

- **Seeds from the server:** an account's game starts on a play issued by `start_play`, which records the seed and the server's time. The page asks for it in the background, so a game never waits.
  - A play takes one result, so a record can't be sent twice or for someone else.
  - A game without a play isn't recorded.
  - Guests' games stay on their device (owner decision Q2).
- **The record, not the claim:** every finished game sends its packed action log to `submit-match`. The server replays it on the play's seed with the game's own engine (ADR-0028), and the claimed result must be what the replay gives.
- **Plausibility, where a replay can't tell:**
  - **Times:** none longer than since the play was issued, and none shorter than the game's own clock took (Snake's ticks).
  - **Speed:** at most the manifest's `maxActionsPerSecond` (2048 20, Sudoku 15, Snake 30). It's measured over the shortest time claimed, since that's the time a board shows.
  - **Setup:** it must be one the game offers, and a daily game must use the day's.
- **Set aside, not rejected:** anything that fails is stored with `status = 'review'` and its reason, and counts for nothing. The admin panel lists them in Phase 14.
- **Other modes:**
  - **Against bots:** every move must be one the engine offered that seat.
  - **On one device:** the game counts as played only.
  - **Races:** each racer's moves are replayed on the room's seed, timed by the server.
  - **Online casual games:** counted from the players' reports when they agree, and set aside when they differ. Only the host's browser holds the moves (Known issues).
  - **Rated games:** decided as in ADR-0026.
- **What counts where** (owner decision Q1): games against bots count for stats, XP and achievements, but stay off leaderboards. Only games played alone on a server seed, counted and unassisted, reach a board.

**Consequences.**

- **Checked end to end:** these were all set aside, with no stats, XP or board entry:
  - a raised 2048 score;
  - an honest log sent for another seed;
  - a garbled log;
  - an easy Sudoku solved within a second.
- **One hole found and closed:** the speed check used to divide by the time since the play was issued. A solver's log sent minutes later could claim a 3-second Sudoku.
- **What a replay can't prove:** that a person made the moves, only that every move was legal. A bot playing at human speed would pass. That's why games against bots stay off boards, and why the admin panel will need a way to remove an entry.
- **A continued Sudoku isn't recorded:** a puzzle continued from an earlier visit can't be replayed from its start (Known issues).
- **Cost:** each finished game is one function call. The free plan's 500,000 a month is about 16,000 games a day.

## ADR-0030: XP, achievements and streaks awarded in the database, rewards cosmetic only

**Date:** 2026-11-01 · **Status:** Accepted

**Context.** SPEC §12.2 and §12.6 ask for XP and levels, achievements in three tiers, login streaks and cosmetic rewards, with nothing that can be bought, gambled or farmed. Results are counted in more than one place: `submit-match`, and `pg_cron` for online matches whose players didn't all report in time.

**Decision.**

- **The curve** is isomorphic, in the SDK (`xp.ts`): level n takes 100 × n XP to leave, so level L starts at 50 × L × (L − 1). The database mirrors it (`private.level_for_xp`), and the two agree on every boundary up to level 1,000.
- **Awards in SQL:** `private.count_result` awards XP, so every path that counts a result awards it the same way, the scheduled job included.
  - **Within the cap:** 10 a game, plus 10 for a win or 5 for a draw, up to 100 XP per game per UTC day. A game under 10 s of play earns nothing.
  - **Outside the cap:** 50 for a first play of a game; 50 for the day's first daily challenge; 20, 50 or 100 for a new bronze, silver or gold tier; streak XP (10 a day beyond the first, up to 50).
  - **Results that arrive together:** the stats row is locked while the cap is worked out, so they can't all fit under it.
- **Achievements as data:** each game's manifest lists its own: a metric the stats already keep, and the bronze, silver and gold goals. The SDK holds the site-wide ones. After each counted game, `submit-match` works out the tiers from the player's figures. A game counted without it unlocks with the next one.
- **Streaks** count UTC days on which a signed-in player finished a game that counted. Only the player sees theirs.
- **Rewards are avatar frames only** (owner decision Q4), for 3, 7, 30 and 100 days in a row and for any gold achievement. They're drawn in theme-independent tier colours, so each looks the same in both themes. There's no currency and no randomness.
- **The XP ledger** (`private.xp_events`, kept 35 days) holds each award with its match. The daily caps, the weekly XP board and the results screen read it.

**Consequences.**

- **Checked:** 12 honest 2048 games sent at once earned exactly 100 XP for playing that day, plus the first-play 50.
- **Older games:** games played before XP existed earned it once, from the stats and outside the ledger, so they stay off the weekly board.
- **Adding or changing achievements:** a new one needs a manifest entry and its text in 11 languages. Changing a tier's goal later can't take back what was unlocked.
- **More rewards** (banners, board themes) need art for both themes, and come later.

## ADR-0031: Leaderboards: periods named by date, filtered when read

**Date:** 2026-11-01 · **Status:** Accepted

**Context.** SPEC §12.4 asks for all-time, weekly and friends boards per game, a global XP board, and a daily challenge with its own board. A player who opts out must disappear, and come back on opting in. The only job runner is `pg_cron`, and a missed job mustn't leave a stale board up.

**Decision.**

- **Where the boards come from:**
  - **Game boards:** each manifest lists them: a score or a time, with an order, optionally for one setting (`when`, Sudoku's difficulty).
  - **Rated boards** (`<game>.rating-<pool>`): read from the ratings, established ones only (10 or more games).
  - **The XP board:** reads the profiles, or this week's ledger.
- **Periods are names, not resets:** each player keeps one row per board and period:
  - `all`;
  - `week:<Monday>`, since weeks start Monday 00:00 UTC;
  - `day:<date>`, for the daily challenge.

  A new week is a new name, so nothing has to run at midnight. The nightly job only deletes weeks older than 12 and days older than 60.

- **Filtered when read:** `leaderboard` leaves out guests, players without a nickname and players who opted out, at read time, so opting back in restores their places. It returns the viewer's own row even below the top, and tells an opted-out viewer they're hidden.
- **The daily challenge** rotates through the games played alone (`private.daily_rotation`). Each day is made the first time anyone asks for it. It has its own board and stays off the game's boards, since everyone knows its seed.
- **Friends' boards** wait for friends (Phase 8).

**Consequences.**

- **Checked:**
  - last week's best stays off this week's board;
  - the week turns at Monday 00:00 UTC (02:00 in UTC+2);
  - an opted-out player vanishes from every board and comes back on opting in.
- **Scale:** places are counted on each read, with an index on (board, period, value). That's fine for thousands of players per board; far more would need cached ranks.
- **Inactive players:** rating uncertainty doesn't grow while a player is away (ADR-0027), so an established rating stays on its board until it's played again.

## ADR-0032: Emoji from a self-hosted Emojibase, GIFs through a GIPHY proxy

**Date:** 2026-11-04 · **Status:** Accepted

**Context.** Phase 8 step 10 asks for an emoji picker with search in the page's language, and GIPHY GIFs (Q1: built behind a switch, off without a key) stored as ids, rated pg-13, from GIPHY's domains only, with its attribution. Chat pages are near the JS budget, and the site makes no third-party requests it doesn't need.

**Decision.**

- **Emoji: frimousse 0.4.0** (MIT, React, headless, about 9 KB gzip, no dependencies) over emoji-picker-element (a web component with its own styles and UI strings to translate) and emoji-mart (larger, unmaintained since 2024). It loads only when the picker opens.
- **Emoji data: Emojibase 18** (MIT), pinned as a dev dependency and built into `/emoji/<locale>/{data,messages}.json` (`pages/emoji/[locale]/[file].ts`) for the 9 languages Emojibase covers; Arabic and Bulgarian pages search in English. No CDN request, and frimousse keeps the data in browser storage.
- **GIFs through an Edge Function (`giphy`):** the key stays on the server; searches carry no viewer IP to GIPHY; answers are cached per instance (10 minutes trending, an hour a search); each player gets 30 searches per 10 minutes and the site at most 90 GIPHY calls an hour (the free key allows 100).
- **Only served GIFs can be sent:** the function notes every id it hands out (`private.gifs`, forgotten after 30 days), and `send_chat_message` / `send_direct_message` refuse any other (`invalid_gif`). A hand-made request can't post a GIF of another rating.
- **Ids, not URLs:** a message stores the GIPHY id; the app builds the image address on `media.giphy.com` from a checked id.
- **The switch:** `PUBLIC_GIFS=on` shows the button; without `GIPHY_API_KEY` the function answers `gifs_off` regardless. The privacy notice mentions GIPHY only in builds with the switch on.
- **Links:** `https://` only, as React elements with `rel="nofollow ugc noopener"`; nothing a player writes is rendered as HTML.

**Consequences.**

- **Cost:** 9 KB gzip for the picker on first use, the language's data (about 0.8 MB, served compressed) once per browser, and 7.3 MB of static files in the build.
- **Searches in other languages:** for Arabic and Bulgarian, until Emojibase covers them (a custom `resolveEmojiData` could add our own names later).
- **GIPHY's budget:** at 90 calls an hour, a busy site's searches start answering "busy" sooner than its trending list; a production key (possibly paid) lifts it.
- **Content Security Policy (Phase 17):** `img-src` must allow `https://media.giphy.com`.

---

## ADR-0033: Presence and notifications on each player's own private channel

**Date:** 2026-11-05 · **Status:** Accepted (owner answer Q3, 2026-11-01)

**Context.** SPEC §8.1 describes a site-wide Presence channel. That would show every player's status to everyone online, blocked players included. The free plan also allows only 20 Presence messages a second and 200 concurrent connections. Phase 8 needs live notifications, DMs and typing for signed-in players, and Q3 lets each player choose who sees them online.

**Decision.**

- **One connection per signed-in tab** (`features/live/live.client.ts`, on every page), on the private channel `user:<id>`. Only its player may listen (Realtime Authorization), and only the database sends there (`realtime.send`). Guests and visitors open nothing. The channel carries notifications, DMs, "seen", typing and friends' status changes.
- **Presence through the database, not a Presence channel.**
  - Each tab reports what it's doing (`report_presence`: online, in a lobby, in a game, away) into `private.presence_tabs`, when that changes and every minute.
  - The busiest live tab is the player's status. A job every minute clears tabs silent for 2 minutes.
  - When what others see changes, the database tells each friend on their own channel. A heartbeat without a change sends nothing.
- **Who sees it:** `user_settings.show_online_to` is everyone, friends only (the default) or nobody. Blocked players never see each other's status. Friends get it live; anyone else allowed reads it when a page loads (`presence_of`).
- **Hidden tabs:** after 5 minutes hidden, a tab reports away and closes its connection. When it's back in view, it reconnects and reloads what it shows (`kefche:live-resume`).
- **Notifications:**
  - They're rows in `public.notifications` holding data, not text, so the app words each one in the reader's current language. Kept 90 days.
  - A type turned off in the app isn't stored.
  - Each new row goes live to its player's channel, with the card of the player it's about.
  - The unread count comes back with every status report, so the bell costs no request of its own.

**Consequences.**

- **Connections:** the free plan's 200 concurrent connections count open, visible, signed-in tabs, not everyone with the site open somewhere.
- **Measured cost** (Phase 8 step 13): a status change is one message received per friend, and each is also billed once as sent. A heartbeat costs nothing, and a notification costs one. ARCHITECTURE.md has the table.
- **Database load:** a report per tab per minute; 200 tabs make about 3 writes a second.
- **Non-friends see the status from when the page loaded,** not a live one.
- **Blocks are enforced where the data is,** so no page can forget them (ADR-0035).

---

## ADR-0034: Chat in Postgres; global chat delivered as Postgres changes, DMs as broadcasts

**Date:** 2026-11-05 · **Status:** Accepted (owner answers Q2 and Q4, 2026-11-01)

**Context.** Phase 8 adds global chat (one room per language), DMs and chat during matches. Each one must:

- keep history;
- respect blocks both ways;
- support moderation (deleting, and hiding after reports);
- stay within the free plan's Realtime budget.

Lobby chat already existed (ADR-0023).

**Decision.**

- **One table, `public.messages`,** for global chat (`room`) and DMs (`conversation_id`).
  - Only RPCs write it (`send_chat_message`, `send_direct_message`). They check the account, its age (2 hours, Q4), sanctions, rate limits, slow mode and the word filter.
  - It's read through RLS, never across a block.
- **Global chat arrives as Postgres changes** on the private channel `chat:<locale>`.
  - Realtime checks each new row against the read policy for each listener, so a block hides messages live just as it does in the history.
  - The plan was a broadcast from the database, which would have reached blocked players too.
  - Deletions and hiding go out as broadcasts of the id only, since a removed row can no longer be read.
- **DMs arrive as broadcasts** from the database to the two players' own channels (ADR-0033), sent after the checks. That's safe because a DM has exactly two readers, both checked when it's sent. Typing goes through the database too (`direct_typing`, at most every 3 s), because only the database writes to a player's channel.
- **Lobby and in-game chat** stay in `room_messages` (ADR-0023) and are deleted with the room. They're now on a private channel, `room-chat:<room id>`, with the same Postgres-changes delivery and the global chat's moderation tools.
- **Retention:**
  - each global room keeps its latest 1,000 messages, trimmed as each one is sent;
  - DMs are kept a year;
  - deleting a message erases its text at once and leaves a placeholder;
  - a reported message's copy stays with its report until 90 days after the report is resolved.
- **Guests** have lobby and in-game chat only: no global chat, DMs or friends (SPEC §7.1).

**Consequences.**

- **Measured cost** (step 13):
  - a global or lobby chat message costs one message per reader in the room;
  - a deletion costs one per reader, plus the send;
  - a DM costs two, plus two sends;
  - typing and "seen" cost one each.
- **Busy global rooms are the largest Realtime cost:** 50 readers and a message every 10 s make 18,000 messages an hour. Slow mode is the first lever; past that, the Pro plan (5 million a month included).
- **Database work grows with readers × messages too,** because each Postgres change is checked against the policy for every listener.
- **A DM sent while its reader is offline costs only the send.** The thread and the bell catch up when a page loads.

---

## ADR-0035: Moderation enforced in the database

**Date:** 2026-11-05 · **Status:** Accepted; its word filter removed by ADR-0040

**Context.** Phase 8 opens global chat, DMs, bios and avatars to everyone with an account. SPEC §8.3 asks for a word filter, rate limits, reports, sanctions and blocks. Moderators have no queue until the admin panel (Phase 10), and a browser can't be trusted to apply any of it.

**Decision.**

- **The word filter is in SQL** (`private.blocked_spans`, behind `has_blocked_term` and `mask_blocked_terms`), over the per-language lists in `supabase/blocked-terms/`.
  - It catches letters spaced out, digits and symbols for letters, stretched letters, Latin and Cyrillic look-alikes, and whole-word phrases.
  - It masks chat and refuses nicknames and bios.
  - Each masked chat message is a strike; the third within 10 minutes mutes the sender for 10 minutes.
- **Rate limits:** 5 messages per 10 s per player and channel, plus slow mode per global room, set by staff.
- **Sanctions** (`sanctions`):
  - **Kinds:** warn, mute (no chat), suspend (no online play) and ban (no sign-in, through Supabase Auth's `banned_until`, which also ends the player's sessions).
  - **Enforcement:** the RPCs refuse sanctioned players, and so do triggers on `room_members` and `match_queue`.
  - **Notices:** each sanction notifies the player, and account notices can't be turned off.
  - **Who may:** moderators warn, mute and suspend; only admins ban or sanction staff.
- **Reports** (`report`):
  - each keeps a copy of what was reported;
  - once three different accounts have open reports on a thing, it's hidden until a moderator looks; guests' reports are listed but don't count;
  - `resolve_reports` handles every open report on one thing at once: dismissing restores it, actioning deletes it.
- **Blocks:**
  - They're checked in every RPC and policy that joins two players: friends, DMs, typing, invites, global and room chat, status, joining and listing rooms, and quick and rated matchmaking.
  - A block also takes back the two players' notifications about each other (`20261105100100_block_notifications.sql`, step 13).
- **Every staff action goes to the insert-only `audit_log`,** rather than a separate `moderation_actions` table. Until Phase 10, the RUNBOOK gives the SQL.

**Consequences.**

- **No client can skip a rule,** and the admin panel will call the same functions.
- **The filter costs about 10 ms per 500-character message** (35 ms at worst). It will have false positives and misses, and the non-English lists need native review (Phase 15).
- **Three accounts can hide a message or a bio** until a moderator looks. The 2-hour wait for new accounts, and guests not counting, make that harder to abuse; dismissing restores it.
- **Until the queue exists,** reports wait for someone to run the RUNBOOK's query.

---

## ADR-0036: Web Push from the database through an Edge Function

**Date:** 2026-11-05 · **Status:** Accepted

**Context.** SPEC §18 asks for Web Push per device and per type, with email to follow in Phase 21. ADR-0014 allows a service worker for push only. The private VAPID key must stay on the server. Every notification already starts in the database, and a push must read in the player's language with the site's own wording.

**Decision.**

- **A push-only service worker** (`public/push-sw.js`): it shows the push and, on a click, opens its page, only ever on this site. It has no fetch handler and no cache.
- **Opt-in:** per device in settings (`save_push_subscription`, at most 10 devices), and per type and channel in `notification_prefs`. Push is on by default for friend requests, accepted requests, invites and messages; account notices always come.
- **Sent from the database:**
  - A trigger on `notifications` posts the notification's id to the `send-push` function through pg_net (after commit), with the project URL and a shared secret from Vault.
  - It skips the push when the player has a tab in view that reported in the last 2 minutes, since the bell already shows it.
- **The wording:**
  - It's the notifications page's own code (`notification-text.ts`) and every locale's strings, bundled for Deno by `pnpm functions:push` into `_shared/push-words.gen.js`. CI fails while that bundle is stale.
  - A sanction's push leaves out its end, which the server would show in its own time zone.
- **Sending:** `web-push` 3.6.7 (MPL-2.0) only encrypts (RFC 8291, aes128gcm) and signs (RFC 8292, VAPID), through `generateRequestDetails`; Deno's `fetch` sends.
  - **Why this library:** it's the reference implementation, and a Deno test decrypts what it produces. The alternatives, @negrel/webpush (JSR, Deno-native) and web-push-neo, are younger.
  - **Risk:** its last release was in January 2024. If it breaks under Deno, move to one of those.
- **Devices are deleted** when their push service says they're gone (404 or 410), after 10 failures in a row, on sign-out, and with the account.
- **Allowed push services:** endpoints must belong to Google, Mozilla, Microsoft or Apple's push services. Both the database and the function check this, so a stored address can't point the function anywhere else.
- **Email:** the same preferences, plus `private.email_outbox` (no address copied, kept 7 days) for Phase 21's sender.

**Consequences.**

- **One function call per pushed notification.** An announcement to every player makes one call per player.
- **No retry:** a push lost to an outage stays lost, though the bell still has the notification.
- **iPhones and iPads** get push only once the site is added to the Home Screen (iOS 16.4+).
- **Off until set up:** without the keys, the Vault entries and `PUBLIC_VAPID_PUBLIC_KEY`, nothing is sent and settings don't offer push (RUNBOOK, "Web Push").

---

## ADR-0037: Real-time arenas on Cloudflare Durable Objects

**Date:** 2026-11-05 · **Status:** Accepted (Phase 9 Q1)

**Context.** SPEC §10.8 has the host's browser simulate an arena and send snapshots over Supabase Realtime. On Supabase's free plan that can't carry one full arena of 15: the project allows 100 messages a second, and a broadcast bills once per receiver (PROGRESS, Phase 9 plan). A browser host can also fake its own length, and leaves when its tab closes.

**Decision.**

- **One Worker,** `kefche-arena` (`apps/arena`), deployed by CI after the site:
  - **One Durable Object per arena,** holding the players' WebSockets and stepping the game at 30 Hz with the SDK's `ArenaHost`, the same code the solo arena runs in the page;
  - **One directory object per game:** it says which arena "Play online" joins, filling arenas before opening new ones.
- **The server decides everything:** players send only inputs; lengths, knockouts and lives are the server's. It reports each account's life to `submit-match` with a shared secret (`ARENA_SECRET`), and the life counts for stats, XP, the board and achievements.
- **Joining:**
  - only the site's pages may connect (`SITE_ORIGINS`);
  - the first message carries the player's Supabase access token, checked by `public.arena_entry` with that token. One request checks the token, the name, sanctions and the skins the player may wear.
- **Endless, drop-in arenas** (Q2): at most 15 people, bots to 10, a dropped player's worm kept 5 s.
- **Workers Free** to start. Workers Paid ($5/month) is the owner's call when usage needs it.
- **Supabase keeps** accounts, guests, results and everything else.

**Consequences.**

- **Cost:** players' messages bill at 20 to a request, and sending is free. A full arena costs about 26,000 requests and 461 GB-s an hour (ARCHITECTURE, "Real-time arenas"), so Workers Free allows about 3.8 full-arena hours a day, with requests running out first.
- **Past the daily limit,** arenas refuse until 00:00 UTC, and the game offers the solo arena (checked by simulation, step 12).
- **One region per arena:** a Durable Object lives near whoever first opened it, so players far from it see a longer round trip.
- **Another moving part:** a second Worker to deploy, its secret to set, and its usage to watch (RUNBOOK, "Arena server"). The SDK's protocol and `ArenaHost` keep the server game-agnostic: a new arena game is an entry in `src/games.ts`.

---

## ADR-0038: Arena netcode: snapshots with deltas, interpolation and prediction

**Date:** 2026-11-05 · **Status:** Accepted

**Context.** Arenas are played on phones over mobile networks, at 30 ticks a second, with up to 30 worms whose bodies are hundreds of points long. Movement must look smooth and respond at once, while the server stays the only authority (ADR-0037).

**Decision.**

- **Binary frames** (`arena-frames.ts`): inputs (a heading in one byte and a held action) and snapshots, with quantized positions, varints and zigzag for small changes. Text frames only for hello, welcome, respawn and errors.
- **Per-player snapshots at 15 Hz:** only what the player can see, encoded against the last snapshot sent to them. A WebSocket delivers in order, so deltas need no acknowledgement. A body goes as its head's move; the reader rebuilds it as the server did, and it goes whole when it comes into view or the rebuild wouldn't match.
- **Others drawn 100 ms behind,** between the two snapshots around that moment (`SnapshotBuffer`, timed by `ServerClock`), held still past the last rather than guessed.
- **The player's own worm predicted** with the rules' own movement (`moveHead`): inputs the server hasn't applied yet are played again on each snapshot, and any difference is eased out over 5 ticks.
- **Inputs only when they change,** at most 10 a second (the latest always goes), and a ping every 2 s. On any drop, it reconnects with backoff and a fresh token, and the server keeps the worm in play for 5 s.
- **Deterministic rules** (`det-math.ts`): no `Math.sin` and friends in the engine, so a solo life replays the same on the server (Phase 9 step 9c).

**Consequences.**

- **Measured** (step 12): about 1.25 KB/s per player down, 50 bytes/s up; snapshots every 63 ms (99th percentile 93 ms) on the local Worker. Input to screen 16–19 ms median on a phone profile at 4–6× CPU slowdown.
- **Inputs are the cost:** each player's input rate is most of the arena's billed requests. Lowering the cap from 10 to 6 a second would give about 5.7 full-arena hours a day on Workers Free instead of 3.8, at the price of larger corrections. It stays at 10 until play says otherwise.
- **100 ms behind** is the time others are shown late, on top of the round trip: a cut that looks close can miss. Knockouts are the server's.

---

## ADR-0039: PixiJS for arena rendering

**Date:** 2026-11-05 · **Status:** Accepted

**Context.** An arena draws hundreds of body segments, orbs and glows at 60 frames a second or more, on mid-range phones, beside the netcode's own work. SPEC §3 allows Canvas or PixiJS per game.

**Decision.**

- **PixiJS 8.22.0** (MIT), adopted after measuring it against Canvas 2D on the same scene: 2.8 ms against 7.9 ms a frame at 6× CPU slowdown on a phone profile (PROGRESS, Phase 9 step 6).
- **Loaded only with the game,** in a lazy chunk (about 164 KB gzip), with only the parts used (`pixi.js/graphics`, `sprite-tiling`, `skipExtensionImports`) and its `unsafe-eval` module, so it runs under the full Content-Security-Policy without `eval()`.
- **Pooled sprites** of a few textures made at start (a shaded disc, a glow, a dot, the grid), tinted per segment, so a worm of any length batches into a few draw calls. A warm-up frame is drawn while the game loads.
- **Names are page text** over the canvas, not PixiJS text: the browser shapes every script, and a new name costs no texture upload mid-game.
- The netcode's frame building (`frame.ts`) has no PixiJS, so it is tested in Node.

**Consequences.**

- **Smooth on a phone profile:** the whole client loop takes 1.2 ms median at 6× slowdown (2.4–2.7 ms with grown worms), and the step 12 run held the display's rate with no frame over 33 ms.
- **About 164 KB gzip** more for arena games, only when Play is pressed.
- **WebGL:** the scene asks PixiJS for WebGL, so a browser without it can't draw the arena.
- **Credits:** PixiJS is listed in the game's `CREDITS.md` and on the Credits page (Phase 17).

## ADR-0040: No word filter

**Date:** 2026-11-09 · **Status:** Accepted (owner decision, 2026-11-09); supersedes ADR-0035's word filter

**Context.** Since Phases 5 and 8, word lists (`supabase/blocked-terms/`, adapted from LDNOOBW, plus a drafted Bulgarian list) refused matching nicknames and bios, masked chat, and muted a player for 10 minutes after three masked messages in 10 minutes. The owner asked for the feature to be removed entirely.

**Decision.**

- **Removed:**
  - the word lists and `pnpm db:terms`;
  - in the database (`20261109100000_remove_word_filter.sql`): the matching functions (`has_blocked_term`, `mask_blocked_terms`, `blocked_spans` and their helpers), `filter_chat`, and the `blocked_terms`, `allowed_terms` and `filter_strikes` tables;
  - the `nickname_blocked` and `bio_blocked` errors and their strings;
  - what the guidelines and the privacy notice said about the filter.
- **Kept:** reserved nicknames (`admin`, `moderator`, `kefche` and the rest, with `private.normalize_term` catching look-alikes), rate limits, slow mode, reports with hiding at three accounts, sanctions, and blocks.
- **Past automatic mutes** keep the reason `filter`, which the database still allows. Nothing new uses it, and their notices show no reason.

**Consequences.**

- **Chat, nicknames and bios are shown as written.** Reports, moderators and blocks handle abuse, so the moderation queue (Phase 10, step 4) carries more of the load.
- **Less to maintain:** no lists to review in Phase 15, and no LDNOOBW attribution on the Credits page.
- **Less personal data:** no strikes are recorded, and the privacy notice no longer mentions them.
- **Release:** the migration goes to the hosted database like any other, and `send-push` is redeployed for its regenerated wording (`pnpm functions:push`).

---

## ADR-0041: The admin panel: staff RPCs, audited, one lazy island per section

**Date:** 2026-11-09 · **Status:** Accepted

**Context.** SPEC §14 asks for an admin panel for moderators and admins, usable on tablets, with every action in the audit log. The site is static, and anyone can load any page or call any RPC with their own token.

**Decision.**

- **The page decides nothing:** `/[locale]/admin/<section>/` is the same for everyone. Every read and change is a `security definer` RPC that checks the role (`private.is_staff_now`, `private.require_admin`), or a staff RLS policy. Every change writes `audit_log` in the same transaction.
- **Roles:** moderators get the dashboard, players, the moderation queue and chat tools; admins get everything. A role check fails with a stable code (`not_staff`, `admin_only`).
- **One lazy chunk per section,** loaded only after the panel has read the user's own roles, so players never download admin code. Each view gets its strings from the page (`AdminView`).
- **Translated like the rest of the site,** in an `admin` namespace in all 11 locales.
- **DMs** are read only from a report, and that reading is audited (owner decision Q4).

**Consequences.**

- **No client can skip a check,** and the RUNBOOK's SQL fallback calls the same functions.
- **A role change takes effect at once in the database,** even before the token's `app_roles` claim refreshes; the header's shield link may lag up to an hour.
- **The `admin` namespace is large** (about 520 strings); Phase 15 reviews the translations.

---

## ADR-0042: Game settings applied in the browser, enforced by the server

**Date:** 2026-11-09 · **Status:** Accepted (owner decision Q2)

**Context.** Admins need to turn a game off, feature it, or reorder the catalog without a deploy, but the catalog and game pages are static.

**Decision.**

- **`public.game_settings`** (public to read), changed through `staff_set_game`.
- **Pages apply it after they load** (`GameBadges.astro`, a plain REST read): badges, the catalog's order, and "temporarily unavailable" with the play area hidden.
- **The server refuses a disabled game at once** (`game_disabled`), through triggers on new plays, rooms, joins, a room's start and the rated queue, and in `arena_entry`; the arena server passes it on.
- **The arena server lists open arenas** (`GET /status`) for the panel.

**Consequences.**

- **A brief flash:** a page shows its built state until the settings arrive. A rebuild per change (the alternative) would avoid that, but costs a CI run and a stored GitHub token.
- **Games under way finish and count;** only new starts are refused.

---

## ADR-0043: Runtime feature flags, enforced where each feature is served

**Date:** 2026-11-09 · **Status:** Accepted (owner decision Q3)

**Context.** GIFs, global chat, DMs, quick match, online arenas and guest play may need to stop quickly (abuse, cost, an outage), without a deploy.

**Decision.**

- **`public.feature_flags`** (key and state public), changed through `staff_set_flag`.
- **Each flag is enforced where the feature is served:**
  - triggers on `messages` (GIFs, global chat, DMs) and on the rated queue;
  - a guard in front of `quick_match` (the old function moved to `private`);
  - `arena_entry`;
  - a trigger on `auth.users` refusing new anonymous users;
  - the `giphy` function.
- **Pages hide what's off:** `flags.client.ts` sets `<html data-flags-off>`, and CSS hides `[data-flag]` and shows `[data-flag-notice]`. The list is kept in localStorage, so the boot script applies it before the next paint.
- **Build variables stay a hard off-switch:** `PUBLIC_GIFS` and `PUBLIC_ARENA_URL`.

**Consequences.**

- **One more small read per page,** and a page opened before a change may still show what's off until reload; the server refuses it either way.
- **Errors aren't all graceful yet:** a visitor starting online play while guest play is off gets the room's general error.

---

## ADR-0044: Active players from one row per player per day

**Date:** 2026-11-09 · **Status:** Accepted (owner decision Q5)

**Context.** The dashboard needs daily, weekly and monthly active players. What's already kept (sign-ins, matches) misses players who only browse or chat, and recording activity is personal data.

**Decision.**

- **Each browser notes its player once per UTC day** (`note_activity`), from the live connection for accounts and from `ensureIdentity` for guests.
- **Storage:** one row per player per day in `private.activity_days`, deleted after 35 days. A daily job (`roll-activity`) keeps `private.activity_totals`, daily counts with no ids.
- **The privacy notice says so.**

**Consequences.**

- **WAU and MAU are exact for the last 35 days;** older history is daily totals only, so a past month's distinct players can't be recounted.
- **A browser that blocks storage notes its player on each page,** which the primary key absorbs.

---

## ADR-0045: Correcting results without replaying them

**Date:** 2026-11-09 · **Status:** Accepted

**Context.** SPEC §14 lists recomputing a player's or a game's boards and ratings. Boards keep only each player's best per period, the boards a game counts for are in its manifest (read by `submit-match`), and a rating moves with each rated game, so none of it can be rebuilt from the database alone.

**Decision.**

- **Results under review:** accept (it counts in stats, XP and streaks through `private.count_result`) or reject. A rejected result is kept with a new status, `rejected`, which no read policy shows.
- **Annul a counted result:** its XP is taken back and the board places it set are removed. Play counts, best scores and ratings stay.
- **Boards:** remove one entry, or a player's places on a game's boards.
- **Ratings:** start a player's rating in a pool again (1500 ± 350) rather than rebuild it.

**Consequences.**

- **Corrections are rough but honest:** an accepted result adds no board place or rating change, and a removed place is replaced by the player's next result.
- **A full rebuild** would need an Edge Function that replays matches with the engines; not planned.

---

## ADR-0046: Options for turn games, and rated pools that carry them

**Date:** 2026-11-10 · **Status:** Accepted (Phase 11, owner decision Q2)

**Context.** Checkers has two variants and Go two board sizes. Until now a turn game's engine config was fixed in its `mount()`, and rated play was chess's alone: the database named a rated clock by (game, timer), and `submit-match` judged rated games with chess.js. Checkers is to be rated in one pool per variant, on the same clocks.

**Decision.**

- **Options for every kind:** the manifest's `raceOptions` becomes `options`. A turn game's options are picked in the setup sheet or by a room's host (rooms already stored `settings.options`), and reach the game as `context.match.config`. `submit-match` sets aside a solo or hotseat match played with options its game doesn't offer.
- **A rated pool may carry options** (`RatedPool.config`, and `private.rated_clocks.config` in the database), only where they differ from the game's defaults. A clock is named by (game, pool, timer).
  - `rated_search` takes the pool, pairs only searchers of the same pool, and gives the room the pool's options, which then can't change.
  - A rated lobby's pool follows its options: the pool whose config they contain, the most particular one when several do.
- **Each rated game keeps its options and seed** (`rated_games.config`). `submit-match` decides a rated game other than chess with the game's own engine (`_shared/turn-rated.ts`), with chess's rules for clocks, out-of-turn moves and refused moves.

**Consequences.**

- **A new rated turn game** needs its pools in the manifest and the same rows in `private.rated_clocks` (a migration); no server code.
- **Chess is unchanged:** its clocks are each in one pool, so a search or a link may leave the pool out.
- **Rated games other than chess store no record of their moves** with the match (chess keeps its PGN); their moves stay in `private.rated_moves` for a day after the result, as chess's do.

**Amendment (step 18, Box Pusher).** An option may be marked `rooms: false`: it is picked only in the game's own menu (Box Pusher's 20 fixed levels per difficulty), rooms and setup sheets don't show it, and a room plays its first value (a fresh level). It is still part of the engine config, so `submit-match` checks it like any other option, and a leaderboard can name it in `when` (Box Pusher's boards count fresh levels only). A segmented control for 21 levels would not fit a phone, and a race on a fixed level gives nothing a fresh one doesn't.

---

## ADR-0047: Tables: hidden information held on the arena server

**Date:** 2026-11-11 · **Status:** Accepted (Phase 12 Q1; the owner left it to me)

**Context.** SPEC §10.6: in games with secret state (hands, roles, fleets, dice still to come), no browser may see another player's secrets, the host's included. Until now the host's browser ran every online turn game from a seed every member could read. SPEC §10.6 suggested an Edge Function that deals into `room_secrets` rows, with a call for every move. That puts each card played 200–400 ms away, counts every move against Supabase's monthly invocations, and still leaves online bots and dice in a browser.

**Decision.**

- **A table per room's match:** a Durable Object (`Table`) on the arena Worker, at `/tables/<room>/<match seed>`. Lobbies, seats, chat and the room's settings stay in Supabase; when the room starts, each member's page opens a WebSocket to its table, and `public.table_entry` checks their token against the room's seats (spectators if the room allows them).
- **The table holds the match:** it draws its own seed, publishes its SHA-256 at once and the seed itself at the end, so players can check the deal was fixed in advance. It checks every action against the engine, plays the bots, keeps the clocks, and sends each seat only `engine.view(state, seat)` (spectators `view(state, null)`). The last move is shown as `engine.viewAction` allows.
- **Which games:** turn games with `hiddenInformation: true` (secrets, or randomness that mustn't be known in advance, like dice). The page passes the arena URL as `context.online.table`, and `runTurnGame` uses `createTableSession` instead of the host's session. Without an arena server such a game can't be played online.
- **Results:** the table reports the seed and every move to `submit-match` with `ARENA_SECRET`. It replays them with the room's options and timer and records the match once (`private.table_matches`), counted for every account seated (guests aren't counted, as in arenas). Players ask for their record (`{ tableResult }`) for the results screen; reports from players about a table game are refused.
- **Absent players (Q4):** a player whose sockets are all closed for 15 s while it's their turn gets a stand-in bot (easy), shown as such, until they act again. A player who never connects counts as gone from the start.
- **Cheap to run:** the table sleeps between moves (the WebSocket Hibernation API). The match lives in storage, written once per change, pings are answered without waking it, and its only timer is one alarm, for the next clock to run out or stand-in to start. Bot moves are made at once, and browsers show them 400 ms apart; the next person's clock starts once those moves have been shown.
- **Bots on a budget of steps:** a Worker's clock doesn't move while code runs, so a table bot's `now()` advances 0.1 ms per call, and it gets a tenth of the browser's budget. Bots that search stop after a fixed number of steps.
- **Simultaneous choices** are turn engines with several seats to move, whose views hide pending choices; the unused `RoundEngine` interface is gone.

**Consequences.**

- **Workers Free, estimated** (to measure on the live server): a move from a person is one message (1/20 of a request) and one or two rows written (the match, and the alarm when there's a timer); bot moves add nothing of their own. A four-player card game with three bots is about 10 requests and 200 rows written, so the 100,000 rows written a day allow a few hundred games, shared with the arenas' requests.
- **CPU per event is unclear on Free:** Cloudflare's pages give Durable Objects 30 s but also say they share Workers' limits (10 ms on Free). Card bots on the table are kept to rule-based play and a small step budget; the first live games will show whether that's enough, and Workers Paid ($5/month) removes the doubt.
- **One region per table,** near whoever opened it first, as for arenas.
- **A new path to results,** reviewed with the security pass (Phase 19): tokens, seats, message sizes (64 KB), refused actions, and views that must never carry another seat's secrets.

## ADR-0048: Moves that can't be listed

**Date:** 2026-11-11 · **Status:** Accepted (Phase 12 step 24)

**Context.** Every place that takes a move (the table, the host's room session, the browser's bots, the server's replay in `submit-match`) took only a move that `engine.legalActions` listed, compared as data. Associations' move is a typed word, and the words can't be listed.

**Decision.**

- **`accepts(state, seat, action)`**, optional on `TurnEngine`: whether a move that arrived as plain data is legal for `seat` now. It must be as strict as `applyAction` (Associations checks the word: letters, digits, spaces, apostrophes and hyphens, up to 24).
- **`legalMove(engine, state, seat, action)`** in the SDK takes a listed move, or one the engine accepts, and every place that takes a move uses it; the Deno replay does the same, for seats that are to move.
- **`legalActions` still lists something:** what a clock running out or a stand-in may choose (no answer, in Associations), so timers and bots work as before.

**Consequences.** Every other game is unchanged. A game with typed moves shows free text to the other players in its match; that is like the room's chat without its reporting, so such a game keeps its words short and plain.

## ADR-0049: A game offered only in its content packs' languages

**Date:** 2026-11-11 · **Status:** Accepted (Phase 12 Q3)

**Context.** Who's the Spy and Associations need words in each language (SPEC §5: content packs, no silent fallback). Phase 12 writes English and Bulgarian packs; the other nine languages come with Phase 15. The manifest already had `contentPacks`, unused.

**Decision.**

- **Offered where there's a pack:** `listGames(locale)` leaves a game out of the catalog, its categories, the lobby browser, rooms and leaderboards in languages without its pack, and no page is built there.
- **Pages know their languages:** `AppShell` takes `locales`; hreflang lists only those, and the language switcher sends any other language to its catalog rather than to a page that doesn't exist.
- **The pack is a room option** (`pack`), so everyone in a room plays the same words; a value can be the default in some locales (`defaultIn`), so it starts as the page's own language.
- **The engine knows the words by number only:** the packs live in `content/<locale>.json`, loaded by the renderer and bots; the server replays without them.

**Consequences.** Adding a language to such a game is a pack, its locale in `contentPacks`, and an option value. Until then, a player whose site language has no pack doesn't see the game at all.

## ADR-0050: Word lists as hashed automata, the same file everywhere

**Date:** 2026-11-12 · **Status:** Accepted (Phase 13 Q2)

**Context.** Seven of Phase 13's word games must say whether a word exists, in English and Bulgarian, and so must the bots, the table and `submit-match` when it replays a result. Bulgarian is highly inflected: BgOffice's 72,235 headwords make 861,087 forms, 18 MB as text. A list that changes must not change how an old match replays.

**Decision.**

- **Sources:** English, ENABLE (public domain) for every valid word, and SCOWL's levels 10 to 35 for words people know (answers, bot plays); Bulgarian, BgOffice's spelling dictionary under MPL 1.1, every lower-case headword with every form its suffix rules make. The sources, their licences and the record of changes are in `packages/lexicons`.
- **Blocked words** stay valid (a player may type them) but are never an answer, a prompt, a hint or a bot's play.
- **One format:** a minimal acyclic automaton (DAFSA). Words that share an ending share nodes, so English is 482 KB (330 KB gzipped) and Bulgarian 339 KB (212 KB). It answers "is this a word" and "does any word start so" by walking, which Letter Grid, Anagrams and Word Builder's bots need. A lookup is about 0.25 µs.
- **Named by hash:** `pnpm words:build` writes each list once to `/lexicons/<lang>-<name>-<sha256>.kwl` (gzipped, but not named `.gz`, which servers may send with `Content-Encoding`) and never deletes an old one; `packages/lexicons/index.gen.ts` names the current files. Files are served immutable, and an old one stays, so a page open across a deploy keeps working. CI fails if the build would change anything.
- **The same reader everywhere:** `Lexicon` in `@kefche/game-sdk` is isomorphic. `loadLexicon` takes the place's own fetch, gunzip and SHA-256 and refuses a file that doesn't match its name; `fetchLexicon` does that in a page or a worker (with `DecompressionStream`), once per page.
- **Engines read lists from a registry:** a manifest names the lists its engine reads (`lexicons`); whatever runs the engine provides them first (`provideLexicon`), and the engine reads them with `lexiconOf(lang, name)`. The browser loads them before a game starts (`loadLexicons` in `@kefche/lexicons/browser`).
- **The server carries its own copy:** `words:build` also writes the current files, gzipped and in base64, into `supabase/functions/_shared/lexicons.gen.ts` (about 850 KB). `submit-match` imports it only to replay a word game (`readyLexicons`), checks each file's hash, and keeps the lists for the instance's life. Nothing is fetched and nothing needs configuring. A replay uses the lists of the code that's running, so a result submitted across a deploy that changed a list may go to review.

**Consequences.** A word game downloads its language's list once, a few hundred KB, cached for good. Changing a list is a new file, never an edit. A word that should count (or not) is fixed in the sources or the blocklists, then `pnpm words:build`. The server reads its lists on its first replay of a word game (about 80 ms).

## ADR-0051: A table that relays, and side actions that can't be listed

**Date:** 2026-11-18 · **Status:** Accepted (Phase 13 Q7)

**Context.** Draw & Guess (SPEC §20.6 #51) keeps its word secret, so it plays on a table (ADR-0047). Two things a table couldn't do yet: pass on a stream that mustn't be recorded (the drawing, several messages a second), and take a typed move from a player whose turn it isn't (a guess, from many players at once, without restarting anyone's clock).

**Decision.**

- **Typed side actions:** an engine may say `acceptsSide(state, seat, action)`, as `accepts` does for moves that can't be listed (ADR-0048). Such an action counts as a side action everywhere (`isSideAction`: the table, the host's session, one device, and `submit-match`'s replay): it leaves the clocks alone, and bots and random moves never choose it. The game's own engine caps them (Draw & Guess: 12 guesses a turn), and a table game may raise the table's per-seat budget for them (`sideActions`, 400 for Draw & Guess).
- **Side actions don't wait for the latest move:** the table no longer refuses one that named an older move count, since several players guess at once. A guess names its turn, so one sent as a turn ended is refused by the engine.
- **A relay:** in a game the table allows to (`relay` in `tables.ts`, which gives the key a relay must carry from the state: Draw & Guess's turn while drawing, or none), the seat to move may send `{"t":"relay","k":<key>,"d":…}` (8 KB at most). The table drops a frame whose key isn't the state's (a late one from a past turn, or a claimed later one that would have shut out the next drawer), passes the rest to every other socket and keeps the latest key's frames (a turn's) in memory only, up to 512 KB, for anyone who joins or comes back. Nothing relayed is stored, replayed or reported. The browser's table session offers it to the renderer as `session.relay` (`send`, and `listen`, which first replays what came before).
- **Draw & Guess's strokes** are integers on a 1000 × 750 sheet, batched every 100 ms (a new stroke, more points, undo, clear), and checked with a schema before they're drawn.

**Consequences.**

- The drawing is never in the database or the table's storage. A table that sleeps (after about ten seconds without a message) forgets it, so a player who comes back then sees a blank sheet until the next stroke.
- Relays cost messages, not rows: about ten a second from the drawer while drawing, each one message to the table (1/20 of a request) and one to each player.
- A guess is a recorded move, like any typed word (Word Chain, Categories): the match keeps it, and an offensive guess (the blocklist) is shown only to its guesser.

## ADR-0052: Speed results timed on the device, limited by the rules

**Date:** 2026-11-18 · **Status:** Accepted (Phase 13 Q6)

**Context.** The ten speed games score times and taps measured in the player's browser, which the server can't measure itself. Their boards would be worthless if any number could be posted, and unfair if honest fast play were thrown out.

**Decision.**

- **Timing:** a stimulus is stamped with the time of the animation frame that draws it (`useStimulus`), and a press with its own event's timestamp, on pointerdown (not click), Space or Enter (`SpeedPad`), both on `performance.now()`'s clock, so a busy page doesn't add to a reaction.
- **The limits are rules of each engine** (`HUMAN` in `@kefche/game-sdk`): a reaction under 100 ms is a false start, taps under 50 ms after the last one that counted don't count, and a run of 20 or more taps whose gaps spread under 3 ms (standard deviation) is a machine's and has no score. The server's replay applies them, as it applies every rule.
- **Claimed time is checked:** each action carries its measured time (`measuredMs`, bounded by the game's length) and returns it from `actionMs`, so `submit-match` refuses a log claiming more time than passed since the play was issued.
- **Boards say where they were measured:** a board with `device: true` notes that its results were timed on each player's own device. A game whose best score is its lowest (Reaction Flash) is listed in `private.lower_scores`, with a board sorted `"asc"`, and `pnpm functions:engines` checks the two agree.

**Consequences.**

- Boards compare people on different screens, browsers and phones; the limits stop only what no person could do. Measured in Chrome with the CPU slowed six times, Reaction Flash still read within a frame of the true time (11 ms early to 2 ms late).
- Fast honest play stands: simulated people tapping every 60 to 90 ms, with timestamps exact or aligned to 60 Hz or 120 Hz frames, were never voided, except 2 runs in 2,000 from an unusually steady 60 ± 4 ms tapper.
- Someone who scripts plausible human timings in their own browser can't be told apart. The boards are for fun, and say so.

## ADR-0053: Daily puzzles in each language

**Date:** 2026-11-18 · **Status:** Accepted (Phase 13 Q5)

**Context.** Word of the Day and the Mini Crossword are daily: one puzzle a day, the same for everyone. Their words differ by language, and the answer must reach the browser for the game to judge guesses there.

**Decision.**

- **One puzzle a day for each language**, changing at 00:00 UTC, from a schedule in the database (`words_of_the_day`, Phase 7's table; `daily_crosswords`), filled well ahead by migrations that never overwrite a day already set (TODO #6 and #7 for the next year's).
- **An admin override** for today or a coming day (`staff_set_word`, `staff_set_crossword`), audited; past days don't change.
- **The game's server side** comes through `context.daily` (today's puzzle, finishing it, the streak), from the manifest's `dailyPuzzle`. A day's game is recorded once (`finish_daily_word`, `finish_daily_crossword`), and kept on the device as it goes, so leaving the page doesn't start it over.
- **Streaks** per player, game and language in `daily_streaks`; a guest's on the device.
- **No leaderboards:** the answer is in the browser from the start, so a daily result can't be trusted the way a board needs. `submit-match` still checks that a daily play was that language's puzzle for today or yesterday (UTC), and sets anything else aside as `bad-daily`.
- **Practice** and races in rooms use the seed and the practice banks, never the daily schedule.

**Consequences.** Daily content is visible to everyone on its day, so it's written ahead and the owner reviews it before then (the Bulgarian words and clues especially). A language gets a daily puzzle only with its own content (Phase 15), and the schedules need refilling before they run out.

## ADR-0054: A deterministic physics kit of our own, not Matter.js

**Date:** 2026-11-19 · **Status:** Accepted (Phase 14 Q2; changes SPEC §3's physics row)

**Context.** SPEC §3 names Matter.js for the physics games. Their results count only if `submit-match` can replay them: a Billiards or Mini Golf shot is played in the player's browser and replayed on Deno, and the two must agree to the last bit. Matter.js turns bodies with the browser's own `Math.cos`, `Math.sin` and `Math.atan2` (in its 0.20.0 build, the latest, from June 2024). Hashing 200,000 results of each, Chrome 157, Node 24, Firefox 134 and WebKit 18.2 didn't all agree on any of the three, or on `Math.pow`; even Chrome and Node gave different `Math.sin` results. All four agreed on `Math.sqrt`, which IEEE 754 requires to be correctly rounded.

**Decision.**

- **Our own kit,** `physics.ts` in `@kefche/game-sdk`, built on `det-math` (ADR-0038):
  - **Balls** (moving circles) that roll, bounce and spin, against **walls** (fixed segments with a thickness, and fixed circles);
  - sequential impulses with restitution and friction, which turns balls (sliding becomes rolling);
  - substeps so that no ball moves more than half its radius in one, and a swept move past the cap, so nothing passes through a wall;
  - resting balls sleep, stay put until something hits them, and `settled` says when a shot is over;
  - `castCircle` for aiming lines and bots' shot planning;
  - a hook for each game's own forces (cloth, a curve, the wind).
- **Only** `+ − × ÷`, `Math.sqrt`, `abs`, `min`, `max` and rounding, in a fixed order. A world is plain data, so it can sit in a turn engine's state.
- **Games:** Billiards, Mini Golf, Bowling, Basketball Shots, and in Part 2 Air Hockey, Bumper Cars and the ball games. Each sets its own units and constants.

**Consequences.**

- **The same everywhere:** six fixture scenes (a billiards break, a shot at a rim, a pile of 40 under gravity, air hockey, a golf hole with bumpers, 200 circle casts) give identical bits in Node, Deno, Chromium, Firefox and WebKit.
- **Behaves as expected:**
  - an elastic head-on hit swaps speeds exactly;
  - a bounce with restitution 0.5 reaches 0.459 of the drop (theory 0.475);
  - a sliding ball rolls at 5/7 of its speed, as a sphere should;
  - a ball at 200 units a second stops at a thin wall;
  - a break settles without ever gaining energy.
- **Cheap:** a whole break (1,609 steps, 13 seconds of play) simulates in 4 to 19 ms, so bots can try many shots in a worker.
- **Stacks need more work:** a tall pile under gravity needs about 10 solver passes and 4 substeps to settle (4 passes by default, enough for tables and greens).
- **Less than Matter.js:** no boxes that turn, no joints, no compound bodies. Games that need them build them from balls and walls, or the kit grows when a game needs it.
- **No extra download** for these games, and nothing more to credit.

## ADR-0055: A race relay for ghosts and garbage lines

**Date:** 2026-11-19 · **Status:** Accepted (Phase 14 Q4)

**Context.** Bird Hop and Downhill Ski show the other racers as ghosts, and Falling Blocks sends cleared lines to the other racers as garbage (SPEC §20.4, §20.10). Races so far exchange only their progress, at most every 0.5 s, over Supabase Realtime (ADR-0024). Ghosts need about five frames a second from each racer. Supabase bills a broadcast once per receiver, so 8 racers would need 280 messages a second against the project's 100.

**Decision.**

- **A relay per room's race on the arena server:** a Durable Object, `RaceRelay`, at `/races/<room>/<match seed>`.
  - It admits the room's members with their own access token through `table_entry`, as tables do (ADR-0047). A spectator listens and can't send.
  - It passes each racer's JSON frames (1 KB at most, 20 a second at most) to everyone else, with the sender's seat.
  - It keeps nothing (no storage, no record, no report) and sleeps between frames.
- **Games ask for it** with `raceRelay: true` in the manifest (races played in rooms only). A race in a room then gives the game `context.race.relay` (`seat`, `racers`, `send`, `listen`), on a site with an arena server. Without one, the race plays without ghosts.
- **`createGhosts`** in `@kefche/game-sdk/browser` turns relayed frames into ghosts: each drawn 250 ms behind, between its two frames around that moment, held at its last, and gone after 3 s of silence.
- **Nothing relayed is checked:** a racer's own result is still the replay of its own moves (ADR-0024). Falling Blocks' garbage changes a racer's game, and nobody can check which lines a racer really received, so a race with garbage counts in its room only, not on boards (with Falling Blocks, Phase 14 step 8).

**Consequences.**

- **Cost:** each racer's frame is one message to the relay (1/20 of a request); sending is free. A 2-minute race of 8 at five frames a second is about 240 requests.
- **Checked locally** with real accounts in a race room:
  - seats and the spectator;
  - frames to everyone else and not back;
  - the size and rate limits;
  - refusals: another match, someone not in the room, a bad token, an old version, no hello;
  - a second tab taking over;
  - the SDK's client (16/16).
- **Frames sent while disconnected are lost.** A ghost's next frame replaces them, but garbage sent then never arrives, which is another reason those races count only in their room.

## ADR-0056: Real-time matches, in the page and on the arena server

**Date:** 2026-11-20 · **Status:** Accepted (Phase 14 Q3)

**Context.** Part 2's duels, team games and battles are short real-time matches between a room's seats, with a start, an end and placings (SPEC §20.5). Worm Rush's arenas (ADR-0038) are drop-in and endless, with lives and a population of bots, so they don't fit. A match against bots must still count, which means the server must be able to replay it, and an online match must have one authority so both players see the same ball.

**Decision.**

- **A new engine kind, `match`** (`match.ts` in `@kefche/game-sdk`): a world with fixed seats (people, bots by difficulty, teams), stepped in place at a fixed tick rate, with `over`, `placings` (seats level or on a team share a place) and `maxTicks`. Like arenas, no clocks, no `Math.random` and det-math only, so the same seed, seats and inputs give the same match everywhere. A seat's result is 1 alone in first place, 0.5 sharing it, 0 otherwise.
- **Sides** (added in step 19, Beach Volleyball): a team game names each seat's side with `teamOf(seat, seats)` on its engine, and a seat's result counts sides, not seats: 1 when its side alone is first (so both of a winning pair win), 0.5 sharing first with another side. The page, the arena server and the server's replay all take the sides from the engine (`matchTeams`), never from the room, so they can't disagree. Since step 23 (Asteroid Blaster's "together" or "against each other") `teamOf` also gets the match's options, and `MatchRunner` keeps the sides it worked out (`runner.teams`) for every result.
- **One runner everywhere:** `MatchRunner` steps the world with the people's inputs and lets each bot think every few ticks (its reaction time, on ticks spread by seat) from an Rng seeded by the match. The page, the arena server and the server's replay all run it, so bots behave the same in all three.
- **Against bots, or two on one device:** the page runs the match (`createMatchSession`), records each person's input at every tick (as it will be replayed: through the game's codec), and sends the record; `submit-match` replays it on the issued seed (`match-play.ts`) and counts the person's result against bots, or the match as played on one device, as for turn games. Two on one device share the screen with `createSplitControls`.
- **Online, on the arena server:** a Durable Object per room's match, `MatchRoom`, at `/matches/<room>/<match seed>`. It admits the room's members through `table_entry` (as tables and race relays do, so no new `match_entry` was needed), builds the match from the room's seats, bots and options on the match's seed, waits for the people (or 15 s), counts down, and runs only while the match lasts. Players send their input when it changes, at most ten times a second; everyone gets a JSON snapshot at the game's rate (30 a second for Paddle Duel). At the end it sends the placings and reports every tick's inputs to `submit-match` (with `ARENA_SECRET`), which replays them and records the match once for every account through `table_match_record`; each player then asks for their record as for a table's match.
- **Drawing:** the game draws from `frame()`, the snapshots either side of now, the same whether the page or the server runs the match. Online, snapshots are drawn 100 ms behind, and the player's own paddle or car is drawn from their own input at once (prediction).
- **Snapshots are plain JSON**, not binary as an arena's are: a match's world is a few paddles and a ball, and outgoing messages are free.

**Consequences.**

- **Cost, as measured locally:** a player sends one message per input change, at most ten a second, and nothing while still; incoming messages are billed 20 to a request. A 3-minute duel with both players always moving is at most 3,600 messages, about 180 requests, as the plan estimated, plus the Durable Object's time while the match runs (about 23 GB-s). Matches share Workers Free's 100,000 requests a day with the arenas, tables and race relays.
- **Checked locally:** Paddle Duel against a bot, replayed and counted (7/7); two on one device; and online with two accounts (10/10): seats, 30 snapshots a second, one player's moves reaching the other, at most ten inputs a second from a moving finger, the court turned round for the player at the top, the same end for both, and the match recorded once for both accounts. Deno replays the fixture and a small tug of war through the judge (4/4).
- **An absent player's side stands still,** and a match nobody is connected to for 30 s is dropped unreported. A Durable Object evicted mid-match loses it (rare while it ticks).
- **Results go through the room:** like tables' matches, room matches never reach the boards.

## ADR-0057: Word lists in six more languages, from Hunspell dictionaries

**Date:** 2026-12-01 · **Status:** Accepted (Phase 15 Q1, Q2)

**Context.** Phase 15 brings the dictionary games to German, Spanish, French, Portuguese, Russian and Arabic (Q1). ADR-0050's lists came from a word list (English) and a dictionary whose rules were suffixes only (Bulgarian). The six languages' open dictionaries are Hunspell files with prefixes, two levels of suffixes, circumfixes, flag aliases and other encodings, and their words people know need a source of their own. Each language also has its own convention for which marks make a letter.

**Decision.**

- **Sources:** the Hunspell dictionaries LibreOffice ships (frami for German, RLA-ES's `es_GQ` for Spanish, which holds every country's words, Grammalecte for French, VERO for Portuguese, Lebedev's for Russian, Ayaspell for Arabic), kept byte for byte as published, under the MPL 2.0 where there's a choice, German's under the GPL (owner decision Q2). Words people know: FrequencyWords' 2018 subtitle lists (CC BY-SA 4.0), cut to the dictionary's words. Each source, hash and licence is in `packages/lexicons/CREDITS.md`.
- **One expander** (`scripts/hunspell.mjs`) for every dictionary, Bulgarian's included (its list kept its hash): prefixes, two suffixes, cross products, continuation flags, circumfixes, NEEDAFFIX, ONLYINCOMPOUND and FORBIDDENWORD, flag modes and aliases. No compounding: a German compound counts if the dictionary lists it.
- **Folding,** in `words.ts`, read by the build itself (Node imports the TypeScript), so the lists can't drift from the games: German keeps ä ö ü and writes ß as ss; Spanish keeps ñ; French and Portuguese drop every mark (ç → c, œ → oe); Russian writes ё as е (32 letters, the most the file format holds); Arabic drops vowel marks and tatweel, and writes a hamza's seat as the bare letter (أ إ آ → ا, ؤ → و, ئ ى → ي), keeping ة and ء.
- **Arabic without clitics:** its prefixes (و ف ب ك ل ال, the question's أ) are not applied, so a word is a word, not "and with the word". Without them the list is 3 million forms, not 4.7 or more.
- **Proper names** are left out where a capital marks them; German capitalises nouns, so there only abbreviations go and some names stay valid (never in its common list), and Arabic drops what its dictionary tags as a place or person.
- **Keyboards:** QWERTZ (and QWERTY) for German, QWERTY with ñ for Spanish, AZERTY (and QWERTY) for French, QWERTY for Portuguese, ЙЦУКЕН for Russian, the usual Arabic layout, left to right as on a phone. A Latin keyboard types Russian and Arabic by key position, and ü ö ä and ñ where German and Spanish layouts have them.
- **The table reads one language:** a table provides only its match's pack's lists, not every language's.

**Consequences.**

- **Sizes** (gzipped): German 969 KB, Portuguese 1,078 KB, Russian 459 KB, French 271 KB, Spanish 246 KB, Arabic 199 KB, each common list 41 to 92 KB. A player downloads one language's lists once.
- **The arena Worker** grows from 1.6 to 6.4 MiB (64 MiB allowed, no compressed limit); parsing it takes 23 ms rather than 18. A table reads one language's list in 1.5 to 5 ms; the Edge Functions, which read every language's lists for a replay, about 20 ms.
- **The build** takes about 85 s.
- **Generous lists:** Hunspell rules make some rare forms (Portuguese diminutives and superlatives, Spanish verbs with pronouns attached), which count as words; the common lists keep hints and easier bots to frequent words.

## ADR-0058: Typed words in Hindi, Japanese and Chinese

**Date:** 2026-12-02 · **Status:** Accepted (Phase 15 step 15)

**Context.** The word kit (`words.ts`, ADR-0050, ADR-0057) folds a typed word to its language's letters and rejects anything else, and its lists hold an alphabet of at most 32 letters. Hindi, Japanese and Chinese fit neither, so their dictionary games stay hidden (Q1). But Draw & Guess, and later games of typed words, only need to read a guess, compare it with an answer, and hide an offensive one. Japanese also writes most words in more than one way (猫, ねこ, ネコ).

**Decision.**

- **`text.ts` in the SDK,** beside `words.ts`: `TEXT_LANGS` (hi, ja, zh), `foldText`, `textOf` and `textLength`. A typed word is folded with NFKC and without spaces. Hindi drops the nukta and writes candrabindu as anusvara, and Japanese writes katakana as hiragana. A word must then be written only in its language's script (Devanagari; kana and kanji; Han).
- **Other spellings in the content:** a game's pack may list, for each word, the other spellings that also count (`also`). Japanese words written in kanji list their kana reading, and a few words in other languages list their regional names (Spanish _carro_ for _coche_). Homophones may share a spelling (橋 and 箸 are both はし), and either word is guessed by it.
- **Blocked words** for the three languages are a plain list in `@kefche/lexicons/text-blocked` (`isBlockedText`), written for kefche like the other eight. Japanese and Chinese have no spaces between words, so a word is blocked when it contains an entry, and entries are long enough not to occur in ordinary words.
- **The word field** (`WordInput`) takes these languages and leaves their text as typed (no letter filter, no phonetic keys), so input methods work. The game judges the text.

**Consequences.**

- **Draw & Guess** plays in all 11 languages; English and Bulgarian compare exactly as before.
- **Blanks** count letters without Hindi's vowel signs and virama (मधुमक्खी is 5), and characters in Japanese and Chinese.
- **A guess in Latin letters** (Hinglish, romaji, pinyin) doesn't count in those languages. Players type in the script, as the FAQ says for Hindi.
- **Short lists:** the three blocklists are 29 to 39 entries, for native review with the rest.

## ADR-0059: Categories' first letter in every script

**Date:** 2026-12-02 · **Status:** Accepted (Phase 15 step 16)

**Context.** Categories draws a letter each round, and an answer counts only if it starts with it. In the word kit's languages that is the answer's first letter. Arabic answers often start with the article ال, which players of «إنسان حيوان جماد» don't count. Hindi, Japanese and Chinese have no alphabet in the word kit (ADR-0058), and Chinese has no letters at all.

**Decision.**

- **Each language's rule,** in the engine (`initialsOf`):
  - **Arabic:** a leading ال isn't counted (الجزائر is for ج), and hamza seats fold as everywhere (أسد is for ا).
  - **Hindi:** the first Devanagari letter (स्पेन is for स; nukta folded, so फ़्रांस is for फ).
  - **Japanese:** the first kana, katakana as hiragana and without voicing marks (ゴリラ is for こ). A kanji has no letter, so a known answer in kanji goes by its kana reading (the pack's `also`), and an unknown one goes to the room's vote.
  - **Chinese:** the first letter of the first character's pinyin (北京 is for B). The table (`content/zh-initials.json`, 15 KB gzip) holds GB2312's 6,763 characters, sorted into letters by the pinyin order of Unicode's collation data (`scripts/categories-pinyin.mjs`). About 30 characters that start common words with a second reading (重庆, 长沙, 厦门) count for both letters. A character outside the table goes to the vote.
- **Answers keep their script as written** in Hindi, Japanese and Chinese (アメリカ stays katakana) and are compared folded (`answerKey`), so アメリカ and あめりか count as the same answer.
- **The sheet** shows a line on the rule in Arabic, Japanese and Chinese games, and warns about a wrong first letter only when it can tell.

**Consequences.**

- **Categories plays in all 11 languages;** English and Bulgarian judge exactly as before.
- **Leniency over strictness** where the rule can't tell: the room decides, as it does for any answer the game doesn't know.
- **The Chinese table** ships with the game's engine to every player, like the answer packs. The per-language content loading planned with Mini Crossword (step 25) can move it out.

## ADR-0060: A game's content loaded per language

**Date:** 2026-12-02 · **Status:** Accepted (Phase 15 step 25)

**Context.** Trivia, Categories and the Mini Crossword carry content written for each language: questions, answer packs and pinyin initials, and puzzles with their clues. Their engines imported every language's file, so whoever pressed Play downloaded all of them: Trivia's engine chunk grew to 138 KB gzipped with its 11 banks, and Categories' to 78 KB. Six more crossword banks would add as much again. The servers are different: they replay any language, so they need every pack, and synchronously.

**Decision.**

- **A per-game store in the SDK** (`contentPacks<Pack, Data>(game, loaders)` in `content.ts`), like the word lists' (ADR-0050):
  - **`of(pack)`** is what the engine reads, and it throws if the pack hasn't been provided;
  - **`load(pack)`** runs the pack's loader once, a dynamic `import("../content/<pack>.json")`, so each language becomes its own chunk;
  - **`provide(pack, data)`** hands it a pack that's already bundled.
- **The browser loads only the pack it plays,** before the engine starts: in the puzzle flow's `create` (Trivia, Mini Crossword), in a turn game's `ready` (Categories), and in its bot worker. The Mini Crossword also loads its pack before checking today's puzzle on the menu.
- **The servers provide every pack at once** from each game's `engine/all-content.ts` (`provideAllContent`, static imports):
  - the Edge Functions' engine bundle calls it for every game that has one (`scripts/functions-engines.mjs`);
  - the arena's tables call it for Categories (`@kefche/game-categories/all-content`).
- **Chinese pinyin initials** become part of Categories' Chinese pack, so only Chinese games load them.

**Consequences.**

- **Trivia's engine chunk** falls from 138 KB to 3 KB gzipped, plus 11 to 14 KB for the language played; Categories' and the Mini Crossword's likewise. More languages cost nothing to players of the others.
- **The engines stay pure and synchronous.** Reading a pack that wasn't provided fails loudly, as a list that wasn't loaded does.
- **Replays are unchanged:** the servers bundle every pack as before, and the fixtures replay as they did.
- **A new game with content per language** follows the same pattern: loaders in the engine, `all-content.ts` for the servers, and a load before the engine starts (ADDING_A_GAME).

## ADR-0061: A web app manifest in each language

**Date:** 2026-12-03 · **Status:** Accepted (Phase 16 step 1)

**Context.** SPEC §16 asks for an installable site: a Web App Manifest with the name, icons (maskable too), theme colours for both themes, `display: standalone` and shortcuts to the Daily Challenge and Continue Playing. There is no offline mode (ADR-0014), and the site lives under one path per language.

**Decision.**

- **One manifest per language** (`/<locale>/manifest.webmanifest`, built with the pages), linked from every page in its language: the description and the shortcuts' names are translated, `lang` and `dir` are set, and `start_url` is that language's home, so the app opens in the language it was installed from.
- **One app:** every manifest has `id: "/"` and `scope: "/"`, so installing from /de/ or /fr/ is the same app, which can still go to any language.
- **No service worker for install.** Chrome's current criteria ask for HTTPS, a name, 192 px and 512 px icons, a `start_url`, a standalone-type `display`, and some engagement; no service worker. Checked with Chrome's installability report. The push-only worker (ADR-0036) is unchanged.
- **Colours:** `theme_color` is the header's surface and `background_color` the page background (light, in the manifest); every page also has a `theme-color` tag per system theme, which follows a theme the player chose (the boot script and `applyThemePreference`). The values live in `features/pwa/app-colors.ts`, copied from `tokens.css`.
- **iOS:** `apple-mobile-web-app-*` tags and the existing `apple-touch-icon`.
- **Shortcuts** open the home page's daily card (`#daily`) and Continue Playing (`#continue`).

**Consequences.**

- The site installs on Android and desktop through the browser's prompt, and on iOS through Safari's Share menu; nothing is cached, so a deploy still reaches players on their next page load.
- A new language gets its manifest with the rest of its pages.
- The richer install dialog (screenshots and a description) is optional and not used yet.
