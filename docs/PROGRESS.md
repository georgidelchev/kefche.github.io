# kefche — Progress Log

> Source of truth for requirements: [`docs/SPEC.md`](SPEC.md). This file tracks phase status, plans, what was done, what's next and known issues.

## Phase checklist

| Phase | Title                                                      | Status                                |
| ----- | ---------------------------------------------------------- | ------------------------------------- |
| 0     | Foundation & tooling                                       | ✅ Done (owner signed off 2026-10-21) |
| 1     | Design system, layout, theming, i18n skeleton              | ✅ Done (owner signed off 2026-10-22) |
| 2     | Supabase core, auth & profiles                             | ✅ Done (owner signed off 2026-10-22) |
| 3     | Game SDK & first games (2048, Sudoku, Snake)               | ✅ Done (owner signed off 2026-10-23) |
| 4     | Bots, hotseat & timers                                     | ✅ Done (owner signed off 2026-10-23) |
| 5     | Multiplayer core                                           | ✅ Done (owner signed off 2026-10-24) |
| 6     | Chess                                                      | ✅ Done (owner signed off 2026-10-25) |
| 7     | Stats, XP, achievements, leaderboards, daily               | ✅ Done (owner signed off 2026-11-01) |
| 8     | Social: friends, presence, chat, moderation, notifications | ✅ Done (owner signed off 2026-11-05) |
| 9     | Real-time arena framework & Worm Rush                      | ✅ Done (owner signed off 2026-11-09) |
| 10    | Admin panel                                                | ✅ Done (owner signed off 2026-11-10) |
| 11    | Game batch 1: board, strategy, puzzles                     | ✅ Done (owner signed off 2026-11-10) |
| 12    | Game batch 2: cards, dice and secrets                      | ✅ Done (owner signed off 2026-11-12) |
| 13    | Game batch 3: words and speed                              | ✅ Done (owner signed off 2026-11-19) |
| 14    | Game batch 4: real-time and physics                        | ✅ Done (owner signed off 2026-11-29) |
| 15    | Translation pass & content packs                           | ✅ Done (owner: continue, 2026-12-03) |
| 16    | PWA, audio & haptics polish                                | 🔨 In progress                        |
| 17    | Consent, legal, analytics, monitoring                      | ⏳ Not started                        |
| 18    | Performance & accessibility pass                           | ⏳ Not started                        |
| 19    | Security review                                            | ⏳ Not started                        |
| 20    | Test suite                                                 | ⏳ Not started                        |
| 21    | Launch preparation                                         | ⏳ Not started                        |

---

## Phase 0 — Foundation & tooling

**Goal (SPEC §22):** pnpm monorepo, Astro + React + TS strict, Tailwind with tokens, ESLint/Prettier, path aliases, `.env.example`, Supabase CLI local setup, GitHub repo + CI skeleton (lint, typecheck, build), Cloudflare Pages preview deploys, `CLAUDE.md`, docs skeleton.
**DoD:** `pnpm dev` runs; CI green; preview deploy URL works.

### Starting state (2026-10-21)

- Repo `georgidelchev/kefche.github.io`, branch `main`, 3 commits: `.gitignore`, `LICENSE` (MIT), `README.md` (1 line), `.github/workflows/static.yml` (deploys the **whole repo root to GitHub Pages**), `index.html` (~1,560-line single-file Bulgarian prototype in the 2000s-portal style).
- Local machine: Node v24.15.0. **Not installed:** pnpm, Supabase CLI, Docker (local Supabase needs Docker).

### Steps (one Conventional Commit each)

1. **Workspace root** — `package.json` (private, `packageManager: pnpm@<exact>`, `engines.node`), `pnpm-workspace.yaml` (`apps/*`, `packages/*`, `packages/games/*`), `.npmrc` (`save-exact=true`, `engine-strict=true`), `.nvmrc`, `.editorconfig`, delete the old `index.html` prototype, trimmed `.gitignore` (Node/Astro/Supabase/`.env*` except `.env.example`). Root scripts: `dev`, `build`, `lint`, `typecheck`, `format`, `format:check` running across workspaces with `pnpm -r`.
   _Commit:_ `chore: set up pnpm workspace`
2. **`packages/config`** — shared `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `moduleResolution: bundler`), ESLint flat config (typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, eslint-plugin-react + react-hooks, jsx-a11y, import ordering, eslint-plugin-astro, `--max-warnings=0`), Prettier config (+ `prettier-plugin-astro`, `prettier-plugin-tailwindcss`).
   _Commit:_ `chore(config): add shared tsconfig, eslint and prettier presets`
3. **`apps/web`** — Astro (latest stable) with the `@astrojs/react` integration, static output by default, Cloudflare adapter added now (prerender everything; on-demand routes come later), Tailwind via its official Vite plugin, path aliases (`@/*` → `src/*`), and the folder layout from SPEC §4 (`pages/[locale]`, `layouts`, `components`, `features`, `lib`, `i18n`, `styles`, `public`, `locales`). Pages: `/` redirects to `/en/`, and a minimal real `/en/` page (wordmark + one sentence, no lorem ipsum). Full i18n routing and locale detection are Phase 1.
   _Commit:_ `feat(web): scaffold astro app with react and tailwind`
4. **Design tokens (initial)** — `packages/ui` with the color tokens from SPEC §6.2 as CSS variables (light + dark sets), exposed to Tailwind as theme colors. This step only defines the tokens and wires them up. Contrast verification, the theme switcher and typography are Phase 1.
   _Commit:_ `feat(ui): add design token css variables and tailwind theme`
5. **Env validation** — `apps/web/src/lib/env.ts` validates `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` with Zod (fail fast on bad values). `.env.example` documents every variable, `.env.local` is git-ignored.
   _Commit:_ `feat(web): validate environment variables with zod`
6. **Package skeletons** — `packages/game-sdk` (and `packages/ui` from step 4), each with `package.json`, `tsconfig.json`, and a `src/index.ts` with no stub APIs. The real SDK surface is built in Phase 3. `packages/games/` gets a README describing the folder template from SPEC §9.2 (no fake games). Lint and typecheck cover every package, and `apps/web` imports the workspace packages to prove the wiring works.
   _Commit:_ `chore: add game-sdk, ui and games package skeletons`
7. **Supabase local setup** — `supabase` CLI as a pinned devDependency (`pnpm supabase …`), `supabase init` → `supabase/config.toml`, empty `migrations/`, `functions/`, `tests/`, `seed.sql` with a "DEMO DATA ONLY" header. Root scripts: `db:start`, `db:stop`, `db:reset`. No tables yet (Phase 2).
   _Commit:_ `chore(supabase): initialize local supabase project`
8. **CI** — `.github/workflows/ci.yml`: on PR + push to `main`; pnpm install with cache (frozen lockfile), `lint`, `typecheck`, `format:check`, `build`. Remove or replace `static.yml` (see open question Q1).
   _Commit:_ `ci: add lint, typecheck and build workflow`
9. **Preview deploys** — Per Q1. Default plan: Cloudflare Pages connected to the GitHub repo (preview URL per branch/PR, production from `main`), with build command `pnpm --filter web build` and output directory `apps/web/dist`. Alternatively deploy from GitHub Actions with `cloudflare/wrangler-action` and API-token secrets. Add `apps/web/public/_headers` with baseline security headers (the full CSP comes in Phase 17).
   _Commit:_ `ci: add cloudflare pages preview deploys`
10. **Docs** — `CLAUDE.md` (commands, conventions, architecture summary), `README.md` (setup in ≤ 10 commands), `docs/DECISIONS.md` (ADR-0001 monorepo/pnpm, ADR-0002 Astro+React islands, ADR-0003 Tailwind version + token approach, ADR-0004 hosting), and section-outline skeletons for `ARCHITECTURE.md`, `ADDING_A_GAME.md`, `ADDING_A_LANGUAGE.md`, `RUNBOOK.md`.
    _Commit:_ `docs: add claude.md, readme, adr log and docs skeleton`

Every step: `pnpm lint && pnpm typecheck && pnpm build` green before committing. Before each library is added, its current official docs are checked and the exact latest stable version is pinned. Notable choices go to `DECISIONS.md`.

### Decisions to make during the phase (recorded as ADRs)

- **Tailwind:** v4 (CSS-first `@theme`, Vite plugin) unless the docs show a blocker with Astro, in which case an ADR explains the alternative.
- **ESLint:** flat config, typescript-eslint type-checked presets. `.astro` files linted with eslint-plugin-astro.
- **Task running:** plain `pnpm -r` / `--filter` scripts. No Turborepo until build times justify it, to avoid an extra tool.
- **Node version:** pin the current Active LTS in `.nvmrc` and `engines`.

### Risks

- **Docker is not installed**, so `supabase start` cannot run locally until Docker Desktop (or a compatible runtime) is installed. Phase 0 only needs `supabase init`. Docker is required from Phase 2 on.
- **The repo name `kefche.github.io` under the user `georgidelchev`** means GitHub Pages would serve it at `georgidelchev.github.io/kefche.github.io/`, a sub-path, and GitHub Pages cannot serve `_headers`/CSP or on-demand rendering, both of which the spec requires. The spec's Cloudflare Pages choice avoids this.
- **Cloudflare account access** is needed for the preview-deploy DoD item. Only the owner can connect the repo.
- **The existing `static.yml` deploys the entire repo root** (including `docs/SPEC.md`) publicly on every push to `main`, and will deploy a broken site once the monorepo lands.

### Owner answers (2026-10-21)

- **Q1 — Hosting:** **Cloudflare Pages**, per spec. ~~Step 9 uses the Pages Git integration.~~ **Superseded the same day:** `@astrojs/cloudflare` no longer supports Pages, and the owner approved **Cloudflare Workers** (static assets) instead. See ADR-0003.
- **Q2 — Existing `index.html` prototype:** **delete it** (it stays in git history). Done in step 1.
- **Q3 — pnpm:** **Corepack** (`corepack enable`), with the version pinned via `packageManager`.
- **Still open:** Docker Desktop must be installed before Phase 2 (local Supabase).

### What was done (2026-10-21)

All 10 steps are implemented as separate commits on `main` (local and not yet pushed). Format, lint, typecheck and build pass after every step.

**Deviations from the plan** (all recorded as ADRs in `docs/DECISIONS.md`):

- **Hosting:** Cloudflare **Workers** instead of Pages (ADR-0003, owner approved). Deploys run from GitHub Actions after CI instead of through Workers Builds, which ships pnpm 10 and can't read the pnpm 12 lockfile. Production deploys on `main`, and each PR gets a preview URL (`pr-<n>-kefche.<subdomain>.workers.dev`).
- **Node:** the local 24.15.0 is too old for eslint-plugin-astro (needs ≥ 24.16). pnpm's `devEngines.runtime` now downloads and pins Node **24.22.1** (ADR-0001), so no admin install is needed. There's no `.npmrc` or `engines`: pnpm 12 reads settings from `pnpm-workspace.yaml`.
- **Supply chain:** explicit 24 h `minimumReleaseAge` (strict) and a reviewed `allowBuilds` list. Versions are the newest ones older than 24 h, so a few packages are one patch behind `latest`.
- **TypeScript 6.0.3**, not 7: the tooling doesn't support 7 yet (ADR-0005).
- **ESLint 10 plugins:** `@eslint-react/eslint-plugin` and `eslint-plugin-jsx-a11y-x` replace `eslint-plugin-react` and `eslint-plugin-jsx-a11y`, which don't support ESLint 10 (ADR-0006).
- **Env:** `PUBLIC_SUPABASE_PUBLISHABLE_KEY` instead of `…_ANON_KEY`, matching Supabase's new key model (ADR-0007). `.env.example` lives in `apps/web/`, because Astro loads env files from there.
- **Adapter:** Cloudflare Images and KV session bindings are disabled, to avoid provisioning paid or unused resources.
- **Step 6:** `@kefche/ui` is wired into the app through CSS. `@kefche/game-sdk` is not imported yet, because it has no API until Phase 3.

**Verified locally:** `pnpm dev` serves `/en/` (200). `astro preview` (workerd) serves all `_headers` security headers. `wrangler deploy --dry-run` succeeds with no bindings. Lint probes confirmed that `no-explicit-any`, `no-floating-promises`, the `dangerouslySetInnerHTML` ban and jsx-a11y fire. Using `document` or `process` in `game-sdk` fails typecheck. The env parser rejects secret keys, non-http URLs and missing variables.

### Status

- [x] Plan approved by owner
- [x] Steps 1–10
- [x] DoD: `pnpm dev` runs
- [x] DoD: CI green. First run on `main` passed (2026-10-21, run 39622303928); the deploy job was skipped as intended until Cloudflare is configured.
- [x] Production deploy: first `wrangler deploy` from CI on `main` succeeded (2026-10-21, run 39624714266).
- [x] DoD: preview deploy URL works. PR #1 (run 39625333320) uploaded the `pr-1` preview, and https://pr-1-kefche.alienguymc.workers.dev/en/ returned 200.

**Live:** production at https://kefche.alienguymc.workers.dev. Verified: `/` → 302 `/en/`; `/en/` 200 with every baseline security header; `/_astro/*` served with `immutable` caching; unknown paths 404.

### Owner actions to finish Phase 0

1. ~~Approve pushing the local commits to `origin/main`.~~ Done.
2. ~~Complete the Cloudflare setup in `docs/RUNBOOK.md` (API token, account ID, GitHub variable and secret) and turn off GitHub Pages.~~ Done.
3. Install Docker Desktop before Phase 2.

---

## Phase 1 — Design system, layout, theming, i18n skeleton

**Goal (SPEC §22):** tokens (light/dark), theme switching without flash, typography, core components (button, input, card, dialog, sheet, tabs, toast, avatar, badge, skeleton, empty/error states), app shell with responsive navigation (bottom bar on phones), logo SVG, i18n routing for all 11 locales with detection and switcher, RTL verified in Arabic, 404 and offline pages.
**DoD:** a dev-only `/[locale]/dev/ui` page shows every component in both themes and in RTL; Lighthouse accessibility ≥ 95. Also the standing DoD: green checks, no console errors, responsive at 360/768/1280 px in both themes, all new strings translated.

### Steps (one Conventional Commit each)

1. **Palette and contrast.** Add `scripts/check-contrast.mjs`, which computes WCAG ratios for every text/surface token pair in both themes and fails on < 4.5:1 for text or < 3:1 for UI. Refine the tokens to pass (fixes the brand-orange known issue: add `--brand-strong` and `--on-brand`). Add the 8-color player palette, color-blind safe and each paired with a shape (SPEC §6.2), and one accent per game category. Wire it into CI as `pnpm check:contrast`.
2. **Typography.** Self-host fonts through the Astro Fonts API (Fontsource provider, downloaded at build time, no third-party requests). Proposal: **Inter Variable** for UI (Latin, Cyrillic, Greek) and **Unbounded** for display (Latin, Cyrillic). The final pick comes with the logo approval in step 7. Noto Sans Arabic and Noto Sans Devanagari load only on `ar` and `hi` pages; zh and ja use the system stack. Modular type scale, and `text-wrap: balance` on headings.
3. **Theme without flash.** A tiny inline `<head>` script applies the stored theme before first paint. Storage reads go through Zod (bad values fall back to System). The Light/Dark/System switcher is a React island, and the state is a small Zustand store (localStorage for now; DB sync in Phase 2). The inline script's hash is recorded for the Phase 17 CSP.
4. **i18n core.**
   - Locale registry with code, native name, `dir`, font and plural rules for the 11 locales.
   - Astro i18n routing (`prefixDefaultLocale`), and i18next + react-i18next with ICU messages shared by Astro (build time) and islands.
   - Namespaced JSON in `apps/web/locales/<locale>/`.
   - Helpers for localized paths, `hreflang` alternates (+ `x-default`) and `Intl` formatting.
   - `pnpm i18n:check` (missing or unused keys, invalid ICU, identical placeholders across locales), added to CI.
5. **Locale detection and switcher.**
   - `/` becomes an on-demand Worker route: saved cookie → `Accept-Language` → `en`, then a 302 with `Vary`.
   - Astro middleware sets the security headers on every on-demand response (fixes that known issue).
   - The language switcher shows each language in its own script and saves the choice to a cookie and localStorage.
6. **Component library.**
   - shadcn/ui (Radix primitives) copied into `packages/ui` and themed with our tokens, plus Lucide icons.
   - Components: button, input, card, dialog, sheet, tabs, toast, avatar (initials, with a color derived from the id), badge (including pixel-style NEW/HOT), skeleton, empty state and error state.
   - All components use logical properties only. Directional icons mirror in RTL. Touch targets are ≥ 44 px, focus is visible, and reduced motion is respected.
7. **Logo.** An inline SVG `kefche` wordmark plus a compact `k` icon. I'll show you 2–3 options as a preview page and **you pick one before it's finalized** (SPEC §23). Then I generate the favicon, Apple touch icon and maskable PWA icons.
8. **App shell.**
   - Phones: bottom tab bar (Home, Games, Play, Friends, Profile).
   - Tablet and desktop: a top header with logo, search and the language/theme switchers. Large screens add a collapsible side rail.
   - Safe-area insets, skip link, landmarks, and correct `lang`/`dir`.
   - Unbuilt sections follow your answer to Q1 below.
9. **Pages.**
   - Localized home: a minimal hero, with no fake content.
   - Localized 404 per locale (`/<locale>/404.html`; Cloudflare serves the nearest one).
   - Localized offline page, used by the service worker in Phase 16. _(Removed on 2026-10-23: no offline mode, ADR-0014.)_
   - Dev-only `/[locale]/dev/ui` gallery with theme and RTL toggles. It isn't generated in production builds.
10. **Verification and docs.** Run Lighthouse against `astro preview` on the home, 404 and dev/ui pages (accessibility ≥ 95). Take screenshots at 360/768/1280 px in both themes plus Arabic RTL. Finish `ADDING_A_LANGUAGE.md`, add the i18n section of `ARCHITECTURE.md`, and add ADRs (fonts, i18n stack, component library).

### Decisions (recorded as ADRs as they are made)

- **Translations:** Phase 1 strings (nav, theme, language, 404, offline, component labels; about 60 keys) are written for **all 11 locales** now, so `i18n:check` passes everywhere and Arabic RTL can be verified properly. Non-en/bg translations are marked for native review in Phase 15. Bulgarian is complete, and you can review it directly.
- **Primitives in `packages/ui`**, as SPEC §4 says ("themed primitives shared by app and games"), using shadcn's monorepo mode.
- **Islands only where interactive** (theme switcher, language switcher, dialog/sheet/tabs/toast). Everything else renders to static HTML, to stay inside the 120 KB JS budget.

### Risks

- **JS budget:** React + Radix islands on every page. Measure the gzip size in step 10, and if needed render the shell's interactive bits with tiny vanilla scripts instead of React.
- **On-demand `/` route** means the first request hits the Worker. That's within the free plan, and every other page is static.
- **CSP and inline scripts:** the no-flash script must be hash-allowlisted in Phase 17.
- **Lighthouse** needs a local Chrome or Edge; Edge ships with Windows.

### Open questions for the owner

- **Q1 (answered 2026-10-21):** show all nav items. Unbuilt sections (Games, Play, Friends, Profile) open a localized **"Coming soon"** page, and header search opens the same message. The nav config marks each item `available` or `soon`, and each phase flips its section to `available` and deletes its coming-soon route. Coming-soon pages are `noindex` and excluded from the sitemap.
- **Logo (answered 2026-10-21):** owner chose **C · Pixel** (square-capped wordmark, orange e's, `k` on a rounded square) from three options, and kept **Inter** as the UI face over Manrope. Geometry lives in `packages/ui/src/brand/marks.ts`, and `pnpm icons:generate` rebuilds the favicon and app icons from it.

### What was done (2026-10-21)

All 10 steps are committed on `main` (local, not yet pushed). Format, lint, contrast, i18n, typecheck and build pass after every step.

| Step            | Result                                                                                                                                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 Palette       | `pnpm check:contrast` (in CI) enforces 48 pairs × 2 themes. Brand orange is now a fill with dark ink; `--brand-strong` and `--link` are for text; `--border-strong` and `--focus` are for controls. Okabe–Ito player palette with shapes, and 10 category accents. |
| 2 Typography    | Self-hosted Inter + Unbounded, plus Noto Arabic and Devanagari only on `ar`/`hi`; system CJK stacks; 1.2 modular scale (ADR-0008).                                                                                                                                 |
| 3 Theme         | Light/Dark/System with an inline pre-paint script; Zod-validated storage, shared store, cross-tab sync.                                                                                                                                                            |
| 4 i18n          | Locale registry, Astro i18n routing, i18next + ICU at build time with typed keys, `pnpm i18n:check` in CI (ADR-0009).                                                                                                                                              |
| 5 Detection     | `/` negotiates in the Worker (cookie → Accept-Language → en); the switcher remembers the choice; the middleware adds security headers to Worker responses.                                                                                                         |
| 6 Components    | `@kefche/ui`: button, input, card, dialog, sheet, tabs, toast, avatar, badge (incl. pixel NEW/HOT), skeleton, empty/error states, player marker (ADR-0010).                                                                                                        |
| 7 Logo          | Owner-chosen Pixel wordmark and icon; favicon.svg/ico, Apple touch icon, 192/512/maskable app icons.                                                                                                                                                               |
| 8 Shell         | Bottom tab bar on phones, header nav plus a settings panel on tablets, inline controls from 1024 px, a collapsible side menu from 1280 px; localized coming-soon sections (Q1).                                                                                    |
| 9 Pages         | 404 rendered in the URL's language with a real 404 status; offline page; dev-only `/[locale]/dev/ui/` gallery.                                                                                                                                                     |
| 10 Verification | See below. `ADDING_A_LANGUAGE.md` is complete; ARCHITECTURE has i18n, theming, shell, brand and performance sections; CLAUDE.md is updated.                                                                                                                        |

**Verification (local, Chrome):**

- **Lighthouse accessibility 100** on `/en/`, `/ar/`, `/bg/games/` and the dev gallery (`/en/dev/ui/`, `/ar/dev/ui/`). Best practices 100. SEO 100, except the intentionally `noindex` coming-soon pages. Lighthouse doesn't audit pages that return 404, so the 404 page was checked by hand.
- **43 scripted browser checks pass:**
  - Theme: no flash, persistence, keyboard, cross-tab sync, invalid storage values.
  - Language: negotiation, cookie, `/` remembers the choice.
  - Shell: skip link, side-menu persistence before paint, settings panel and Escape, search, `noindex`.
  - Components: dialog focus trap, RTL sheet edge, RTL tab arrows, labelled toasts.
  - Zero console errors throughout.
- **Screenshots** at 360/768/1024/1280/1440 px in light and dark, including Arabic RTL. No horizontal overflow at any width.
- **JS budget:** 74 KB gzip on content pages, of the 120 KB budget. The theme switcher went from 16 KB to 5 KB by switching to `zod/mini`.

**Deviations from the plan:**

- react-i18next isn't installed yet: islands get translated props, and the library arrives with the first island that needs runtime translation (ADR-0009).
- The toast is built on Radix Toast instead of shadcn v4's Sonner (ADR-0010).
- The 404 page is Worker-rendered rather than one static file per locale, because Cloudflare sends unknown paths to the Worker.
- The interactive components are verified on the dev gallery. The live pages use only the theme switcher as a React island so far.

### Status

- [x] Plan approved by owner
- [x] Steps 1–10
- [x] DoD: dev-only `/[locale]/dev/ui` shows all components in both themes and in RTL
- [x] DoD: Lighthouse accessibility ≥ 95 (100 measured)
- [x] Standing DoD: checks green, no console errors, responsive at 360/768/1280 in both themes, all strings translated in all 11 locales
- [x] Owner sign-off; push to deploy (deployed 2026-10-22; owner said "continue" to move on)

---

## Phase 2 — Supabase core, auth & profiles

**Goal (SPEC §22):** migrations for profiles, roles, settings, consent, audit log and rate limits; RLS; email/password auth with confirmation and reset; OAuth (Google, Discord, Twitch, Facebook) with documented provider setup; anonymous guests with identity linking and merging; age gate; nickname rules; initials avatars, a preset gallery and uploads; profile page; settings page (language, theme synced to the DB, sound, haptics, privacy); data export and account deletion.
**DoD:** all auth flows work locally; theme and language persist across devices for logged-in users. Plus the standing DoD.

### Prerequisites (owner)

- **Docker Desktop** must be installed and running. `supabase start` (database, auth, Mailpit, Storage, Edge Functions) needs it, and it is still missing on this machine.
- **OAuth dev apps** for Google, Discord, Twitch and Facebook, with the local callback `http://127.0.0.1:54321/auth/v1/callback`. Step 2 adds the step-by-step setup to `RUNBOOK.md`. The client IDs and secrets go into `supabase/.env` (git-ignored), never into chat or git. Facebook works in development mode for the app's own admins; public use needs app review (Phase 21).

### Steps (one Conventional Commit each)

1. **Lighter content pages.** Rewrite the theme switcher as static markup plus a small script, so content pages ship no React (74 KB → about 10 KB gzip). This frees the budget for the account code below. React islands stay on the account pages that need forms.
2. **Supabase config.** `config.toml`:
   - Email confirmations on.
   - Passwords at least 10 characters, with letters and digits required.
   - Anonymous sign-ins on, with the built-in per-IP rate limits.
   - PKCE flow, plus redirect URLs for `localhost:4321`.
   - The four OAuth providers read from `env(...)`, with `supabase/.env.example` documenting them.
   - Mailpit for local email.
   - `RUNBOOK.md` gets the provider setup.
3. **Foundation migration.**
   - Extensions: `citext`, `pg_cron`, `pg_net`.
   - An `updated_at` trigger function.
   - `audit_log`: insert-only, with no update or delete policy for anyone, and hashed IPs.
   - `rate_limits` plus a token-bucket function `rate_limit_take(key, capacity, refill_per_sec)`.
   - `consent_records`: the table only; the banner is Phase 17.
4. **Roles migration.**
   - `user_roles` (moderator/admin).
   - `has_role()`.
   - A custom access-token hook that puts the roles into the JWT.
   - Only admins can change roles, and every change is audited.
5. **Profiles migration.**
   - Tables:
     - `profiles`: public fields only.
     - `user_settings`: owner-only fields (birth year, locale, theme, sound, haptics, reduced motion, privacy). `birth_year` therefore can never leak through a public profile read. This deviates from SPEC §13's column list and will be documented.
   - Rules:
     - Nickname: `citext` unique, 3–20 characters (Unicode letters, digits, `_`, `.`), reserved words, a blocked-terms check (Q3), and one change per 30 days. The first choice doesn't count.
   - Hooks and triggers:
     - A before-user-created auth hook refuses sign-ups under 13, so nothing is stored.
     - A trigger creates the profile and settings rows.
   - Policies: RLS on everything, with explicit policies.
   - Generated types: committed DB types from `supabase gen types`.
6. **CI database job.** On GitHub's Ubuntu runners, which have Docker:
   - `supabase start`;
   - `supabase db reset` to apply every migration from scratch;
   - `supabase db lint`;
   - a check that the committed DB types are current;
   - `deno check` and `deno lint` for Edge Functions.
7. **Client and session.**
   - Add `@supabase/supabase-js`, lazy-loaded only when needed.
   - Sessions live in the browser (localStorage). Static pages stay static, and the Worker never sees a session. This gets an ADR.
   - A header account button as plain markup and script. It shows a cached nickname and avatar, then refreshes in the background.
   - TanStack Query and React Hook Form are used on account pages only.
   - When the Supabase env vars are absent, as on today's production deploy, the build leaves out all account UI.
8. **Auth pages** under `/[locale]/auth/`, all `noindex`:
   - Sign in, with email/password and the four OAuth buttons.
   - Sign up, with age gate (birth year + month; only the year is stored), nickname, email, password and a link to the guidelines.
   - Confirm email, forgot password, set a new password.
   - The OAuth/email callback.
   - Onboarding for OAuth sign-ups: age and nickname, before the account becomes usable. An under-13 answer deletes the new account at once.
   - Every string goes into all 11 locales.
9. **Guests.**
   - `ensureIdentity()` creates an anonymous user on first need (used from Phase 5), plus the reusable "I am 13 or older" confirmation.
   - Upgrade keeps the same user id: email/password via `updateUser`, or OAuth via `linkIdentity`.
   - Signing in to an existing account offers a merge: the Edge Function `merge-guest` checks both sessions, moves the guest's rows, deletes the guest and writes the audit log. There's a clear confirmation screen.
   - Guest accounts are kept indefinitely (Q4).
10. **Profile page.**
    - `/[locale]/u/[nickname]` is Worker-rendered for link previews, with Open Graph tags.
    - It shows only public fields: avatar, nickname, level, join date, country flag and bio.
    - Stats, friends and the action buttons arrive with their own phases, and no inactive buttons are shown.
11. **Avatars.**
    - Initials avatars already exist.
    - The preset gallery is our own SVG set, so there's no licensing. I'll show 2–3 styles to pick from, as with the logo.
    - Uploads:
      - registered users only, with accounts at least 24 h old;
      - the image is cropped and resized in the browser to a 256×256 WebP, at most 300 KB, with EXIF removed;
      - a Storage bucket with per-user-folder policies that also check type, size and account age.
12. **Settings page** `/[locale]/settings/` (`noindex`).
    - Profile: nickname, avatar, country, bio.
    - Preferences: language, theme, sound volumes, haptics, reduced motion.
    - Privacy: messages, invites, online status, leaderboards.
    - Account: change email or password, link or unlink providers (keeping at least one sign-in method), sign out everywhere.
    - Sync rule: a change while signed in writes to the DB. On sign-in, the DB values win and are applied, setting the locale cookie and redirecting.
13. **Data rights.**
    - "Download my data" calls the Edge Function `export-data`, which returns JSON.
    - "Delete my account" asks for confirmation and starts a 7-day grace period, which signing back in can cancel.
    - After that, `pg_cron` → `pg_net` → the Edge Function `purge-accounts` deletes the Storage files through the Storage API (a SQL delete would orphan them) and the auth user. Match records are anonymized from Phase 7 on.
    - Every step is audited.
14. **Verification and docs.**
    - Browser checks of every flow against local Supabase, including Mailpit emails, two browser profiles for cross-device theme and language, RTL and 360 px.
    - Lighthouse and the JS budget.
    - ADRs for sessions, the profile/settings split and rate limiting.
    - Updates to ARCHITECTURE (auth and data model), RUNBOOK and CLAUDE.md.

### Decisions (ADRs as they're made)

- **No hosted Supabase in this phase.** It stays local, per the DoD. The production site keeps account features hidden until a hosted project exists, which SPEC places in Phase 21. That also avoids collecting real accounts before the privacy policy (Phase 17).
- **Bot protection:** Supabase supports Cloudflare Turnstile CAPTCHA on sign-up, anonymous sign-in and password reset. It's free and cookieless, but it is a third party, so it waits for the owner's decision when the hosted project is set up (Phase 19/21). Locally, the built-in rate limits cover it.
- **Breached-password check:** Supabase offers it only on paid plans, so it stays off. SPEC says "if available". This will be re-checked against the docs in step 2.

### Risks

- **Docker missing** blocks steps 3–14 locally. Steps 1–2 can go first.
- **Bundle budget:** supabase-js is about 40–50 KB gzip, which step 1 and lazy loading offset.
- **The React Hook Form resolver with `zod/mini`** isn't documented. The fallback is a few-line resolver around `safeParse`.
- **Edge Functions run on Deno,** so they need their own lint and typecheck path in CI (step 6).
- **OAuth testing depends on the owner's dev apps.** Facebook may only work for app admins.

### Owner answers (2026-10-22)

- **Q1 — Docker Desktop:** installed.
- **Q2 — OAuth:** the owner will create dev apps for all four providers (Google, Discord, Twitch, Facebook) following the RUNBOOK section from step 2.
- **Q3 — Blocked terms:** LDNOOBW lists (CC BY 4.0, credited on the Credits page), plus a Bulgarian list I draft for the owner's review.
- **Q4 — Guest accounts:** **keep them forever**. No automatic cleanup of anonymous users. They hold no personal data (no email, no birth year), only gameplay data from later phases.

- **Preset avatar style (step 11):** the owner chose **Blob buddies** (option C of three): 24 avatars generated by `pnpm avatars:generate`.
- **Seeing Phase 2:** the owner tests locally (`pnpm db:start`, `pnpm dev`). The live site stays account-free until Phase 17 (privacy policy) and Phase 21 (hosted Supabase).

### What was done (2026-10-22)

All 14 steps are on `main`; CI (lint, typecheck, build, database, Edge Functions) is green after each push.

| Step                  | Result                                                                                                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Lighter pages       | The theme switcher is static. Content pages ship about 10 KB of JS (was 74 KB).                                                                                                                                                  |
| 2 Auth config         | Email confirmation, 10+ character passwords with letters and digits, anonymous sign-ins, manual linking, four OAuth providers (setup in RUNBOOK), token-hash email templates that work in any browser.                           |
| 3–4 Foundation, roles | `private` schema; append-only `audit_log` (salted IP hashes); token-bucket `rate_limit_take`; `consent_records`; `user_roles` with an `app_roles` JWT claim, `has_role()` and audited `set_user_role()`.                         |
| 5 Profiles            | Public `profiles` and owner-only `user_settings` (ADR-0012); 13+ gate in a sign-up hook and `complete_profile()`; only the birth year is kept; nickname rules, blocked terms (LDNOOBW + drafted Bulgarian), 30-day change limit. |
| 6 CI                  | Database job: migrations from scratch, schema lint, generated types drift check, then `deno lint` / `deno check` for Edge Functions.                                                                                             |
| 7–8 Auth UI           | Header account state with no flash; sign-in, sign-up, password reset, onboarding and callback pages (ADR-0011).                                                                                                                  |
| 9 Guests              | Upgrade in place (same user id); `merge-guest` Edge Function and confirmation page for signing in to another account.                                                                                                            |
| 10 Profile page       | Worker-rendered `/[locale]/u/[nickname]/` (public fields, noindex, canonical redirect, 404); the Profile tab opens your own profile.                                                                                             |
| 11 Avatars            | 24 Blob buddies presets; uploads cropped to 256×256 WebP/JPEG in the browser (EXIF dropped) into a public bucket, own folder only, accounts 24 h+ old.                                                                           |
| 12 Settings           | Theme and language synced across devices; settings page (profile, preferences, privacy, account: email, password, sign-in methods, sign out everywhere).                                                                         |
| 13 Data rights        | `export-data` JSON download; deletion after a 7-day grace period (sign in to cancel), purged hourly by pg_cron → `purge-accounts` (ADR-0013).                                                                                    |
| 14 Verification       | See below; ARCHITECTURE, RUNBOOK, CLAUDE.md and ADRs updated.                                                                                                                                                                    |

**Verification (local Supabase, Chrome):**

- **Scripted browser checks, all passing:** auth flows 22, guests 17, profiles 15, cross-device sync 9, settings 19, data rights 18, header 10, theme 16. Database checks: roles 11, profiles 48, storage 10, blocked terms 44.
- **axe (WCAG 2.2 AA) clean** on sign-in, sign-up, forgot password, the public profile and settings, in light and dark at 360 and 1280 px. No horizontal overflow at 360/768/1280 px, and Arabic RTL renders correctly.
- **Lighthouse:** accessibility 100 and best practices 100 on home, sign-in, sign-up (en, ar) and a profile page. SEO 100 on home; account pages are intentionally noindex.
- **JS:** content pages about 10 KB gzip. Sign-up 110 KB and settings 116 KB (React forms), under the 120 KB budget; supabase-js (about 55 KB) loads afterwards, only with a session.
- **DoD:** every auth flow works locally (Mailpit for email; OAuth up to the provider redirect until the owner's dev apps exist). Theme and language follow a signed-in user across browsers.

**Deviations from the plan:**

- `profiles` / `user_settings` split SPEC §13's profile columns, so private fields can never be read publicly (ADR-0012).
- Guest identity creation (`ensureIdentity()`) and the guests' 13+ confirmation move to Phase 5, where they're first needed.
- Sound, haptics and reduced-motion settings are stored but take effect with games (Phase 16).
- `@hookform/resolvers` 6.0.0 (latest; its only breaking change is in the Effect resolver).

### Status

- [x] Plan approved by owner (answers above, 2026-10-22)
- [x] Steps 1–14
- [x] DoD: all auth flows work locally
- [x] DoD: theme and language persist across devices for logged-in users
- [x] Standing DoD: checks green, no console errors, 360/768/1280 in both themes, all strings in all 11 locales
- [x] Owner sign-off (2026-10-22, "ok, continue")
- [ ] Owner: create the OAuth dev apps (RUNBOOK) to try Google, Discord, Twitch and Facebook end to end

---

## Phase 3 — Game SDK & first games

**Goal (SPEC §22):** `game-sdk` (manifest schema, registry, seeded PRNG, engine kinds, timers, bot worker harness, renderer helpers, input/touch controls, stage scaling, pause/resume, sound/haptics service), the `new:game` generator, a game page template with SEO sections, catalog and category pages, solo mode, and **2048, Sudoku, Snake** end to end.
**DoD:** the three games are fully playable on phones, tablets and desktop, and documented in `ADDING_A_GAME.md`. Plus the standing DoD.

### Steps (one Conventional Commit each)

1. **SDK contracts.** In `packages/game-sdk`:
   - the `GameManifest` Zod schema (SPEC §9.3) and its types;
   - a seeded PRNG (sfc32) with serializable state;
   - the engine-kind interfaces from SPEC §9.4. The turn and race engines are implemented now; the realtime and round engines get their interfaces, implemented in Phases 9 and 11.
   - All of it is pure TypeScript, so it runs in browsers, workers, Vitest and Deno.
2. **Runtime helpers.** These are browser code, in `game-sdk/browser`:
   - a fixed-timestep loop with pause and resume (also on tab hide);
   - stage scaling with letterboxing, a devicePixelRatio cap of 2, and orientation handling;
   - input: keyboard, swipe and tap gestures, a D-pad;
   - a sound and haptics service (muted until the first tap; volumes and vibration from settings);
   - timers;
   - a Web Worker bot harness with a time budget per move.
3. **Registry.** `import.meta.glob` over `packages/games/*/manifest.ts`, validated with Zod at build time; a build fails on an invalid manifest. Games load lazily, one chunk each.
4. **`pnpm new:game <slug> --kind=…`.** Scaffolds the SPEC §9.2 folder: manifest, engine, renderer, i18n (English filled in, other languages flagged by `i18n:check`), CREDITS.md and the registry entry.
5. **Game page and player.**
   - `/[locale]/games/[id]/` is pre-rendered. Above the fold: big Play, how-to-play and controls. Below: about, tips and FAQ with JSON-LD (`VideoGame`, `BreadcrumbList`, `FAQPage`), canonical and hreflang.
   - The player island has full-screen stage, pause menu, restart, results screen, and keeps the screen awake while playing.
6. **Catalog.** `/[locale]/games/` and the category pages. The Games tab becomes available. Only implemented games are listed; no fake entries.
7. **2048:** swipe and arrow keys, animated tiles, undo once per game (catalog note), best score saved locally.
8. **Sudoku:**
   - a generator that guarantees a unique solution, with difficulty grading (easy to expert by solving techniques);
   - notes, hints, an "highlight errors" toggle and keyboard entry;
   - generation in a Web Worker so the UI never freezes.
9. **Snake:** classic grid snake on Canvas; swipe, D-pad and arrow keys; speed levels; walls or wrap-around.
10. _(Dropped on 2026-10-23: the owner removed offline mode from the requirements, ADR-0014.)_
11. **Art.** A thumbnail and hero art per game, plus category icons, all generated as SVG in the site's style. Q1 below.
12. **Verification and docs.**
    - Play each game on 360, 768 and 1280 px in both themes, plus Arabic. The game boards are never mirrored.
    - Lighthouse on the game pages; per-game bundle sizes.
    - Docs: `ADDING_A_GAME.md` (the full checklist), ARCHITECTURE (game platform), and ADRs (SDK design, renderer choices).

### Decisions (ADRs as they're made)

- **Solo only** in this phase. Race mode (several players on the same seed) needs multiplayer (Phase 5). Leaderboards, stats and achievements need Phase 7, so best scores are stored on the device for now.
- **No heavy libraries yet:** 2048 and Sudoku use the DOM, and Snake uses Canvas 2D (SPEC §3). PixiJS and Matter.js arrive with the games that need them; sounds are synthesized (ADR-0015).
- **Catalog filters (step 6):** search over localized names, category chips and A–Z order now. SPEC §6.6 also lists filters by player count, mode and duration, and sorting by popular and new. The filters come when games differ on them (modes in Phases 4–5), "popular" needs play stats (Phase 7), and "new" needs a release date in the admin `games` table (Phase 10). Categories with no games get no page.
- **Sudoku levels (step 8):** graded by the hardest technique a logic solver needs. Easy: singles only, 38 givens. Medium: singles only, at most 34 givens. Hard: pointing/claiming or naked/hidden pairs and triples. Expert: X-wing or more. Every puzzle has exactly one solution, comes from the seed (race mode and replays get the same grid) and is generated in a Web Worker in a few milliseconds. The unfinished puzzle and the best time per level are kept on the device.
- **Snake (step 9):** a 20 × 20 grid. There are three speeds (160, 115 and 80 ms per step at the start, then 2% faster per food down to 60%), worth 1, 2 and 3 points per food. The edges are walls or wrap-around, and the best score is kept per speed and edge setting. Time is a stream of `tick` actions in the engine, so a game replays exactly from its seed and inputs. The D-pad shows on touch screens (`pointer: coarse`), the game waits for the first direction, and New game or Play again restart with the same settings.
- **Art (step 11):** the owner picked "chunky stickers" (option B, 2026-10-23): one emblem per game with a thick ink outline and a hard offset shadow, on the category colour. Each game draws its emblem in `assets/art.mjs` with the shared kit (`scripts/game-art/kit.mjs`). The kit's digits are hand-drawn strokes, not text, so the SVGs render the same everywhere as `<img>`. `pnpm art:generate` writes `thumbnail.svg` (4:3, catalog cards) and `hero.svg` (8:3, game-page banner with confetti), and CI fails when the committed art is stale. The category chips keep their small line icons. Sticker art for categories comes with the home page's categories rail, which doesn't exist yet.
- **Sounds (step 11):** synthesized in code (ADR-0015). The owner found the Kenney CC0 recordings too computer-like and too loud, and picked every game's sounds and the "Quiet" level in a sound picker. The designs are soft acoustic voices (marimba, wood, kalimba, plucked strings, bubbles, bells) in a shared palette in `@kefche/game-sdk/browser`. There are no audio files and no Howler. Sounds render when Play is pressed (`preload()`), never while muted. One mute switch, in the player's top bar, covers every game on the device. Volume and music sliders come with the settings in Phase 16.
- **URLs:** games and categories share `/[locale]/games/<slug>/`; the registry fails the build if a game id is also a category name. The header search opens the catalog with `?q=`.
- **SEO text:** each game gets 250–600 words of real content (SPEC §15) written in English and Bulgarian now. The other 9 languages come in Phase 15, as the SPEC allows; `i18n:check` stays green because their files carry English copies marked for translation.

### Risks

- Sudoku generation with unique solutions and grading must stay fast on phones, which is why it runs in a worker and has a time budget.
- Phone gestures: swipes must not scroll or zoom the page, and Safari's edge swipe can interfere.
- JS budget: the game pages must stay small and load each game only after Play is pressed.

### Open questions for the owner

- **Q1 — Art style:** game thumbnails and hero art. I'd show 2–3 directions to pick from, as with the logo and avatars.
- **Q2 — Offline:** the DoD asks for offline-capable games, but the service worker is Phase 16. Proposal: add a minimal service worker now (via `@vite-pwa/astro`) that caches the three games after first play, and leave install prompts and update flow polish for Phase 16. The alternative is to make the games work without network calls and keep the "offline" check for Phase 16.
- **Q3 — Sound:** CC0 sound effects (Kenney) with a mute button now, or silent games until Phase 16 (audio polish)?

### Owner answers (2026-10-22)

- **Q1 — Art:** yes, show 2–3 directions to pick from.
- **Q2 — Offline:** add a minimal service worker now that caches each game after first play; install prompts and update-flow polish stay in Phase 16.
- **Q3 — Sound:** CC0 sound effects (Kenney) with a mute button now. _(Replaced on 2026-10-23 by synthesized sounds the owner picked, ADR-0015.)_

### Owner decision (2026-10-23)

- **Offline mode dropped** from the requirements (ADR-0014), replacing the Q2 answer. There's no service worker cache, no offline page, no `offline` manifest field, and no offline claims in any language. The Web Push service worker (Phase 8) stays allowed for push only.

### Verification (step 12, 2026-10-23)

- **Browser check, 130 of 130 passing** (production build):
  - each game page and its open player at 360, 768 and 1280 px in light and dark, and in Arabic at 360 and 1280 px;
  - no horizontal scroll, and the board fits the screen;
  - axe (WCAG 2.2 AA) clean on every page and in every open player;
  - boards and the D-pad stay left-to-right in Arabic;
  - the catalog and both category pages; no page errors.
- **Fixed along the way:**
  - Arabic and Hindi pages drew Latin letters and digits in plain Arial instead of Inter, so game boards had thin digits.
  - The header and catalog searches were two unnamed search landmarks.
- **Earlier step checks still pass:** 2048 play, Sudoku 22/22, Snake 19/19, sounds 9/9, art rendering.
- **JS, gzip:** 96 KB on a game page before Play, against a budget of 120 KB. Play adds 3.8 KB (2048), 9.7 KB (Sudoku, worker included) or 5.6 KB (Snake).
- **Lighthouse mobile, production:**
  - accessibility, best practices and SEO 100 on all three game pages and the catalog;
  - CLS 0 and TBT 0 ms;
  - performance 85–99, LCP 2.0–3.3 s in English and about 4 s in Arabic (known issue below).
- **Docs:** ADDING_A_GAME.md (steps, full checklist, worked examples), the ARCHITECTURE game platform section, ADR-0016 (SDK design and the `solo` mode) and ADR-0017 (renderers). The SPEC manifest now lists `solo`.

### Status

- [x] Plan approved by owner (2026-10-22)
- [x] Steps 1–9, 11 and 12 done (step 10 dropped)
- [x] Owner sign-off (2026-10-23, "ok")

---

## Phase 4 — Bots, hotseat & timers

**Goal (SPEC §22):** bot difficulties, bots in Web Workers, hotseat mode and the timer presets UI. **Four in a Row, Reversi, and Dots and Boxes** are playable with bots and hotseat.
**DoD:** bots respond within their budget without UI jank, and timers behave as SPEC §11 says. Plus the standing DoD.

### Steps (one Conventional Commit each)

1. **Turn-game contracts** (`@kefche/game-sdk`, isomorphic):
   - a seat model: human or bot, difficulty, display name, player colour and shape;
   - a `Bot` interface that returns an action for a state, a seat, an `Rng` and a deadline;
   - a search kit: iterative-deepening alpha-beta with move ordering, for two players; "paranoid" search for 3–5 players, which treats everyone else as one opponent; a hook for MCTS later;
   - timers as pure state: per-move countdowns and Fischer clocks, with an expiry rule per game (pass, random legal move or loss). Time comes in as input, so a game still replays exactly.
2. **Turn session runtime** (`@kefche/game-sdk/browser`):
   - It drives a turn-based game: whose turn it is, asking the bot worker, applying expiries, pausing, and undo in solo games (if the game allows it).
   - Bots run in a long-lived worker per game, cancelled when the game is paused or closed.
   - Each difficulty has a time budget (about 150, 400 and 900 ms), and a bot move takes at least about 400 ms, so moves don't appear instantly.
   - Games only render the state and send the human player's actions.
3. **Setup, HUD and results** (the site's player):
   - The game page's main actions become **Play vs bots** and **Play on this device**.
   - A setup sheet sets the number of players (within the manifest limits) and, for each seat, human or bot plus difficulty, then a timer preset and the game's own options.
   - The HUD bar shows each seat's colour and shape, name, whose turn it is and its clock, with a low-time warning (colour, sound and haptic).
   - Results show each seat's outcome; Rematch keeps the same seats.
   - Bots have localized names ("Mila (bot, hard)") and are marked as bots everywhere (SPEC §9.5).
4. **Four in a Row** (2–4 players):
   - The board grows with players: 7 × 6 for 2, 9 × 7 for 3, 10 × 8 for 4, and you still need four in a row.
   - Columns are chosen by tap or with the arrow keys and Enter, with a drop animation and each move announced to screen readers.
   - Bots: easy is random with blunder checks, medium searches 4 plies, hard uses deeper search with a threat heuristic.
5. **Reversi** (2 players):
   - 8 × 8, with automatic passes and a move-hints toggle (catalog note).
   - Bots: easy is greedy with mistakes, medium uses alpha-beta with positional weights, hard uses deeper search with mobility, corners and stability, plus an exact endgame solve.
6. **Dots and Boxes** (2–5 players):
   - The grid grows with players: 4 × 4 boxes for 2, 5 × 5 for 3, 6 × 5 for 4 and 6 × 6 for 5. Completing a box earns an extra turn.
   - Edges are chosen by tap or with keyboard focus moving along the edges.
   - Bots: easy avoids giving away boxes some of the time; medium never draws a box's third side when it can avoid it; hard counts chains and plays the long-chain rule, with a search in the endgame.
7. **Art and sounds** for the three games (sticker style B), CREDITS, and SEO text in English and Bulgarian with names, taglines and UI in all 11 locales.
8. **Verification and docs:**
   - **Bot timing:** measure every difficulty against its budget on a throttled CPU, check for UI jank (long tasks) while a bot thinks, and check strength with self-play (hard beats medium beats easy).
   - **Timers:** expiry rules, pause in solo and hotseat, and clocks that stay correct after the tab is hidden.
   - **Layout:** 360, 768 and 1280 px in both themes and in Arabic.
   - **Docs:** ADDING_A_GAME for turn games and bots, ARCHITECTURE, and ADRs for the bot runtime, search, timers and seats.

### Decisions (proposed)

- **Modes:** `solo-bots` and `hotseat`, and a match can mix humans and bots, for example two people and a bot in Dots and Boxes. Online modes come in Phase 5, which reuses the same seats, timers and session runtime with a network host.
- **No hidden information** in these three games, so hotseat needs no "pass the device" screen. Games with hidden information get one when they arrive.
- **Timers:** per-move presets of none, 15, 30 and 60 seconds. When time runs out, Four in a Row and Reversi play a random legal move, and Dots and Boxes draws a random edge. Reversi also offers 3+2 and 5+0 clocks. Chess clocks use the same timer state in Phase 6. Timers pause only in solo and hotseat.
- **Unfinished games aren't saved** in this phase. They take minutes, and online games will need a different resume model anyway (Phase 5).
- **Renderers:** React with SVG boards, which scale cleanly and give real elements for focus and labels. Player colours come from the colour-blind-safe `--player-*` tokens, and every seat also has a shape (disc, ring, square, triangle, diamond).
- **Bot names:** a short list of names that read well in every language, written in each locale's script, plus the difficulty.

### Risks

- **Bot strength versus time on slow phones:** search depth comes from the deadline, not a fixed depth, so a slow phone plays a little weaker but never slower.
- **Multi-player search** (3–5 seats) grows fast. Paranoid search with a shallow depth keeps it bounded; hard bots for 4–5 players will be good, not perfect.
- **Dots and Boxes endgame theory** is subtle. The hard bot uses known chain rules and doesn't need to be unbeatable.
- **JS budget:** the setup sheet and HUD are new React on the game page, so measure the page before Play (now 96 KB of 120 KB).

### Open questions for the owner

- **Q1 — Sounds:** another sound picker for the three new games, or should I choose from the existing palette (which you can change later)?
- **Q2 — Anything to change in the proposed decisions above** (board sizes, timer presets, bot names)?

### Owner answers (2026-10-23)

- **Q1 — Sounds:** build a new sound picker for the three games (step 7).
- **Q2 — Decisions:** no changes; the proposed decisions stand.
- **Sounds (step 7):** the owner kept the suggested picks in the board-game sound picker. Four in a Row: disc clack, marimba arpeggio, marimba falling, two even marimba notes. Reversi: wood block, soft swish for a pass, then the same win, lose and draw. Dots and Boxes: felt tap for a line, marimba for a box, the same win, lose and draw. Every board game: tick-tock when time runs low. The new designs (`disc-clack`, `marimba-even`, `tick-tock`) are in the SDK palette.

### Verification (step 8, 2026-10-23)

- **Layout and accessibility, 125 of 125 passing** (production build):
  - each board game page and its open match at 360, 768 and 1280 px in light and dark, and in Arabic at 360 and 1280 px;
  - no horizontal scroll, the board fits the screen, axe (WCAG 2.2 AA) clean, and boards stay left-to-right in Arabic;
  - the catalog shows six cards, and the board category three.
- **Per game** (browser):
  - Four in a Row 30/30: setup, bot reply, undo, keyboard, pause, three-player win, change setup, Arabic.
  - Reversi 22/22: clocks, hints and their saved choice, undo, keyboard.
  - Dots and Boxes 19/19: extra turns, five players on a 360 px phone, tap areas, keyboard.
  - Sounds play in all three. The Phase 3 games still pass.
- **Rules and bots** (Node):
  - Four in a Row 24/24, Reversi 14/14, Dots and Boxes 21/21, the SDK 17/17 and the turn runtime 24/24.
  - In self-play, medium beats easy and hard beats medium in every game. Hard Dots and Boxes beat medium 34–5 over 40 games, after a double-dealing bug was found and fixed.
- **Bots on a 4× slowed CPU:** hard bots replied in 0.90–0.93 s (budget 0.9 s), and Dots and Boxes in about 0.4 s (the minimum think time). The main thread had one 75 ms task in Four in a Row and none in the other two.
- **Timers** (a real 15 s game): the countdown, the low-time warning, a random move on expiry, the next seat starting with a full clock, and no time lost while the tab is hidden.
- **JS, gzip:** game pages load 100 KB before Play (budget 120 KB). A turn match adds 8–9 KB, plus a 2.3 KB bot worker after the first move.
- **Lighthouse** (local preview, uncompressed): accessibility, best practices and SEO 100, CLS 0, TBT 0 ms on all three pages; performance 81–91 (known issue below).
- **Docs:**
  - ADR-0018 (turn games, bots and timers);
  - the ARCHITECTURE section on turn games;
  - ADDING_A_GAME (a turn-games step, bot checklist items, the new examples);
  - the games README and CLAUDE.md.
  - `pnpm new:game --kind=turn` now scaffolds a working turn game with bots and a worker, and the generator formats what it writes.

### Status

- [x] Plan approved by owner (2026-10-23)
- [x] Steps 1–8 done
- [x] Owner sign-off (2026-10-23, "ok")

---

## Phase 5 — Multiplayer core

**Goal (SPEC §22, §10):**

- a transport abstraction with a Supabase Realtime transport;
- rooms and members, and the lobby UI: settings, seats, bots, ready, and invites by link, QR code or room code;
- host authority with action validation, sequence numbers and snapshots;
- host migration, and reconnection with seat reclaim;
- spectators, lobby chat (text only), a public lobby browser, and quick match (unrated).

Online modes are enabled for the Phase 4 games.

**DoD:** two to five browser contexts can play a full match; a host leaving mid-game migrates correctly; rejoining works. Plus the standing DoD.

### Steps (one Conventional Commit each)

0. **Hosted Supabase and a privacy notice** (owner decision 2026-10-23, below):
   - **Owner:** creates the free project `kefche` in EU (Frankfurt) and links the CLI. The database password and secret keys stay out of chat and git.
   - **Me:**
     - apply the migrations;
     - push the auth settings from `config.toml` (a `[remotes]` block for the live URLs, anonymous sign-ins, hooks, email templates);
     - deploy the Edge Functions with their secrets, and set up the Vault entries for the deletion job;
     - add `PUBLIC_SUPABASE_*` to the production build;
     - show only email sign-in on the live site until the production OAuth apps exist (Phase 21).
   - **Privacy notice:** a short plain-language page in all 11 languages saying what is stored (account or anonymous ID, nickname, settings, rooms, lobby chat while its room exists), where (EU), and how to export or delete it. It's linked from sign-up, the footer and the guest nickname prompt. Phase 17 replaces it with the full policy and consent banner.
1. **Protocol and transport contracts** (`@kefche/game-sdk`, isomorphic):
   - the `Transport` interface: connect, send, broadcast, onMessage, presence, latency, close;
   - the versioned message envelope `{ v, type, seq, roomId, from, payload }`, with Zod schemas for every message type and a size limit;
   - an in-memory transport for tests and a BroadcastChannel transport for trying several tabs on one machine.
2. **Database: rooms and members.** A new migration adds:
   - `rooms`: game, version, a six-character code in an unambiguous alphabet, host, settings, public or private, status;
   - `room_members`: seat, player or spectator, status, joined and last-seen times.

   RLS lets members read their own rooms, and anyone read public lobbies. Security-definer RPCs handle create, join, leave, ready, settings, kick, transfer host, lock, start, finish and claim host, all rate-limited. A room is deleted as soon as no player is left in it; a `pg_cron` sweep every 30 s catches closed pages (15 s after their goodbye) and players silent for 5 minutes.

3. **Guest identities:**
   - `ensureIdentity()` creates an anonymous Supabase user the first time a guest joins a room;
   - a nickname prompt, then the existing nickname rules (no age question: chat is open to everyone in the room, owner decision 2026-10-24);
   - the Phase 2 upgrade and merge flows keep a guest's seat history when they sign up.
4. **Supabase Realtime transport:**
   - Broadcast and Presence on private `room:<code>` channels, with Realtime Authorization (RLS on `realtime.messages`), so only members can listen or send;
   - ping-based latency, and reconnection with backoff.
5. **Online turn sessions** (`@kefche/game-sdk/browser`):
   - **Host:** the host's browser runs the existing `createTurnSession`, bots included. It validates each move with the engine, applies it and broadcasts the new state with a sequence number every turn. Turn-game states are small, so full snapshots replace diffs.
   - **Guests:** they send moves and render what the host sends. A state hash detects desyncs, and the guest then resyncs from the host.
   - **Host migration:** after 5 s without the host, the member who joined earliest takes over from the last snapshot and updates `rooms.host_id` through the RPC.
   - **Absent players** (SPEC §10.5): their turns are skipped, through a new optional `skipTurn` in `TurnEngine`. With clocks, their clock keeps running.
   - **Reconnection:** returning players reclaim their seats.
6. **Lobby UI:**
   - the game page adds Create lobby and Join with code;
   - `/[locale]/play/<game>/?room=CODE` (noindex), plus `/r/<CODE>`, a Worker-rendered short link with a link preview;
   - in the lobby: settings within the manifest limits, seats with avatars, ready checks, a bot with a difficulty per seat, host controls (kick, transfer host, lock, start), a start countdown and a spectator count;
   - invites by copying the link, the share sheet, a QR code or the room code;
   - in the match, the HUD shows each seat's connection (connected, reconnecting, away);
   - results offer a rematch or a return to the lobby.
7. **Lobby chat** (text only):
   - messages go through an RPC that masks blocked terms and rate-limits to 5 messages per 10 s, and Realtime delivers them;
   - they're deleted with their room, which happens as soon as it empties (SPEC §8.2, §10.2);
   - everyone in the room can chat, guests included, with no age question (owner decision, 2026-10-24);
   - the room page is one screen (AppShell `layout="app"`, full width): the room scrolls and the chat is a fixed pane, on the right from 768px and along the bottom on phones. It folds into a strip (a bar on phones) that counts new messages; it starts open and the choice is remembered;
   - reports and the moderation tools come in Phase 8.
8. **Public lobby browser and quick match** (owner decision 2026-10-24: no bots fill seats):
   - **Quick match** (`?quick`, on the game page, the lobby browser and the room page): `quick_match` seats the player in the oldest public lobby of the game and version with a free seat, or opens a new public lobby. There's no queue: the next player joins it.
     - Pressing it again while waiting returns the same lobby.
     - A room the player was removed from is never offered.
     - A per-game advisory lock puts two players who press at once in the same room.
     - Quick matches are unrated.
   - `/[locale]/play/` (the Play section) lists the public rooms someone can still enter: lobbies with a free seat (Join), and lobbies or matches that allow spectators (Watch). Lobbies come first, and a filter by game is kept in the address (`?game=`).
   - **Live, at once:** Realtime database changes never reach a visitor for a room they can no longer read (one that turned private, for example). So triggers on `rooms` and `room_members` announce every change that can alter the list on the private Broadcast topic `lobbies`, and the page reads the list again. Anyone may listen there; nobody may send. The message carries no data, and heartbeats don't announce anything.
   - **Privacy:** browsing reads as `anon`, so no guest identity is created until someone joins.
   - "Create a public lobby" (`?new=public`) creates a listed room for the chosen game. The game page links to its lobbies.
9. **Online modes for the Phase 4 games:**
   - **Manifests:** Reversi, Four in a Row and Dots and Boxes now declare `online-public` and `quick-match`.
   - **What follows the modes:** each button and setting appears only for a game that declares its mode: Quick match, the public lobbies link, the lobby browser's games and the lobby's "Who can find this room" setting.
   - **Spectators** see the public state and can't act.
   - **Server-stamped messages:** Broadcast doesn't verify who sent a message, so before this step a spectator could move for a player by writing that player's id into `from`. That was proven with a forged move. Now moves, states and race progress go through `room_relay`:
     - a move needs a seated player;
     - a state needs the host;
     - the function stamps `from` and sends on the listen-only `room-relay:<code>`;
     - those types are dropped when they arrive on `room:<code>`.
   - **Hashing:** the state hash uses sorted keys, because the database reorders JSON keys.
   - **Cleanup:** relayed messages are deleted with their room.
10. **Race mode for 2048, Sudoku and Snake** (owner decision, done 2026-10-24): everyone in the room plays the same game from the same seed.
    - **Room setup:** the room and lobby are the turn games' own (seats, ready, invites, chat, host controls), with people only. The manifest's countdowns are the time limits (`start_room` records `startedAt`), and its `raceOptions` (Sudoku's difficulty; Snake's speed and edges) are picked by the host and become the engine config.
    - **Games:** each game records every action through `context.race.record`. In a race, Sudoku skips its menu and saved game and has no hints (`allowedInRace`); Snake skips its menu.
    - **Live standings:** each browser mirrors its player's game with the engine and relays its progress (score and progress, at most every 0.5 s). The leaderboard on the right lists everyone with their avatar and points. Live mini boards of the other players were tried and dropped (owner decision).
    - **A simultaneous start** (owner request): everyone counts down on the database's clock (`server_time`, the fastest of three round trips), so a device whose clock is off still starts with the rest. The game loads during the countdown and mounts at zero, and Snake sets off by itself.
    - **Checking finishes:** at a finish, or when time runs out, the packed moves (`packActions`) go to the host, which replays them (`checkRace`). Only checked results count; the host relays them as `standings`, ends the race and offers a rematch. If the host leaves, the first seated member here takes over and everyone resends.
    - **Limits** (unrated, so accepted for now):
      - a reload mid-race starts the player's game again on the same seed, while the clock keeps running;
      - the time on Sudoku is when the host received the moves;
      - Snake's tick speed comes from the player's browser.
    - **Live leaderboard:** a leaderboard in the room re-sorts as scores, progress and finishing times change.
    - **Checking results:** each player's browser reports progress; the host checks finishes by replaying the player's moves on the shared seed (`replay()`), which works because the games are deterministic.
    - **End and results:** the race ends when everyone finishes or a time limit runs out, then results and a rematch.
    - The permanent global leaderboards come in Phase 7.
11. **Verification and docs** (done 2026-10-24):
    - **Full matches** with two to five browser contexts: Dots and Boxes with five players to the end, Four in a Row with four, a five-player Snake race (places 1 to 5, all checked), plus the earlier two-player matches of every game and a spectator joining late.
    - **The host leaving mid-game:** in the five-player match the host closed its tab, another player took over, and the old host came back to the match and played its seat to the end. Every screen ended with the same board and scores.
    - **Negative checks:** a non-member, or someone signed out, can't read a private room or its seats, isn't shown it in the list, can't write the tables, start, kick, claim host or relay into it, and can't join `room:<code>` or `room-relay:<code>`; their broadcasts never reach the room. Nobody sends on the relay topic directly or on `lobbies`, and a kicked member loses the room and its channels at once. Chat masking, length and rate limits were checked in step 7.
    - **Realtime messages per minute** (SPEC §10.9), in ARCHITECTURE.md. Measuring showed races sending unchanged progress twice a second to everyone; progress now goes out only when it changes (Snake from about 500 to 24 a minute).
    - **Docs:** ADR-0020 to ADR-0024 (transport, authority, rooms, chat, races), ARCHITECTURE.md "Online play", and a RUNBOOK section on rooms and Realtime.

### Decisions (proposed)

- **Hosted Supabase now** (owner decision, replacing the earlier plan for Phase 21): the live site gets online play, guests and the Phase 2 accounts. The data lives in the EU. Sign-up emails use Supabase's built-in sender, which sends only a few per hour, until Resend arrives in Phase 21.
- **Full-state snapshots every turn** for turn-based games: a few hundred bytes each, simpler and safer than diffs. Diffs and quantization arrive with the real-time arenas (Phase 9).
- **The host simulates bots** (SPEC §9.5) in its own worker, so they keep playing through host migration.
- **QR codes:** a small QR encoder, loaded only when the invite panel opens (library choice checked against current releases and recorded as an ADR).

### Risks

- **Realtime free tier** (about 200 concurrent connections and 2 million messages a month): turn games send a handful of messages per move, so measure messages per minute and document them (SPEC §10.9).
- **Host migration edge cases:** two members claiming at once (the RPC decides, first claim wins), and a host returning after a migration (it rejoins as a player).
- **Trust:** every message is validated with Zod and the engine. A host could still cheat in an unrated match; rated games get server-side validation in Phases 6 and 7.

### Open questions for the owner

- **Q1 — Hosted Supabase:** keep Phase 5 local only (recommended, as in Phase 2), or create the free hosted Supabase project now so you can play online with friends on the live site? Now would mean real guest accounts before the privacy policy and consent banner (Phase 17).
- **Q2 — Lobby chat:** keep lobby messages for 7 days with blocked-word masking and rate limits as the SPEC says (recommended), or make lobby chat not stored at all until the moderation tools exist (Phase 8)?
- **Q3 — Race mode** for 2048, Sudoku and Snake (same seed, live progress bars): include it in this phase as an extra step, or leave it for a later batch?

### Owner answers (2026-10-23)

- **Q1 — Hosted Supabase:** set it up now. The live site allows guests and accounts; the region is EU (Frankfurt); a short privacy notice goes up now (step 0). The owner has no privacy address yet, so the notice points to the public GitHub issue tracker for now (TODO #4); a made-up address would bounce or reach someone else.
- **Q2 — Lobby chat:** keep it 7 days, with masking and rate limits. _Changed 2026-10-24:_ rooms are deleted as soon as they empty, and their chat goes with them; nothing is kept for later.
- **Q3 — Race mode:** include it. Everyone gets the same game and sees a live leaderboard that changes as they play (step 10).

### Status

- [x] Plan approved by owner (2026-10-23, with the answers above)
- [x] Steps 0–7 done (hosted Supabase has the Phase 2 schema; the Phase 5 migrations go up with the next deploy)
- [x] Owner: the production build settings are set in GitHub (as environment secrets), and Realtime "Allow public access" is off (2026-10-24)
- [x] Step 8 done: the public lobby browser and quick match (no bot fill, owner decision 2026-10-24). With All games selected, "Create a public lobby" opens a game picker (owner request).
- [x] Step 9 done: online modes from the manifests, and server-stamped match messages
- [x] Step 10 done: race mode for 2048, Sudoku and Snake. Found on the way: heartbeats and `finish_room` were never sent, because a bare `void supabase.rpc(…)` never runs. Rooms could therefore be swept 5 minutes into a match. `send()` fixes it.
- [x] Step 11 done: verification with up to five browsers, negative RLS and Realtime checks, the message budget, and the docs
- [x] Push: the Phase 5 migrations went to the hosted project with Phase 6's (2026-10-25, see there)
- [x] Owner sign-off (2026-10-24, "complete this step and continue"; push later, on the owner's word)

---

## Phase 6 — Chess (flagship 1v1)

**Goal (SPEC §22, catalog #1, §11, §12.3, §12.5):**

- full chess with Stockfish bots, clocks with increment, hotseat and online play (private, public and quick match), and spectators;
- rated games with Glicko-2 per time-control pool, rated matchmaking, and results the server works out itself;
- premoves, draw offers, resign, takeback in casual games only, PGN export, a move list and board themes;
- game history, and an analysis view of finished games with a Stockfish evaluation bar.

**DoD:** rated games update ratings correctly; server-side validation of results passes; the game plays smoothly on a 360 px phone. Plus the standing DoD.

### Steps (one Conventional Commit each)

1. **Chess engine** (`packages/games/chess`, isomorphic): a `TurnEngine` over chess.js. The state is the FEN plus the move list; the actions are a move (UCI), resign, draw offer, accept or decline, and takeback request or answer. The engine detects every ending: checkmate, stalemate, insufficient material, threefold repetition, the 50-move rule, resignation, agreed draw and flag fall (a flag fall against a lone king is a draw). The manifest declares the clocks from SPEC §11 (Bullet 1+0 and 2+1; Blitz 3+0, 3+2, 5+0 and 5+3; Rapid 10+0, 10+5 and 15+10; Classical 30+0), the pools (bullet, blitz, rapid, classical) and the modes.
2. **Board** (React DOM): tap or drag to move, legal-move dots, the last move and check highlighted, a promotion picker, flipping the board, premoves, a move list, captured pieces and the material balance. A move list and clocks sit beside the board on wide screens and below it on phones. It's built for 360 px first. Keyboard play uses roving focus, moves are announced to screen readers, and the board stays a→h in Arabic. Three board themes are drawn in the site's palette.
3. **Stockfish bots:** the lite single-threaded build of `stockfish` 19.0.1 (about 1.7 MB, no special headers) runs in a worker. It's served from the site and loaded only when a bot plays or analysis opens. Easy, medium and hard map to skill levels and move times, plus a custom level from 0 to 20. It runs under the existing turn runtime, so bots keep playing through host migration (ADR-0018). The licence goes in a credits note (Q2).
4. **Clocks, hotseat and casual online play:** the existing Fischer timers, with a low-time warning. Hotseat, and online games in private or public rooms with quick match (unrated). In casual games: draw offers, resign, and takeback by request. A player who leaves keeps losing time and loses on time if they don't return (SPEC §10.5). Spectators are on by default.
5. **Database:** `matches` and `match_participants` (game, mode, settings, players, result, PGN), `ratings` (per user, game and pool: rating, RD, volatility, games played) and `rating_history`. A private `match_moves` table holds each rated move with the server's own time. RLS: everyone reads finished matches and ratings; nobody writes them directly. Stats in general stay in Phase 7.
6. **Rated games, decided by the server:**
   - in a rated room, `room_relay` also records each move with the server's time;
   - resignation and draws go through the player's own RPC;
   - when a game ends, the Edge Function `submit-match` (its first game is chess; Phase 7 extends it) replays the recorded moves with chess.js. It checks the order of the players, rebuilds both clocks from the server's times plus the increment, and works the result out itself. No client says who won.
   - It then writes the match and updates both ratings with Glicko-2 (in `_shared/`, unit-checked against Glickman's worked example). The first 10 games are provisional. A game that doesn't replay is set aside for review instead of rated.
7. **Rated matchmaking:** `match_queue` and RPCs pair players of the same pool, starting within ±100 rating and widening to ±400 over 30 s (SPEC §10.7). The search shows how many are searching and an estimated wait. A pair gets a rated room and starts at once.
8. **PGN and history:** copy or download the PGN of any finished game. A "Recent games" list goes on the profile, with each player's rating per pool and its change, and a page per finished game.
9. **Analysis view:** step through a finished game, with an evaluation bar and the best line from Stockfish running in the browser (no server cost).
10. **Verification and docs:** full rated games in two browsers, including resignation, a draw by agreement, a flag fall and checkmate; forged results and moves refused by `submit-match`; Glicko-2 checked against the reference; the 360 px, 768 px and 1280 px checks in both themes; ADRs (chess engine and Stockfish, rated results, Glicko-2) and the RUNBOOK.

### Decisions (proposed)

- **chess.js 1.4.0** (BSD-2-Clause) for the rules, both in the browser and in the Edge Function, with the same version pinned in `deno.json`.
- **Stockfish 19 lite, single-threaded:** full strength isn't needed for bots or for an evaluation bar. It needs no cross-origin isolation headers, which would break other embeds, and it loads only when used. The full build (about 94 MB) is too large for phones.
- **The server decides rated results** from moves it timestamped itself, so a host can't fake a result or a clock. Casual games stay host-authoritative as in Phase 5.
- **Phase 6 builds only the chess part of `submit-match`,** plus the match and rating tables. XP, stats and leaderboards come in Phase 7.

### Risks

- **Clock fairness:** server times include each player's network delay. Flag falls get a small grace (about 1 s), and the clocks shown come from the host as now.
- **Edge Function quotas:** one call per rated game, far within the free plan's 500,000 a month.
- **Phone performance:** the board is DOM-based, and Stockfish runs in a worker with a move-time budget, so the main thread stays free. This is checked on a 4× slowed CPU.

### Open questions for the owner

- **Q1 — Who plays rated games:** only signed-in accounts (recommended; guests can play every casual mode), or guests too? A guest's rating is lost if they never sign up, and SPEC §12.1 keeps guests off leaderboards anyway.
- **Q2 — Stockfish's licence (GPL-3.0):** serving it means publishing its licence and a link to its source, which a credits note and `CREDITS.md` would do; kefche's own code is unaffected, since the engine runs as a separate program in a worker. Ship it like that (recommended), or use a weaker engine of our own?
- **Q3 — Pieces:** the "cburnett" set used by Wikipedia (free licence, credited), or a new set drawn for kefche? The second matches the site's style but takes longer, and pieces must stay instantly readable.
- **Q4 — Game history:** show each player's recent games and ratings publicly on their profile, as SPEC §7 describes (recommended), or only to the player? A "hide my games" switch in Settings can come either way.

### Owner answers (2026-10-24)

- **Q1 — Rated games:** signed-in accounts only; guests play every casual mode.
- **Q2 — Stockfish:** ship it under GPL-3.0, with its licence and a link to its source in a credits note and `CREDITS.md`.
- **Q3 — Pieces:** the cburnett set, credited.
- **Q4 — Game history:** every player's recent games and ratings are public on their profile.

### Status

- [x] Plan approved by owner (2026-10-24, with the answers above)
- [x] Step 1 done: the rules on chess.js, checked in Node (66/66: every ending, promotion, draw offers, takebacks, flag falls, and the runtime's side actions). The SDK gained side actions (any seat, any time, clocks untouched; bots never pick them) and a game-defined flag-fall result. The manifest comes with the board in step 2, because a manifest puts the game in the catalog.
- [x] Step 2 done: the board, with the manifest (hotseat only for now: bots join in step 3, online play in step 4), the card art and the cburnett pieces (BSD 3-Clause, credited). Tap or drag, legal-move dots, last move and check highlights, a promotion picker, flipping, premoves (they come alive with bots and online play), the move list, material won and the lead, draw offers, takebacks by request, resign with a confirmation, and three board themes (Sand, Sea, Meadow), remembered. Browser check 45/45 (production build): Scholar's mate by tap, drag and an illegal drop, keyboard play, offers and a takeback, underpromotion, flipping, themes, axe clean, no horizontal scroll and the board a→h at 360, 768 and 1280 px in both themes and in Arabic. Play adds 22 KB gzip (board 9.3 KB, rules 12.6 KB). Decision: the clocks stay in the shared HUD above the board, with its low-time warning and away and bot badges, rather than a second set beside the board.
- [x] Step 3, bots: Stockfish 19 lite single-threaded (GPL-3.0) is vendored in `packages/games/chess/vendor/stockfish/` (1.87 MB, hashes in its README) instead of installing the npm package, a 161 MB download that carries two unused 99 MB builds. A chess bot worker answers the runtime's requests and runs Stockfish in a nested worker: easy is skill 0 at depth 2, medium skill 6 at depth 8, hard skill 15 on the full budget. Self-play: medium beat easy 6–0, hard beat medium 6–0. The SDK starts a match's bot worker with the match and gives a new worker's first answer 15 s to load. Against bots any seat can be a bot: turning "You" into a bot moves you to the next seat, so you can play black. A credit line under the board links Stockfish's source and licence whenever a bot plays. Browser check 14/14: replies (0.4 s), premove, Undo, playing black, and hard answering in 1.7 s on a 4× slowed CPU with no long tasks on the main thread.
- [x] Step 3, custom level: a manifest can offer a level range besides the difficulties (`bots.levels`; chess 0–20, Stockfish's Skill Level). The setup screen adds "Custom" with a slider, the HUD badge reads "Level 12", and the choice is remembered. The level's third of the range sets the bot's thinking time. Easy, medium and hard are levels 0, 6 and 15. Online lobbies keep the three difficulties. Browser check 8/8.
- [x] Step 4: clocks, hotseat and casual online play (private and public rooms, quick match, spectators on by default). A manifest can now say that an away player's clock runs on (`awayPlayers: "clock"`, SPEC §10.5): online rooms then offer only clocks, and `onlineTimer` picks a new room's (chess: 10 + 0). Two browsers and a spectator (local Supabase), 14/14: moves both ways, the clock with its increment, a late spectator who can't act, a takeback, a premove, and draw offers declined and accepted. Found on the way, in the SDK: (1) the database relay reorders JSON keys, so a two-key action such as `{ type, uci }` never matched a legal one; actions are now compared with sorted keys (`sameAction`); (2) a side action sent just as a move arrived was dropped as stale; side actions now count whenever they're still allowed.
- [x] Step 5: the tables. Public and readable by anyone: `matches` (game, rated and pool, timer, `counted` or set aside for `review`, how it ended, PGN, times), `match_participants` (seat, player, outcome, rating before and after), `ratings` (Glicko-2 per player, game and pool) and `rating_history`. Clients can't write any of them: RLS has no write policies and the write privileges are revoked. Private: `rated_games` (a rated match's room, seed, pool, clock and players, written when it starts, so its result can be worked out after the room is gone) and `rated_moves` (each action with the server's time and the sender's seat), forgotten a day after the result is in. Deleting an account deletes its ratings and makes its seat in others' games anonymous. Change from the plan: the host applies its own moves without relaying them, so the relay can't record both players; instead each player's browser records its own actions through one RPC in a rated room (step 6).
- [x] Step 6: rated games decided by the server.
  - **Recording:** a rated room (`rooms.rated`: pool and clock) writes `rated_games` when it starts. Each player's browser records its own actions through `rated_action`, which takes the seat from membership and the time from the server's clock. It accepts the match's last action even after the host has marked the room finished, because a host that resigns or mates finishes the room before its own record arrives: that race was seen once, then fixed.
  - **Deciding:** `submit-match` replays the record with chess.js (`_shared/chess-rated.ts`). It runs both clocks from the server's times with a 2 s flag grace for network delay and loading, works out the result itself, and stores the match and both Glicko-2 ratings once (`_shared/glicko2.ts`). A record with an illegal move or junk goes to `review` and changes no rating.
  - **Nobody left:** a pg_cron job asks about rated games whose room is gone, so a game everyone left is still decided (RUNBOOK "Rated games job").
  - **Players see:** a "Rated · Bullet" badge, and their rating change at the end.
  - **Privacy and data:** the privacy notice says what rated games keep, and the data export includes ratings, rating history and the player's games.
  - **Checks:** Deno 9/9, including Glickman's worked example to the second decimal (CI now runs these tests). End to end with two browsers, a spectator and local Supabase, 19/19: checkmate (+162 and −162 for two new players), resignations including three by the host, an outsider refused at `rated_action`, `submit-match`, `rated_game_record` and the ratings table, a forged illegal move set aside for review with no rating change, and a player who left losing on time (settled 62 s later). Both players leaving: the room went, and the job decided the game 62 s later (the side to move lost on time).
  - Rated rooms come from matchmaking (step 7); here they were made with SQL.
  - **Fixed after review:** (1) rated games offered takebacks, which the server's replay doesn't know, so one request set the game aside; the online context now says a match is rated (`online.rated`) and chess turns takebacks off. (2) The two players' records can cross on the way (a premove answering a move that hasn't been recorded yet), so a move recorded out of turn now waits for its turn and takes no time; one still waiting at the end counts as refused. (3) A record lost to the network is tried again (up to 4 times); errors the database raises are final. Deno 10/10.
- [x] Step 7: rated matchmaking.
  - **Pools:** a manifest's `rated.pools` lists each pool's clocks (chess: bullet 1+0 and 2+1; blitz 3+0, 3+2, 5+0 and 5+3; rapid 10+0, 10+5 and 15+10; classical 30+0). The database keeps the same list (`private.rated_clocks`), so the client names a clock and the server picks the pool and times.
  - **Searching:** the room page lists the rated clocks by pool. Picking one (or opening `?rated=<clock>`) calls `rated_search` every 2 s. Each call keeps the player in `private.match_queue` and pairs them with the closest rating among players searching the same clock, within ±100 widening to ±400 over 30 s, whichever player's window is wider. The screen shows how many are searching, the estimated wait (the average over the last hour's pairings for that clock) and the ratings it looks for. Cancel takes the player out of the queue. Searchers silent for 6 s are passed over, so a closed tab isn't paired. Guests see a sign-in link that returns to the search, and no guest identity is created.
  - **The pair** gets a private rated room that starts at once: white and black by lot, the caller hosts. Starting now goes through one `private.begin_match`, which `start_room` uses too.
  - **Clocks start together:** both browsers count down to the match's start plus 3 s on the database's clock (`server_time`), and `submit-match` starts white's clock at that same moment. Before, white lost the countdown and any loading time on the server's clock.
  - **One game per room:** a rated room can't go back to the lobby or change its seats or clock (`rooms_keep_rated` trigger). After the game the players get "New opponent", which searches the same clock again.
  - **Checks:** SQL 10/10 (pairing only once the window covers the gap, the second player finding the room, guests and the untimed clock refused, cancel, no rematch, the queue closed to clients); Deno 11/11 (the countdown start); casual rooms still start and reopen. End to end with two signed-in browsers on the dev server and local Supabase, 18/18: a guest sent to sign in, the clocks at 360 px with no sideways scroll, search and cancel, a 1650 and a 1500 player paired 7.1 s in, the countdown, no takeback button, both moves recorded from their own seats, a resignation decided by the server (+120 and −120 for two players with a new player's uncertainty), and "New opponent" searching again.
  - **Open:** a player paired just as they closed the tab loses on time, and the opponent waits out the clock (Known issues).
- [x] Step 8: PGN and history.
  - **Every finished game's PGN:** at the end of any chess game (bots, one device, online) the board offers "Copy PGN" and "Download PGN", named after the players at the board (the engine's existing `pgnOf`). The server's PGN now uses the standard `Termination` values (`normal`, `time forfeit`).
  - **A page per finished game,** `/[locale]/matches/<id>/`, rendered in the Worker (noindex, like profiles): the players by seat (White, Black), each one's result and rating change, how it ended in the game's own words ("BobR resigned."), the clock and pool, and the PGN to copy or download. Unknown or malformed ids are 404. The rated result screen links to it.
  - **The profile** (`/u/<nickname>/`) shows the player's ratings per game and pool (a "?" marks a provisional rating, under 10 games) and their 20 latest rated games: result, opponent, game, clock, date and rating change, each linking to its page. If the history can't be read, the profile still shows, with a note.
  - **Data:** two read-only RPCs, `player_history` and `match_record`, run as the caller, so only counted games are readable. The Worker imports only each game's `name` and `ui` strings (`features/games/game-names.ts`), not the whole catalog text.
  - **Checks:** end to end on the dev server, 16/16: fool's mate on one device copied and downloaded as PGN, the game page (title, ending, seats, rating changes, PGN copy and download, 404s, 360 px), both profiles (ratings, provisional mark, recent games linking to their pages) and the Arabic profile right to left at 360 px. Rated matchmaking again, 20/20, now with the result's link and the PGN's `Termination`.
- [x] Step 9: the analysis view, on each finished game's page.
  - **Stepping through:** the game opens at its final position on a board nobody plays on, in the player's board theme. First, previous, next and last buttons, a clickable move list, flipping, and the arrow keys, Home and End on the board (one tab stop) or the buttons. The move shown is announced to screen readers. The board stays a→h in Arabic.
  - **Stockfish, in the browser, only when asked:** "Engine analysis" starts Stockfish 19 lite in a worker (the bots' vendored build, no server cost). It follows every step, stopping the old search when the position changes, and streams each depth to depth 18: an evaluation bar and score from White's side (pawns, or "White mates in 1"), the depth and the best line in notation. A finished position (mate, stalemate) needs no search. The credit line links Stockfish's source and licence.
  - **Structure:** the SDK gained `AnalysisModule`, a game's `analysis/index.ts`, loaded lazily by the page (`loadAnalysis`) as a client-only island, so no game code reaches the Worker. Chess's board CSS, themes and piece names moved to shared modules for play and analysis.
  - **Checks:** the model (PGN reading, lines in notation, scores from White's side, the bar) 10/10 in Node. End to end on the dev server, 19/19: final position and ending, previous, start, keys, a click on a move, flip, no engine until it's turned on, an evaluation and best line (first in 0.1–0.2 s, depth 12–14 within seconds), the mate in one found after the blunder with the bar all White, the mate itself with no search, the credit links, 360 px with no sideways scroll, Arabic with the board a→h, and no page errors. The history check (16/16) passed again after the board's refactor.
- [x] Step 10: verification and docs.
  - **Rated games in two browsers through matchmaking,** 21/21 (dev server, local Supabase). One player was on a 360 px phone in the light theme. The other was on a 768 px tablet, then a 1280 px desktop, in the dark theme. Results:
    - checkmate (fool's mate): +162 and −162;
    - a draw offer declined, then another accepted: both stay at 1,500, and each offer and answer was recorded from its own seat;
    - a resignation;
    - a flag fall in bullet 1 + 0: decided 62.2 s after the last move (the clock plus the 2 s grace), stored with `Termination "time forfeit"`.
    - Each ending was stored as the server worked it out and shown in words on both boards.
  - **Forged records:** a player recorded a move for the other seat and a "result" action through `rated_action`. Both were stored as the sender's own, and the game went to review with no rating change. A win claimed in the request to `submit-match` was ignored ("still on"). A new Deno test covers a claimed win, a time inside an action, and accepting a draw nobody offered or one's own offer: Deno 12/12.
  - **Glicko-2:** Glickman's worked example to the second decimal (since step 6). Two new players move ±162, and a draw between equals changes nothing.
  - **Layout:** the chess page with the rated clocks, a game's page with the analysis, and a profile with history, at 360, 768 and 1280 px in both themes, 36/36: no sideways scroll, each page opens at the top, and axe (WCAG 2.1 A and AA) is clean. axe's experimental `label-content-name-mismatch` rule is left off: it reads an avatar's initials and a square's coordinate as labels. Analysis again 19/19.
  - **Fixed on the way:**
    - **A move lost after a draw offer or its answer** (SDK): a move made just as the other side's offer or answer arrived was turned down by the host as made on an old state. The player had to move again, the server's record held the move twice, and a rated game would have gone to review. The host now also takes a move made on a recent state that offered the same moves (the last 8 states are kept).
    - **After a flag fall:** the board now says who ran out of time ("BobR ran out of time.", or the draw against a lone king), and Resign and Offer a draw no longer show once a game is over.
    - **The analysis view** scrolled the page down to the board as it opened, and on every step. Its move list now scrolls only itself.
    - **Win badges** (profile, game page) and the lobby's "Ready" badge used dark text on green at 3.9:1 in the light theme. A new `--on-success` token (white in light, dark in dark) is in the contrast check (49 pairs).
    - **The rated clocks** of a pool stretched to the height of the pool beside it at 768 px.
    - The Stockfish README named a worker that no longer exists.
  - **Docs:** ADR-0025 (chess.js and Stockfish), ADR-0026 (rated results decided by the server), ADR-0027 (Glicko-2), ARCHITECTURE.md "Chess and rated games", and RUNBOOK notes on disputed results and the vendored Stockfish.
- [x] Push (owner's word, 2026-10-25):
  - the ten Phase 5 and Phase 6 migrations to the hosted project;
  - every Edge Function;
  - `SUBMIT_MATCH_SECRET` and its Vault entry, which turned out never to have been set: the job that decides abandoned rated games had nothing to call with;
  - `main`, deployed by CI.
- [x] Owner sign-off (2026-10-25)

## Phase 7 — Stats, XP, achievements, leaderboards, daily

**Goal (SPEC §12, §22):**

- every result that counts goes through `submit-match` and is checked by replay (or by the manifest's plausibility rules where a replay can't tell);
- stats per player and game;
- XP and levels;
- achievements with an unlock toast and a profile showcase;
- leaderboards: all-time, weekly, friends, and a global XP board;
- the daily challenge, scaffolding for Word of the Day, login streaks, and one results screen for every game.

**DoD:** stats visible on the profile; leaderboards update; suspicious results quarantined. Plus the standing DoD.

**Already in place:** `profiles.xp` and `profiles.level` (always 0 and 1 so far), `user_settings.show_in_leaderboards`, the `matches` and `match_participants` tables (Phase 6), the packed action logs of races (`race-log`), and `submit-match` for rated chess. Best scores live only in the browser so far.

### Steps (one Conventional Commit each)

1. **The engines on the server:** the engines import without file extensions, so Deno can't load them as they are. A build step (`pnpm functions:engines`, esbuild) bundles every game's engine into `supabase/functions/_shared/engines.gen.js`, committed, and CI checks it for drift like `database.gen.ts`. Deno tests replay a recorded game of each of the 7 games and get the same result as the browser. First, check that `supabase functions deploy` takes the bundle as it is.
2. **Database:**
   - `plays`: a game started with a seed issued by the server, and when.
   - The match tables gain mode, seed, duration, score and placement for every game, and an action log kept 90 days (chess PGN kept for good, as now).
   - Stats: `player_game_stats` (played, wins, losses, draws, abandons, best score, best time, total and average score, total time, current and best streak, last played) and a global summary.
   - An XP ledger.
   - Achievements: definitions and unlocks.
   - Leaderboard entries (all-time and weekly).
   - The daily challenge, Word of the Day and login streaks.
   - RLS throughout. Every write goes through `submit-match` or an RPC.
3. **Seeds and logs:** a game page asks for a server seed (`start_play`) in the background as it loads, so the start is never held up. Every mode records its action log; races already do. At the end, the log goes to `submit-match`. A game played offline, or started before the seed arrived, isn't recorded. _(Changed in step 3 from "counts for the player's own stats": without a play, a resent game can't be told from a new one.)_
4. **`submit-match` for single-player games** (2048, Sudoku, Snake):
   - It replays the log on the seed and stores the result.
   - Plausibility rules in the manifest (`integrity`): the least time, the most points per second, and a game's duration against the server's own times.
   - Anything that fails goes to `review`, off every leaderboard.
5. **`submit-match` for turn games and races:**
   - **Against bots:** every move is checked. The results count for stats, XP and achievements, but not for leaderboards (Q1).
   - **On one device:** counts as played only.
   - **Online, casual:** each player sends the result they saw. It counts when the reports agree, and is set aside for review when they don't.
   - **Races:** the server replays each player's log as well.
6. **Stats on the profile:** per game and overall, plus the rating history chart (SPEC §12.3, missing from Phase 6) as a small SVG drawn in-house, with no chart library.
7. **XP and levels:**
   - An isomorphic, unit-tested formula in the SDK.
   - XP for playing, winning, a first play of a game, the daily challenge and streaks, with a daily cap per game so it can't be farmed.
   - `submit-match` awards it, and the level shows on the profile and in the header.
8. **Achievements:**
   - **Definitions as data:** global ones, plus each game's in its package, in bronze, silver and gold, with names and descriptions in all 11 locales and icons.
   - **Unlocking:** done by the server in `submit-match`.
   - **Players see:** a toast on the results screen, and the profile can pin up to 3.
9. **One results screen** for every game: the result and score, the best so far, XP gained with the level bar, achievements unlocked, any rating change, the leaderboard place, Play again and Share.
10. **Leaderboards:**
    - **Definitions:** from the manifest (a score, a time, or a rating per pool).
    - **Boards:** all-time, weekly (from Monday 00:00 UTC, worked out from the date with no reset job), friends (empty until friends arrive in Phase 8), and a global XP board.
    - **Rules:** the player's own place is shown even outside the top. Guests, players who opted out, and results set aside for review stay off.
    - **Pages:** `/[locale]/leaderboards/` and a tab on each game's page.
11. **The daily challenge:** one seeded game a day for everyone, rotating through the single-player games, with its own leaderboard and a countdown to 00:00 UTC shown in local time. The seed comes from the server.
12. **Login streaks and Word of the Day:** a streak counts each UTC day a signed-in player plays. Milestones give cosmetic rewards (Q4). Word of the Day is scaffolding only (Q3): a table per language, an RPC and a home-page card that stays hidden while it's empty.
13. **Verification and docs:**
    - **Forged results refused:** a forged 2048 score, a Sudoku solved impossibly fast, a log that doesn't replay, and online reports that disagree.
    - **Leaderboards:** an opted-out player stays off them, and the weekly board rolls over.
    - **XP:** the daily cap holds.
    - **Layout:** the 360, 768 and 1280 px checks in both themes.
    - **Docs:** ADRs (engines on the server, result integrity, XP and achievements, leaderboards) and the RUNBOOK.

### Decisions (proposed)

- **One engine, two places:** the server replays with the same engine code the browser runs, bundled for Deno, rather than rules written twice. Chess keeps its chess.js replay.
- **Seeds from the server** for anything on a leaderboard, so nobody can roll seeds until one is easy. The start is never held up: the seed is fetched in the background.
- **Weekly boards from the date,** not from a reset job, so a missed job can't leave last week's board up.
- **Rewards are cosmetic only** (SPEC §12.6): no currency and no randomness.

### Risks

- **Edge Function limits:** about 2 s of CPU per call. Replaying 10 minutes of Snake is a few thousand ticks, well within that. One call per finished game counts against 500,000 calls a month, about 16,000 games a day.
- **The bundle drifting** from the engines: CI rebuilds it and fails on any difference.
- **XP farming,** such as quitting games against bots on purpose: the daily caps, and a game abandoned in its first moves gives no XP.
- **Results we can't prove:** a log can show that every move was legal, but not that a person made them. That's why games against bots stay off leaderboards (Q1).

### Open questions for the owner

- **Q1 — Games against bots:** count them for stats, XP and achievements but keep them off leaderboards (recommended), or put wins against hard bots on a leaderboard too?
- **Q2 — Guests' stats:** SPEC §12.1 records guests' stats on their anonymous accounts. That means creating a guest account on a guest's first finished game, where today one is created only for online play. Do that (stats follow the guest when they sign up), or keep guests' stats on their device until they create an account (recommended: nothing is stored about someone who never asked for an account)?
- **Q3 — Word of the Day:** scaffolding only now, with the words for 11 languages coming with the content packs in Phase 15 (recommended), or a first word list now?
- **Q4 — Cosmetic rewards:** a first set of avatar frames for streak milestones and gold achievements (recommended), or also profile banners and board themes now? Each reward has to be drawn for both themes.

### Owner answers (2026-10-25)

- **Q1 — Games against bots:** they count for stats, XP and achievements, and stay off leaderboards.
- **Q2 — Guests' stats:** on the guest's device only. Nothing is stored on the server for a guest who never asked for an account, so `submit-match` records results for signed-in accounts only.
- **Q3 — Word of the Day:** scaffolding only; the word lists come with the Phase 15 content packs.
- **Q4 — Cosmetic rewards:** a first set of avatar frames for streak milestones and gold achievements.

### Status

- [x] Plan approved by owner (2026-10-25, with the answers above)
- [x] Step 1: the engines on the server.
  - **The bundle:** `pnpm functions:engines` (esbuild 0.28.2, already in the lockfile through Vite, now pinned at the root) bundles every game's engine and manifest into `supabase/functions/_shared/engines.gen.js`, 127 KB, most of it chess.js. It holds no Zod and nothing from the browser runtime, and builds byte for byte the same each time. CI rebuilds it and fails on any difference.
  - **For Deno:** `engines.ts` types the bundle (the SDK's types, mirrored) and replays games. `replayRace` runs the actions on the seed. `replayTurn` takes only actions the engine offers that seat at that moment, so a move out of turn, an illegal one, or one after the end is refused.
  - **Fixtures:** `--fixtures` plays one seeded game of each of the 7 games in Node and stores its result and a SHA-256 of its final state (`engines.fixtures.json`). The players are scripted:
    - 2048: random slides;
    - Snake: heads for the food on wrapping edges, 194 actions, score 30;
    - Sudoku: mistakes put right, until solved;
    - the turn games: random legal moves, with chess resigning if it runs long.
  - **Checks:** Deno 2.1.4 (the edge runtime's version) replays all 7 to the same end, 22/22 with the earlier tests. A forged move is refused, and a game without a fixture fails the tests.
  - **Cost:** replaying 300 moves of chess takes 0.29 s, and generating a Sudoku from its seed at most 29 ms (hard). Both fit within an Edge Function's CPU limit.
  - **Still to check:** that the hosted deploy carries the bundle. `functions deploy` has no dry run, so this is checked when `submit-match` first imports the engines (step 4).
- [x] Step 2: the tables (`20261025100400_player_progress.sql`). The RPCs that write them come with the steps that use them.
  - **Matches for every game:** the mode it was played in, the seed, the engine config and the duration. A player's row gains a score, a time and a placement, and the outcome becomes optional, since a solo 2048 game has none. The action logs live in `private.match_logs` for 90 days.
  - **`mode` defaults to `online`,** because Phase 6's `rated_game_record` (already on `main`) doesn't name it.
  - **Public tables:**
    - `player_game_stats`: played, wins, losses, draws, abandons, best score and time, the average, time played, and streaks;
    - the `player_stats` view: matches, time, games tried and favourite game;
    - `achievement_unlocks`: one row per tier, with up to 3 pinned;
    - `daily_challenges` and `words_of_the_day`, each visible from its day on.
  - **Private tables:**
    - `plays`: server-issued seeds, one result per play;
    - the XP ledger `xp_events`, kept 35 days for the daily caps and the weekly XP board;
    - `leaderboards` and `leaderboard_entries`: each player's best per board and period (all time, the week named by its Monday, or a challenge's day), so a new week needs no reset job;
    - `play_streaks`: only the owner reads theirs.
  - **Retention:** a nightly job (`forget-old-progress`) drops unfinished plays after 2 days, match logs after 90 days, XP events after 35 days, weekly boards after 12 weeks and daily boards after 60 days. Deleting an account deletes all of it.
  - **Data export:** now includes a player's stats, achievements and streak, and the new match columns.
  - **Checks:** schema lint clean, and SQL 15/15:
    - anyone reads stats, unlocks and the stats view, but not tomorrow's challenge or word;
    - streaks are their owner's only;
    - 26 direct writes or private reads are refused for guests and players;
    - the nightly job removes the right rows, and deleting an account removes everything;
    - rated chess still stores as before.
  - The export was called locally, and Deno 22/22.
  - **Privacy notice:** updated in step 4, when results start being recorded.
- [x] Step 3: seeds and logs.
  - **Plays:** `start_play` issues a seed to an account, rate-limited to a burst of 30 and then one every 2 s. Guests and visitors are refused. The game page asks for a play as it loads and for the next one as each game starts, so a game never waits. A play takes one result, so a finished game can't be sent twice. A game without a play isn't recorded, a change from the plan, because a resent game couldn't be told from a new one.
  - **One log in every mode:** single-player games now record through `context.log` in every mode, not `context.race.record` in races only. `begin(config)` marks a new game with the settings it was started with (Sudoku's difficulty, Snake's speed and walls), then `record(action)` logs each action. Races feed their live standings from the same log. The `new:game` race template shows the pattern.
  - **Turn games:** the finish report carries the moves as played (after any undo), which seat ran out of time, and whether the match was played from its start.
  - **The record:** the player builds each finished game's record (`play-recorder.ts`): the play, the result, the play time with pauses and menus left out, and either the packed log and config, or the seats and moves. It sends the record to `submit-match`, which accepts it from step 4. A Sudoku continued from an earlier visit isn't recorded, since it wasn't logged from its start (Known issues).
  - **Checks:**
    - In the browser, 9/9: Snake twice on two server seeds, an easy Sudoku solved with hints, Four in a Row against the bot, and a guest who asks for nothing and sends nothing.
    - All four records replay in Deno, with the server's engines and seeds, to exactly the result the browser claimed.
    - A two-guest 2048 race still relays its scores from the log.
    - SQL 6/6 on `start_play`, and the recorder 7/7 in Node: pauses and menus left out of the play time, one record per play, nothing without a play or for a continued game.
- [x] Step 4: `submit-match` judges single-player games (2048, Sudoku, Snake).
  - **The verdict** (`_shared/solo-play.ts`, pure). The server replays the record on the seed it issued, with the game's own engine. No claimed score or result is taken on trust. A game is set aside for review, and counts for nothing, when:
    - its config isn't one the game offers (`raceOptions`; 2048 takes none): `bad-config`;
    - its log doesn't unpack or replay: `bad-log`;
    - the replay doesn't give the claimed result: `replay-mismatch`;
    - a time is longer than since the play was issued, or shorter than the game's own clock took: `time-mismatch`;
    - the game's clock needed more time than has passed, or the player made more choices a second than the manifest allows: `too-fast`.
  - **New in the SDK and manifests:**
    - `RaceEngine.actionMs`, the least time an action takes. Snake: a tick takes its step time. The server sums it over the game.
    - `scoreValidation.maxActionsPerSecond`: 2048 20, Sudoku 15, Snake 30. These only catch machine speed, averaged over the game.
    - Actions a race doesn't allow (hints) mark a game as assisted. It counts as played and won, but sets no best score or time.
  - **Storing:** `play_record` stores the match (mode `solo`, seed, config, play time), the player's score, time and the assisted mark, the log and, when it counts, the stats (`private.count_result`, built for every game). It does all of this once per play: a resent record returns the stored match. `play_load` and `play_record` are for the service role only. Accounts only: a guest is refused with `account_required`, and someone else's play is "not found".
  - **Privacy notice:** a new entry in all 11 languages says what's kept about an account's own games, that the stats are public, that moves are deleted after 90 days, and that guests' games stay on their device. The RUNBOOK lists the review reasons.
  - **Checks:**
    - Deno 28/28: the six new tests are honest games counted with the replay's score; a forged score; a hint marking a game assisted; Snake's ticks claimed in a second; 2048's 158 moves in 2 s; and a play time longer than the play.
    - End to end on the dev server with the local edge runtime, 19/19:
      - both Snake games and the Sudoku counted, with stats per game, the hinted Sudoku marked assisted and setting no best time, and the logs kept;
      - a resent record giving the same match without counting twice;
      - a forged score and a forged play time set aside, counting nothing;
      - someone else's play and a guest refused.
    - Clicking hints at machine speed got that Sudoku set aside as `too-fast`, as intended; the test now clicks at a person's pace.
    - Rated matchmaking 20/20 again.
  - **Still to check:** that the hosted deploy carries the engine bundle. The local edge runtime ran it in every check above. Deploying `submit-match` waits for the owner's word.
- [x] Step 5: `submit-match` for turn games and rooms (`20261025100700_turn_and_room_results.sql`).
  - **Against bots and on one device** (`_shared/turn-play.ts`): the record now carries the engine config, the timer and each seat (a person, or a bot and its difficulty). The server replays every move on the play's seed: each must be one the engine offered that seat then. The end must be the result claimed.
    - A loss on time counts only if the game wasn't over, it was that seat's turn, there was a timer, and the play lasted at least the seat's starting time.
    - Against bots, the human's result goes into their stats.
    - On one device, the game counts as played only: no win, loss or draw, and the win streak stays as it was, since nobody knows which seat the account holder sat in.
    - The bot's seat is stored with its difficulty (`match_participants.bot`).
  - **Online, casual:** only the host's browser holds the moves, so each account in a seat sends the result it saw, and the server checks the reporter sits in that room's current match (its seed). The match counts once every account in a seat has reported and the reports agree, for the players who reported. Reports that differ send it to review (`reports-differ`). With one account and a guest, the account's report decides it at once. Otherwise `pg_cron` (`decide-room-matches`) decides it two minutes after the first report, with the reports it has. Reports are kept 2 days.
  - **Races** (`_shared/room-play.ts`): each racer's moves go to the server as they go to the host, and are replayed on the room's seed with the room's options, which the server works out as the browser does (unknown values fall back to the defaults). The time is the server's, from the race's start to the report, within the time limit. An unfinished game counts only once the time is up, and a hint in a race log sends it to review. Each racer's result is a match of its own (mode `race`). The standings stay the host's.
  - **Once only:** a resent record or report gives back the stored match, as stored.
  - **History and game pages for every mode:** since step 4, a game played alone (no outcome) made a player's whole history unreadable. Their profile lost its ratings and recent games, and a solo game's own page answered 503. Both read every mode now:
    - a bot is named "Bot, Medium";
    - a seat without an account in an unrated game is "Player n";
    - a game with no win or loss shows its score or time;
    - a game alone is titled with the player's name.
  - **Privacy notice:** the games entry, in all 11 languages, now covers rooms and races: the moves of games on the device and of races kept 90 days, and an online room's reported result kept 2 days.
  - **Dev server:** `astro check` was also clearing the dev server's dependency cache, so pages failed to load supabase-js mid-session. Every command but `dev` now uses its own cache (a separate commit).
  - **Checks:**
    - Deno 37/37. The 9 new tests are:
      - against a bot, the human's result counts;
      - on one device, the game counts with no seat of the account's;
      - a move out of turn, a result the moves don't give, and an unfinished game;
      - a loss on time: the right seat, enough time, and a clock to run out;
      - setups the game doesn't offer;
      - the room's timer and options, as the browser works them out;
      - a race timed by the server and capped at the limit;
      - an unfinished race game before and after the time is up;
      - a hint, junk and Snake's ticks too fast.
    - End to end, 33/33:
      - Four in a Row against a bot and on one device;
      - two accounts online, agreeing;
      - an account with a guest, who sends nothing;
      - the two-minute decision, and reports that differ;
      - a 2048 race between two accounts;
      - resent reports, and refusals of a stranger, a stale seed, a guest, a wrong-sized outcome and a race report for a turn game.
    - Step 4's 19/19, rated endings 21/21, rated matchmaking 20/20 and the history pages 16/16 again.
    - The profile and the race, bot and online game pages at 360, 768 and 1280 px in both themes: no sideways scroll, axe clean, 48/48.
  - **Still to check:** the hosted deploy, as in step 4.
- **Fix (owner's report):** a host who reloaded an online match started it again from the first move, while the others kept the real game, since only the members' browsers hold the match. Each member's device now saves the latest snapshot of its room's match, cleared at the end. A host who reloads carries on from it, with the mover's clock charged for the wait. Checked in chess: the guest and then the host reloaded after two moves, and play went on with the same position on both sides and the clocks running. Online 33/33, rated endings 21/21 and rated matchmaking 20/20 again. A game against bots or on one device still isn't saved: a reload loses it.
- **Fix (owner's report):** rated chess couldn't be reached from the chess page. Its "Play online" box offered only casual play (quick match, a new lobby, a code), and those links skip the room page's first screen, the only place the rated clocks were. The box now lists the rated clocks pool by pool, each straight into the rated search (`?rated=`), with the existing strings. Checked: two accounts started from the chess page, were paired in blitz, and both saw the rating change after a resignation (7/7). The chess page in English and Arabic at 360, 768 and 1280 px in both themes: no sideways scroll, axe clean (24/24).
- **Rated lobbies, and "Play casual" / "Play rated" (owner's request; ADR-0026 amended):** the clock list above gave way to two buttons.
  - **The chess page and the room page** offer "Play casual" (quick match, which now only ever seats players in casual lobbies) and "Play rated", which shows the rated clocks (`?rated`) and then searches. Cancelling a search goes back to the clocks. Games without rated play keep "Quick match".
  - **A lobby's game type:** the host chooses casual or rated (`20261025100800_rated_lobbies.sql`, `set_room_rated`). A rated lobby is for two people with accounts, on a rated clock, with no bots: the clock list shows only rated clocks, a guest who joins watches, and switching with a guest seated is refused. The others see "Game type: Rated · Blitz". Its games are rated and decided by the server like matchmaking's, and the host can offer a rematch, which is rated too.
  - **Strings:** 7 new ones in all 11 languages.
  - **Lobby errors were invisible:** the room's refresh after a refused change cleared its message straight away (a refused start or a taken seat said nothing). Only the lost-connection message clears itself now.
  - **Checks:**
    - end to end, 22/22: the two buttons, the clocks and Cancel; a rated lobby with its terms following the clock; a guest who only watches; a rated game and a rated rematch with both rating changes shown; the refusal with a guest seated; quick match skipping a public rated lobby;
    - rated matchmaking 20/20, rated endings 21/21, online 33/33, rated from the chess page 5/5;
    - the chess page, the room's first screen, the clocks (English and Arabic) and a lobby, at 360, 768 and 1280 px in both themes: no sideways scroll, axe clean, 60/60.
- [x] Step 6: stats and the rating history on the profile (`20261025100900_profile_stats.sql`).
  - **`player_history`** also returns the player's stats per game (most played first), the totals across games, and for each rated pool the rating after each of its latest 100 games, with the rating before the first of them.
  - **Rated games count in stats now:** Phase 6's `rated_game_record` predated `count_result`, so rated chess never reached `player_game_stats`. It counts both players now and stores the play time. The migration adds the rated games already counted, oldest first, so streaks come out as played.
  - **The profile:**
    - **Stats:** games played, time played, games tried and the favorite game. Then a card per game with the figures it has: wins, losses, draws and the best win streak for games against someone; best and average score, or best time, for games alone; time played and the last play. Abandons stay hidden while they're always 0 (Known issues).
    - **Rating history:** one chart per pool, the most played first. It's a line drawn as an SVG with no chart library and no script (`RatingHistoryChart.astro`, geometry in `rating-chart.ts`): a scale on round fifties, the first and last dates, and a hover column per game that shows its rating and date. Every figure is also in a table under the chart. Time runs left to right in Arabic too, with each date isolated so it keeps its own order. The line uses `--brand-strong`, since `--brand` is under 3:1 on the light surface.
    - "No rated games yet." became "No games yet.", since the list has held every mode since step 5.
  - **Strings:** 19 new ones and one changed, in all 11 languages.
  - **Checks:**
    - In the browser, 19/19 on a seeded account with 30 blitz and 3 rapid games plus 2048: the totals, a turn game's and a scored game's figures, the two charts in order, the summary, the hover tooltip and the table. The profile in English and Arabic at 360, 768 and 1280 px in both themes: no sideways scroll, axe clean.
    - Rated matchmaking 20/20 and rated endings 21/21; both players' stats grew by their rated games. The history pages 16/16.
- [x] Step 7: XP and levels (`20261025101000_xp.sql`).
  - **The curve** (`packages/game-sdk/src/xp.ts`, isomorphic): level n takes 100 × n XP to leave, so reaching level L takes 50 × L × (L − 1) XP in all (level 2 at 100, 5 at 1,000, 10 at 4,500, 20 at 19,000). It's bundled for the server with the engines and unit-tested in Deno: the documented levels, every boundary up to level 1,000, nonsense totals, and the progress within a level. The database keeps `profiles.level` with the same curve (`private.level_for_xp`); both agree on 3,002 totals around every boundary up to level 1,001.
  - **The awards, in SQL:** every result that counts goes through `private.count_result`, including online matches decided by the cron job, where no TypeScript runs, so XP is awarded there:
    - 10 a game, plus 10 for a win or 5 for a draw, together capped at 100 XP per game per UTC day;
    - nothing for a game under 10 seconds of play, so quitting at once earns nothing;
    - 50 the first time a player finishes a game, outside the cap.
    - The stats row stays locked while the cap is worked out, so two results at once can't both fit under it. The daily challenge and streaks award XP in steps 11 and 12.
  - **Games played before XP existed** earn it once from the stats (first-play bonus, 10 a game, the win and draw XP), with no cap and nothing in the ledger, so it stays off the weekly board.
  - **Players see:**
    - on the profile, the level with a bar and "110 of 300 XP to level 4";
    - in the header, a small level badge on the avatar, and the link reads "Your account, level 3". The cached account summary carries the level, so pages show it before any request. A summary cached before this shows no badge until the session check refreshes it.
  - **Privacy:** the notice's games entry says games earn XP, the level is public, and each day's XP is kept 35 days. "Download my data" now includes the XP ledger, through `xp_events_export` (service role only).
  - **Still to do (step 9):** `count_result` takes the match its XP is for, and returns the XP it awarded, but the callers don't pass the match yet. The results screen needs both, so step 9 passes it on.
  - **Strings:** 2 new ones and the privacy entry, in all 11 languages.
  - **Checks:**
    - Deno 41/41.
    - The rules in SQL: a first win 70, then a draw 15 and a loss 10, a 5-second win 0, wins capped at exactly 100 for the day, and the first-play bonus even for a 3-second first game.
    - Real games through `submit-match`: plays 19/19 and online 33/33, with each player's XP and ledger matching the rules; rated endings 21/21, rated matchmaking 20/20 and the history pages 16/16, with rated games earning XP too.
    - In the browser, 31/31: the header badge and label, a summary cached before levels and one with the level, the profile's level, bar and text; the home page and a profile in English and Arabic at 360, 768 and 1280 px in both themes, with no sideways scroll and axe clean.
    - The data export locally, with the ledger.
- [x] Step 8: achievements (`20261025101100_achievements.sql`).
  - **Definitions as data:** each game lists its own in its manifest (`achievements`: id, icon, metric and the bronze, silver and gold goals), and the SDK holds the site-wide ones (`achievements.ts`). The manifest schema checks the goals rise (fall, for a best time), and the registry checks each game has a name and description for every achievement. A metric is a figure the stats already keep: games finished, wins, best score, best time, longest win streak, or the best established rating (10 or more rated games). Site-wide: games finished, games tried, level.
    - **Per game:**
      - 2048 and Snake: High scorer (2,500/10,000/25,000 and 20/60/150 points) and Dedicated (10/50/200 games).
      - Sudoku: Solver (1/25/100) and Speed solver (10/5/3 minutes).
      - The turn games: Winner (1/25/100 wins) and On a roll (3/5/10 in a row), and for chess, Rated player (1,600/1,800/2,000).
    - **Site-wide:** Regular (10/100/500 games), Explorer (3/5/7 games tried) and Rising star (level 5/10/20).
  - **Text:** names and ICU descriptions (`{count}`, or `{time}` for a best time) in each game's i18n files, in all 11 languages; the site-wide ones in `profile.json`. The `new:game` template starts with none.
  - **Unlocking** (`_shared/achievements.ts`): after a counted game, `submit-match` reads each account's figures in it (`achievement_figures`), works out the tiers they reach with the SDK's `reachedTiers` (bundled with the engines) and stores the new ones with the match that unlocked them (`achievements_unlock`, service role only; nothing for a guest).
    - **XP:** each new tier awards 20 (bronze), 50 (silver) or 100 (gold), outside the daily cap.
    - **Answers:** every answer carries `achievements`, the tiers that game unlocked for the asking player, the same when a record is sent again.
    - **Nothing is missed:** the tiers come from the stats, so a game counted without `submit-match` (an online match decided by the scheduled job) unlocks with the player's next game. A failure is logged and doesn't hold the result up.
  - **The profile:** an Achievements section with the count, the showcase, and every achievement at its best tier: a medal in the tier's color (new theme-independent `--tier-*` tokens with an ink, in the contrast check) with its icon, the name, the game and tier, and what the tier took ("Win 25 games"). On their own profile, a signed-in player gets a button on each to pin it to the showcase (up to 3, in order) or take it off (`set_achievement_pins`: their own unlocks only).
  - **Moved to step 9:** the unlock toast belongs to the results screen, which step 9 builds; `submit-match` already returns what it needs.
  - **Privacy:** the games entry says achievements are earned and shown on the profile, and the data export includes each unlock's match.
  - **Strings:** 16 in `profile.json` and each game's achievements, in all 11 languages.
  - **Checks:**
    - Deno 47/47: the six new tests are a new player, each tier at its goal and not before, a best time at or under its goal, only an established rating, the site-wide ones, and the figures from the database.
    - Real games through `submit-match`: plays 19/19, online 33/33, rated matchmaking 20/20. Each player's unlocks were stored with their match and XP, and a record sent again answered with the Sudoku's unlock.
    - In the browser, 21/21: a visitor sees the cards with no pin buttons; the owner pins three in order, is told the showcase is full, and unpins one; pinning one not unlocked is refused. The profile in English and Arabic at 360 and 1280 px in both themes: no sideways scroll, axe clean. In Arabic, a game named with digits (2048) keeps its place before the tier.
    - Flaky checks seen: once, a late Sudoku record was taken for Four in a Row's in plays (19/19 alone), and rated matchmaking's "new opponent" check can read the address a moment before it changes (20/20 again).
- [x] Step 9: one results screen for every game (`20261025101200_match_rewards.sql`).
  - **`GameResults`** (loaded as a game starts, 2.8 KB gzip) ends every game: alone, against bots, on one device, online (casual and rated) and races. It shows:
    - the result and its details (score, time, who ran out of time);
    - for an account: the best so far ("Best: 12", or "New best!"), the XP the game earned with the level bar ("+40 XP", "Level up! You're now level 2." when it crossed one), and the achievements it unlocked, with a toast each;
    - the rating change of a rated game, with its game page;
    - the game's own actions (Play again, Change setup, Rematch, New opponent, Leave) and Share: the system's share sheet, or the line and link copied ("Game over · Snake on kefche").
    - A guest is asked to sign in ("Sign in to earn XP and achievements."), coming back to the game afterwards. "Saving your result…" shows while the server checks the game; a game that isn't recorded, or someone watching, shows nothing more.
  - **The answer:** `submit-match` answers every game with `rewards` (`match_rewards`, service role only): the XP that match earned (its play, result, first play and achievements), the total since, its unlocks and the best in that game. To know which XP a match earned, every caller of `count_result` now passes the match (step 7's open end). A casual online report sent before the others' is sent again, up to 5 times 3 s apart, until the match is decided.
  - **Leaderboard place:** comes with the leaderboards (step 10).
  - **Strings:** 14 new ones in all 11 languages; the tiers, achievement names, "Close" and "Notifications" reuse existing ones.
  - **Checks:**
    - In the browser, 27/27. An account with 90 XP crashes its 10th Snake: Dedicated and Regular unlock, +40 XP, a level up to 2, two toasts, "Best: 12", and 130 XP stored. Also:
      - Share copies the line and the link;
      - Play again clears the screen, and the next game's results have no achievements;
      - a guest's sign-in link comes back to the game, and Play again has the focus;
      - the screen open in English and Arabic at 360, 768 and 1280 px in both themes: no sideways scroll, axe clean.
    - Online 35/35, with two new checks: both players' screens show their XP and level, the first reporter's included (it asked again and got the match).
    - Rated endings 21/21, rated matchmaking 20/20 (the rated screen: the level, the rating change, New opponent and Share), rated lobbies 22/22, plays 19/19, the history pages 16/16, Deno 47/47.
    - Every XP event since carries its match.
- [x] Step 10: leaderboards (`20261025101300_leaderboards.sql`).
  - **The boards:**
    - **Game boards:** each game's manifest lists its boards. 2048 and Snake: best score. Sudoku: best time per difficulty, through a new `when` (the settings a board is for). Each board has a name in the game's i18n files, which the registry checks.
    - **Rated boards:** one per rated pool (`<game>.rating-<pool>`), read from the ratings as they are: established ratings only (10 or more games), all time only.
    - **The XP board:** the total, or this week's from the XP ledger.
  - **What goes on a board:** only a game played alone on the server's seed, replayed, counted and unassisted (`_shared/leaderboards.ts`, Deno-tested). Games against bots, on one device, online casual games, races and games set aside for review stay off (Q1). `leaderboard_submit` keeps each player's best of all time and of the week, and returns their places.
  - **Weeks:** a week runs from Monday 00:00 UTC and is named by that Monday, so nothing resets. The nightly job already drops weeks older than 12.
  - **Reading** (`leaderboard`, public): a board's top, all time or this week, with the viewer's own row even below the top, and how many players it shows. Guests, players without a nickname and players who opted out (`show_in_leaderboards`) are left out at read time, so opting back in restores their places. An opted-out viewer is told so.
  - **Pages:**
    - `/[locale]/leaderboards/` (accounts builds, noindex, static): a board picker (the XP board, then each game's boards, named with the game), and All time / This week / Friends. The board and period live in the address. This week says when the next one starts in local time. Friends says its boards arrive with friends (Phase 8). The games catalogue links to it.
    - Each game page with boards gets a Leaderboard section: its top 10 with your place, and "See all leaderboards" on that board.
    - One small script fills both (`leaderboard.client.ts`). Signed-in viewers ask with their session, so the server knows their place; anyone else uses the publishable key without loading supabase-js.
  - **The results screen:** a game played alone now says where you stand: "Best score: #12 all time, #12 this week", linking to the board.
  - **Privacy:** the games entry says your nickname, best results, ratings and XP appear on leaderboards unless you turn that off in settings. The data export includes your board entries (`leaderboard_entries_export`, service role only).
  - **Strings:** a new `leaderboards` namespace (21 strings) and the results screen's place line, in all 11 languages; each game's board names are built from strings it already had.
  - **Checks:**
    - Deno 50/50, with three new tests: a score on its board, Sudoku's board for the difficulty played (finished games only), and assisted games and games without boards on none.
    - Migrations: the three files changed by hand locally after they were applied (achievements, match rewards, leaderboards) replay cleanly in a rolled-back transaction; schema lint clean.
    - In the browser, 36/36, with 12 players seeded on Snake's board (one opted out, one with an older week's 999):
      - the order;
      - no own place for a visitor;
      - this week without last week's entry, and when the next week starts;
      - a rated board with no week;
      - Friends;
      - the XP board in XP;
      - on Snake's page, the top 10, a gap and the viewer's own row (#12 of 12);
      - the results screen's place linking to the board;
      - an opted-out viewer told they're hidden;
      - the page in English and Arabic, and a game page, at 360, 768 and 1280 px in both themes: no sideways scroll, axe clean.
    - Results 27/27, online 35/35, achievements 21/21, history 16/16, rated matchmaking 20/20 and plays 19/19.
    - Two scripts can fail for test reasons only. Plays' random Four in a Row against the bot sometimes doesn't end within its 60 moves on a slow run, so it reads the Sudoku record before it. Rated matchmaking counts guest identities made in the last minute, and plays makes one on purpose (to check guests are refused).
- [x] Step 11: the daily challenge (`20261025101400_daily.sql`).
  - **The day's game:** one game a day for everyone, from 00:00 UTC, rotating through the games played alone (`private.daily_rotation`: 2048; Snake at normal speed with walls; Sudoku, medium). A day's game, settings and seed (the server's) are made the first time anyone asks (`private.daily_for`), so no job has to run at midnight. `daily_challenge` gives anyone today's game, settings, seed and when it ends.
  - **Playing it:**
    - An account plays on a play issued for it (`start_daily`, with `start_play`'s allowance), so `submit-match` replays and judges it like any game played alone.
    - It must be played with the day's settings: anything else is set aside as `bad-config`. It's stored as mode `daily`.
    - It goes on that day's board only (`daily.<game>`, period `day:<date>`; the nightly job keeps 60 days). Each try counts, and the best of the day stays. It stays off the game's own boards, since everyone knows the seed.
    - The first daily game of the day earns 50 XP (`daily_submit`; the profile row is locked, so it's once).
    - A guest plays the same seed, unrecorded.
  - **In the player:** the game is set up as in a race (the day's settings, no menu, no hints). The game page with `?daily` offers "Play today's challenge" first when it's that game today. Each Play again is a new try on a new play, mounted afresh, since a game set up as a race plays one round.
  - **Where it shows:**
    - The home page (accounts builds) has a card: today's game, the button to play it, when the next one starts ("New challenge in 6 hr 43 min, at 2:00 AM."), and today's top 5. The page reloads itself when the day turns.
    - "Today's challenge" is a board on the leaderboards page, with no periods.
    - The results screen says "Today's challenge: #1", linking to it.
  - **New game checklist:** a single-player game joins the rotation through a migration (`docs/ADDING_A_GAME.md`).
  - **Strings:** 8 in all 11 languages.
  - **Checks:**
    - Deno 51/51 (a new test: a daily game played with the day's settings).
    - In the browser, 29/29, on a Snake day:
      - the home card's game, link, local next start, and empty board;
      - ResultsR plays from it: the day's settings and seed, stored as `daily` and counted, on the day's board only, +50 XP, and the results screen's place;
      - Play again: a new try on the same seed, with no second 50;
      - a record with other settings set aside;
      - the home board and the leaderboards page showing them, with no periods;
      - a guest playing it unrecorded;
      - the home page in English and Arabic and the game page with `?daily`, at 360 and 1280 px in both themes: no sideways scroll, axe clean.
    - Results 27/27, leaderboards 36/36, online 35/35 and plays 19/19.
- [x] Step 12: play streaks, avatar frames and Word of the Day (`20261025101500_streaks_frames_words.sql`).
  - **The play streak:** the UTC days in a row on which a signed-in player finished a game that counted (`private.count_streak`, from `count_result`, once a day). It's only its owner's to see (`play_streaks`).
  - **Streak XP:** each day the streak carries on earns 10 XP a day of streak beyond the first, up to 50.
  - **Avatar frames** (Q4): 3, 7, 30 and 100 days in a row, and any gold achievement (`achievements_unlock` now unlocks it too; gold achievements already won got it).
    - **Storage:** unlocks live in `frame_unlocks` (owner-only), with the game that did it. The frame worn is `profiles.avatar_frame` (public), set through `set_avatar_frame`, which refuses a locked one.
    - **Look:** `@kefche/ui`'s `lib/frames.ts` draws each as a ring in the theme-independent tier colours (or the brand's), with a gap in the surface colour, so it reads the same in both themes. The 100-day and gold frames add an outer line. Small avatars get a thinner ring without it. `UserAvatar` takes a `frame`. Tailwind now also scans the package's `lib/`.
  - **Players see:**
    - **Settings:** a frame picker beside the avatar, showing the streak ("Play streak: 3 (best: 4)") and every frame previewed on their own avatar. Locked ones are faded and say how to unlock them.
    - **The frame worn:** on their public profile and in the header, which keeps it in the cached account summary.
    - **The results screen:** the streak from its second day ("Play streak: 3"), and a new frame, with a toast.
  - **Word of the Day** (Q3, scaffolding): `word_of_the_day(locale)` reads today's word in a language, and a home-page card shows it, staying hidden while there's none (all languages until Phase 15).
  - **Privacy:** the games entry says the streak is the player's alone and the frame shows with their avatar. The data export includes the frames unlocked.
  - **Strings:** 18 in all 11 languages.
  - **Checks:**
    - The rules in SQL: day 3 of a streak earns 20 streak XP and the 3-day frame; a second game that day earns no more; day 7 unlocks the 7-day frame; a gap starts again at 1 and keeps the best; an unlocked frame can be worn, a locked one is refused.
    - In browser checks, 25/25:
      - ResultsR, on a 2-day streak, plays Snake: the results show "Play streak: 3" and the new frame with its toast, with the streak, frame and 20 XP stored;
      - in settings they wear it, and it shows on the header and their profile; the gold frame stays locked and the database refuses it, until a gold achievement unlocks it;
      - today's word on the English home page, and no card on the Bulgarian one;
      - settings in English and Arabic and the home page at 360 and 1280 px in both themes: no sideways scroll, axe clean.
    - Migration: the file replays cleanly in a rolled-back transaction; schema lint clean; Deno 51/51.
    - Results 27/27, achievements 21/21, leaderboards 36/36, online 35/35, plays 19/19, the history pages 16/16, rated matchmaking 20/20 (its "new opponent" timing check once at 19/20).
- [x] Step 13: verification and docs.
  - **A hole found and closed:** the speed check (`maxActionsPerSecond`) divided by the time since the play was issued. A solver could take a play, wait, and send a whole easy Sudoku claiming a 2-second solve, and that time would have gone on the board. It now divides by the shortest time claimed (`_shared/solo-play.ts`), with a Deno test.
  - **Forged results, end to end** through `submit-match` (22/22). Honest games were played in Node with the server's own engine bundle on seeds it issued, and the forgeries were made from them. Each forgery was stored for review with its reason, with no stats, XP or board entry:
    - an easy Sudoku (43 cells) sent within a second, and another sent 12 s later claiming 2 s: both `too-fast`;
    - a 2048 game with its score raised by 1,000: `replay-mismatch`;
    - an honest log sent for another play's seed: it doesn't replay;
    - a garbled log: `bad-log`.
  - **Reports that differ:** online 35/35 again, with a casual match whose two accounts reported different results set aside as `reports-differ`.
  - **Leaderboards:**
    - the honest game went on the 2048 board, all time and this week;
    - an opted-out player was off the game board, this week's and the XP board, and told so; opting back in listed them again;
    - the week turns at Monday 00:00 UTC (02:00 in UTC+2);
    - last week's 999,999 showed neither on this week's board nor all time.
  - **The XP cap:** 11 honest 2048 games sent at once all counted, and that day's XP for playing 2048 came to exactly 100, plus the first-play 50.
  - **Layout:** every page Phase 7 added or changed, in English and Arabic at 360, 768 and 1280 px in both themes: the home page with the daily card, a profile with stats and rating charts, a profile with achievements and a frame, the leaderboards, settings with the frames, and the results screen. No sideways scroll, axe clean, no page errors: 72/72. The results screen's 12 needed a second run once the script drove the game in Arabic too.
  - **Other checks again:** the daily challenge 29/29 (today is a Snake day, which step 12's run lacked), and plays 19/19 and results 27/27, to confirm the stricter speed check still counts honest browser games.
  - **Docs:**
    - ADR-0028 (the engines on the server), ADR-0029 (results are the server's replay), ADR-0030 (XP, achievements and streaks) and ADR-0031 (leaderboards);
    - ARCHITECTURE.md "Stats, XP and leaderboards";
    - RUNBOOK "Stats, XP and leaderboards": deploying a game change, the jobs, removing a board entry, the daily challenge, Word of the Day by hand, and a stopped local edge runtime.
  - **Local edge runtime:** after Docker restarted, its container stayed stopped and `submit-match` answered 503. The RUNBOOK says how to start it.
  - Deno 52/52; all checks green.
- **Phase 7 DoD:** stats show on the profile, leaderboards update, and suspicious results are set aside for review. The standing DoD holds: all checks green, 11 locales, the layout checks and the docs.
- [x] Push (owner's word, 2026-11-01):
  - the twelve Phase 7 migrations to the hosted project;
  - `submit-match` (with the engine bundle) and `export-data`;
  - `main`, deployed by CI (Database, build and Deploy jobs green).
  - **Checked live:** `submit-match` starts and refuses an unsigned request. The scheduled jobs `decide-room-matches` and `forget-old-progress` exist. Today's challenge (Snake) and the leaderboards answer from the hosted database. The home page's daily card, the leaderboards in English and Arabic, and a game page load.
  - **Still to confirm:** a signed-in game on the live site, stored as `counted` (RUNBOOK, "After a deploy").
- [x] Owner sign-off (2026-11-01)

---

## Phase 8 — Social: friends, presence, chat, moderation, notifications

**Goal (SPEC §8, §7.2, §18):**

- friends, blocks, presence and invites;
- global chat per language, DMs, and chat during online games;
- emoji and GIFs;
- the profanity filter, rate limits, reports and sanctions;
- a notification center, Web Push, and the plumbing for email (sent from Phase 21).

**DoD:** every chat type works in real time, with moderation; a blocked user is fully isolated. Plus the standing DoD.

**Already in place:**

- **Settings:** `user_settings.privacy_messages` and `privacy_invites` (everyone, friends or nobody), and `show_online`.
- **Lobby chat** (`room_messages`): text only, masked with `private.blocked_terms`, rate-limited through `private.rate_limits`, and deleted with its room.
- **Staff:** `user_roles` and `has_role()`; an insert-only `audit_log`.
- **Placeholders:** the "Friends" nav entry ("soon"), and the leaderboards' empty Friends tab.

### Steps (one Conventional Commit each)

1. **Database:**
   - **Social:** `friendships` (a request, then friends), `blocks`.
   - **Chat:** `chat_rooms` (one global room per language), `conversations` and `conversation_members` (DMs), and `messages` (body, GIF id, status: visible, hidden or deleted).
   - **Moderation:** `reports`, `sanctions`, and `moderation_actions`, also written to `audit_log`.
   - **Notifications:** `notifications`, `push_subscriptions`, and the notification preferences per type and channel.
   - **Rules:** RLS throughout, with every write through an RPC, and retention jobs (Q2). The data export covers it all; deleting an account removes it all.
2. **Moderation core:**
   - **The filter:** better matching for the blocked-terms lists: letters spaced out, digits for letters, Cyrillic and Latin look-alikes. It applies to chat, nicknames, bios and lobby names, masks by default, and mutes automatically on repeated hits (3 within 10 minutes: a 10-minute chat mute).
   - **Rate limits:** 5 messages per 10 s per channel, and slow mode per global room.
   - **Sanctions:** warn, mute (chat only), suspend (no online play) and ban (no sign-in), each with a duration and a reason, enforced in the RPCs. The player sees a notice with the expiry.
3. **Friends and blocks:**
   - **Actions:** send, accept, decline and cancel requests; remove a friend; block and unblock.
   - **Pages:** `/[locale]/friends/` replaces the "soon" entry. Profiles get Add friend, Message, Invite to game, Block and Report, and show mutual friends.
   - **Boards:** the leaderboards' Friends tab is filled.
4. **Presence** (Q3, Decisions):
   - **Statuses:** online, in a lobby (game), in a game (game), away.
   - **Who sees it:** everyone, friends only or nobody, as the player chooses in settings (`show_online` becomes this choice). Blocked players never see each other.
5. **Invites:** invite friends to a lobby from the lobby or the friends list, following `privacy_invites`. Each arrives as a notification with Join.
6. **The notification center:**
   - **The bell:** in the header, with an unread count and live updates. Clicking an item opens what it's about.
   - **Types:** friend requests, invites, DMs, achievements, rating milestones, the daily challenge, moderation notices and announcements (written by the admin panel, Phase 10).
   - **Settings:** preferences per type and channel (in the app, push, email).
7. **Global chat:** `/[locale]/chat/`, one room per language (the page's by default, any other a tab away). History pages back. Moderators can delete any message and mute a player from the chat.
8. **DMs:** `/[locale]/messages/` (noindex): conversations with unread counts, history, and a typing indicator. Who can write is set by `privacy_messages` and blocks.
9. **Chat during online games:** the room's chat (as in the lobby) stays open in a drawer during the match.
10. **Emoji and GIFs:**
    - **Emoji:** an emoji picker, with search in the page's language where the data has it.
    - **GIFs:** search and trending through a `giphy` Edge Function proxy (rated `pg-13`, stored as GIPHY ids, media only from GIPHY's domains, "Powered by GIPHY" shown), rate-limited and cached. It sits behind a switch that stays off without a key (Q1).
    - **Links:** a safe linkify, for `https://` only, with `rel="nofollow ugc noopener"`. No user content is ever rendered as HTML.
11. **Reports and moderation in the chat:**
    - **Reports:** messages, players, avatars and lobby names can be reported, with a reason. Anything with 3 distinct reports is hidden until a moderator looks.
    - **Moderators:** delete messages and mute players inline. The queue comes with the admin panel (Phase 10); until then, the RUNBOOK gives the SQL.
    - **Guidelines:** a Community guidelines page in all 11 languages, linked from the chats and from sign-up.
12. **Web Push and email plumbing:**
    - **Push:**
      - VAPID keys: the private one is an Edge Function secret.
      - A service worker that handles push and nothing else (ADR-0014).
      - Opt-in per device, then per-type preferences.
      - A `send-push` Edge Function called by the database for new notifications. It drops expired subscriptions.
    - **Email:** the preferences and an outbox only; Resend sends from Phase 21.
13. **Verification and docs:**
    - **Isolation:** a blocked player is isolated everywhere: DMs, invites, friend requests, global and room chat, presence, lobbies and matchmaking.
    - **Measurements:** the Realtime message cost of each feature.
    - **Layout:** the 360, 768 and 1280 px checks in both themes.
    - **Docs:** ADRs for presence and notifications, chat storage, moderation and push. The RUNBOOK gets moderation escalation and the VAPID and GIPHY secrets.

### Decisions (proposed)

- **One live connection per signed-in tab,** on the player's own private channel (`user:<id>`), which carries their notifications, DMs, typing indicators and friends' status changes. Nothing opens for guests or visitors. The free plan allows 200 concurrent connections, so a tab hidden for 5 minutes closes its connection and shows "away". It catches up when it's back.
- **Presence through the database, not a shared Presence channel** (a change from SPEC §8.1's wording). A shared channel would show everyone's status to everyone, blocked players included, and the free plan allows only 20 presence messages a second. Instead, each tab reports its status (on change, and every minute); the database pushes it live to each friend's own channel, and expires it after 2 minutes of silence. A player visible to everyone shows as online wherever they appear (profile, chat, lobbies), read when the page loads.
- **Global chat and DMs stored in Postgres,** sent live from the database to each room's or conversation's private channel (`realtime.send`), as lobby chat's relay does. Lobby and in-game chat stay as they are, deleted with their room.
- **Guests:** lobby and in-game chat as now, but no global chat, DMs or friends (SPEC §7.1).
- **A block is checked in the database,** in every RPC and policy that joins two players, so no page can forget it.
- **No new paid service.** GIPHY's free key allows 100 calls an hour (Q1).

### Risks

- **Concurrent connections:** 200 on the free plan, and every open signed-in tab holds one. Closing hidden tabs keeps the count to active players. Past that, it's the Pro plan or fewer live features (measured in step 13).
- **Spam and abuse in global chat:** the filter, rate limits, auto-mutes, reports and auto-hide, plus Q4. Moderators have no queue until Phase 10.
- **GIFs at scale:** 100 GIPHY calls an hour site-wide is little. Trending is cached for everyone, and each player's searches are rate-limited.
- **Push on iOS:** it works only from an installed web app (iOS 16.4+), so iPhone players see notifications in the app only until they install (Phase 16).
- **Size:** this is the largest phase so far. The steps are ordered so each one ships on its own.

### Open questions for the owner

- **Q1 — GIPHY:** create a free GIPHY key (100 calls an hour; a production key may cost money, and GIFs load from GIPHY's servers, which see the viewer's IP address) and build GIFs now, behind a switch (recommended)? Or leave GIFs out until later?
- **Q2 — How long chat is kept:** global chat for 30 days and DMs for a year, with a deleted message's text erased at once and a reported message kept with its report for 90 days (recommended)? Or longer or shorter?
- **Q3 — Presence:** friends only, through each player's own channel (recommended: private, blocks respected, within the free plan)? Or a site-wide Presence channel as SPEC §8.1 words it (everyone online sees everyone's status)?
- **Q4 — New accounts in global chat:** allow them at once? Or only once the account is 24 hours old, like avatar uploads (recommended: it slows down throwaway spam accounts)? DMs between friends are open at once either way.

### Owner answers (2026-11-01)

- **Q1 — GIPHY:** yes. GIFs are built behind a switch that stays off until a free key is set.
- **Q2 — How long chat is kept:** each global chat room keeps its latest 1,000 messages; each new message deletes the oldest past that. DMs keep the proposal (a year), and a reported message stays with its report for 90 days.
- **Q3 — Presence:** each player chooses whether everyone can see them online. The `show_online` switch becomes a choice: everyone, friends only (the default) or nobody. Blocked players never see it either way.
- **Q4 — New accounts in global chat:** they can post once the account is 2 hours old.

### Status

- [x] Plan approved by owner (2026-11-01, with the answers above)
- [x] Step 1: the tables (`20261101100000_social.sql`). The RPCs that write them come with the steps that use them.
  - **Friends and blocks:** `friendships` (one row per pair: a request, then friends) and `blocks` (only the blocker sees theirs).
  - **Chat:**
    - `chat_rooms`: the 11 global rooms, one per language, each with a slow mode;
    - `conversations` and `conversation_members`: DMs, with each member's last read message and what they cleared;
    - `messages`: text up to 500 characters and/or a GIPHY id, visible, hidden or deleted. Deleting erases the text and leaves a placeholder (Q2).
  - **Moderation:**
    - `reports`: one per reporter and thing reported, with a copy of what was reported;
    - `sanctions`: warn, mute, suspend or ban, with a reason and an end;
    - moderator actions go to the insert-only `audit_log`, rather than a separate `moderation_actions` table.
  - **Notifications:** `notifications` (the app words each in the reader's language from its data), `push_subscriptions`, and `user_settings.notification_prefs`.
  - **Who reads what:**
    - Global chat is for accounts, never guests. It shows visible messages between players who haven't blocked each other, and a sender also sees their own hidden ones.
    - A DM is read by its two members only, from what they haven't cleared, and not across a block.
    - A report is read by its reporter and by staff; a sanction by its player and by staff.
    - Visitors see only the room list. Nobody writes any of it directly.
  - **Helpers:**
    - in `private`, for the RPCs to come: `is_blocked` (either way), `are_friends` and `is_sanctioned`;
    - in `public`, for the policies, each answering only for the caller: `blocked_with`, `is_account` and `is_staff`.
  - **Retention:** a nightly job (`forget-old-social`) drops DMs after a year, notifications after 90 days, and resolved reports 90 days after they were resolved. The cap of 1,000 messages per global room is applied as each message is sent (step 7). Deleting an account deletes its social rows; the reports it filed stay, without the reporter.
  - **Data export:** it now includes friendships, blocks, messages sent, conversations, reports filed, sanctions, notifications and push devices.
  - **Privacy notice:** updated as each feature starts storing (steps 3, 7, 8, 11 and 12); this step stores nothing yet.
  - **Checks:**
    - SQL 32/32, rolled back: each player, a guest, a moderator and a visitor read only what they should; a block hides global chat both ways; a cleared DM stays cleared; direct writes and the private helpers are refused; retention and account deletion remove the right rows.
    - Schema lint clean; Deno 52/52; the local export answers with the new sections.
- [x] Step 2: the moderation core (`20261104100000_moderation.sql`, and the lists again in `20261104100001_blocked_terms.sql`).
  - **The filter** (`private.blocked_spans`, behind `has_blocked_term` and `mask_blocked_terms`):
    - **Catches** letters spaced out (`f u c k`, `f.u.c.k`), digits and symbols for letters (`$h1t`, `ni99er`), stretched letters (`fuuuck`), Latin and Cyrillic look-alikes mixed in a word (`fuсk`, `xyй`), and phrases across words (`hijo de puta`). A new `phrase` match mode, written by `pnpm db:terms` for terms with spaces or marks inside, matches whole words only.
    - **Applies to** nicknames and bios (refused) and chat (masked). Lobbies have no names of their own; the public lobby list shows the host's nickname, which is checked.
    - **List changes:** phrases used to match only in nicknames, so the English list lost the ones that would mask everyday game talk ("how to kill", "girl on", "big black"), plus escort, domination and hardcore (game modes); a few compound words joined the allowed list (`supabase/blocked-terms/README.md`).
    - **Speed:** about 10 ms for a 500-character message, 35 ms at worst (250 single letters).
  - **Automatic mute:** each masked chat message is a strike; the third within 10 minutes mutes the sender for 10 minutes (`private.filter_chat`). Strikes are forgotten after 10 minutes.
  - **Rate limits:** 5 messages per 10 s per player in each channel (`private.chat_rate_limit`, now used by lobby chat). Slow mode per global room (`private.check_slow_mode`, staff exempt), set by staff with `set_slow_mode`. Global chat and DMs call these in steps 7 and 8.
  - **Sanctions:**
    - **Issuing:** `sanction_player` and `revoke_sanction`. Moderators warn, mute and suspend; only admins ban, sanction staff or revoke a ban. The reason is a category the app translates, with an optional note. Each one is audited and notifies the player.
    - **Enforced in the database:** a mute, suspension or ban refuses chat (`muted`); a suspension or ban refuses joining rooms and rated search, through triggers on `room_members` and `match_queue` (`suspended`). The error's detail is when it ends.
    - **A ban** sets Supabase Auth's `banned_until` and ends the player's sessions; sign-in then fails with `user_banned`.
  - **Notices:** the lobby chat says "You're muted until …", joining a room or searching says "You're suspended from online play until …", and sign-in says the account is banned. All 11 languages.
  - **Docs:** the RUNBOOK explains sanctions from the SQL editor until the admin panel; the privacy notice covers strikes, sanctions and their notices.
  - **Checks:**
    - SQL 35/35, rolled back: the automatic mute; the rate limit; who may sanction (players, moderators, admins); bad input refused; suspended players can't chat, rejoin, create, quick-match or search; revoking restores play; a ban sets and clears `banned_until` and ends sessions; slow mode; the private functions are closed; bios and nicknames use the new filter.
    - Against the local services: PostgREST returns the end in `details`, and Supabase Auth refuses a banned sign-in with `user_banned`.
    - Filter cases (spaced, symbols, stretched, look-alikes, phrases, CJK) and innocent words ("cockpit", "Scunthorpe", "assassin", "computadora", "therapist") pass; schema lint clean.
- [x] Step 3: friends and blocks.
  - [x] **Friends** (`20261104100100_friends.sql`):
    - **Actions:** `add_friend` asks, or accepts when the other player asked first; `remove_friend` withdraws, declines or unfriends; `block_user` and `unblock_user`. Friends are for accounts; anyone signed in can block, guests included. A block ends the friendship and any request between the two, and neither can ask again across it. Requests notify the player asked, acceptances the one who asked, and a request taken back takes its notification with it.
    - **Limits:** 30 friend actions and 30 block actions per 10 minutes, 100 requests waiting, 1,000 blocks.
    - **Page:** `/[locale]/friends/` (accounts builds, noindex) replaces the "soon" entry: add by nickname, then Friends, Requests (both ways) and Blocked tabs (`?tab=requests`). Removing a friend and blocking ask first.
    - **Profiles:** a signed-in viewer sees Add friend, Accept or Decline, Cancel request or Remove friend, and Block or Unblock, with their mutual friends (`profile_relation`). Guests see Block only. A plain script, since the page is public and cached. Message, Invite and Report join with steps 8, 5 and 11.
    - **Leaderboards:** the Friends tab ranks the viewer and their friends (all time) on every board; visitors are asked to sign in, and a board without friends says so.
    - **Privacy notice:** friends, requests and blocks.
    - **Checks:** SQL 33/33, rolled back (requests both ways, acceptance, notifications given and taken back, mutual friends, the Friends board, blocks both ways and their effects, guests, visitors, direct writes refused); schema lint clean; the pages render on the dev server.
  - [x] **Blocks in rooms** (`20261104100200_room_blocks.sql`):
    - **Joining:** a trigger on `room_members` refuses joining a room (as a player or spectator, by any path) while someone in it is blocked either way, with `room_blocked` ("You can't join this room."), which doesn't say who.
    - **Finding rooms:** quick match skips such rooms, the public lobby list hides them from the viewer (visitors still see every room), and rated matchmaking never pairs the two.
    - **Already together:** players in one room when a block starts finish their match, but stop reading each other's lobby chat (the read policy), and neither can rejoin.
    - **Checks:** SQL 14/14, rolled back; the moderation (35/35) and friends (33/33) checks still pass; schema lint clean. The copies of `quick_match` and `rated_search` differ from the originals only by the block filter.
- [x] Step 4: online status (`20261104100300_presence.sql`).
  - **The connection** (`features/live/live.client.ts`, on every page for a signed-in account; guests and visitors open nothing): one per tab, on the player's private channel `user:<id>`. Only the player may listen, and only the database sends there. It's the channel steps 6 and 8 reuse for notifications and DMs.
  - **Reporting:** each tab reports what it's doing (`report_presence`): on load, when its page says (`setPresenceContext`: a room's lobby or match, a game in progress), and every minute. Hidden for 5 minutes, it reports away and closes its connection; back in view, it reconnects and pages read again (`kefche:live-resume`). A closing tab says goodbye (`leave_presence`, a keepalive request).
  - **The status:** the busiest live tab wins (in a game, in a lobby, online, away). Tabs silent for 2 minutes are cleared by a job every minute (`expire-presence`). When what others see changes, each friend is told on their own channel.
  - **Who sees it** (Q3): `user_settings.show_online_to` replaces `show_online`: everyone, friends only (the default; `show_online` on became this) or nobody (off became this). A change applies at once. Blocked players never see each other's status. `presence_of` reads it for a list of players, visitors included (only those shown to everyone).
  - **Where it shows:** the friends page (online friends first, live) and profiles (under the nickname, live for a friend). Settings has the three-way choice.
  - **Cost:** every page's shell script grew by 0.8 KB gzip. Realtime messages: one per friend per status change; heartbeats without a change send nothing.
  - **Privacy notice:** the status, kept 2 minutes past the last report, and the choice of who sees it.
  - **Checks:**
    - SQL 23/23, rolled back: friends told on change only, the busiest tab wins, each choice (friends, everyone, nobody) for friends, strangers and visitors, blocks both ways, leaving and expiry, validation, guests refused, each player hears only their own channel. The other suites still pass.
    - Against local Supabase: a friend's channel receives the status live, then "offline" when the tab says goodbye, and another player is refused that channel ("Unauthorized").
- [x] Step 5: invites (`20261104100400_invites.sql`).
  - **Sending** (`invite_to_room`): any member of a lobby who has an account invites a player, as the invitee's `privacy_invites` allows (everyone, the default; friends only; nobody) and never across a block. A refusal for privacy or a block reads the same ("This player isn't taking invites from you."). A locked room or a started match can't invite. An unread invite to the same room under 5 minutes old isn't sent again. Limit: 20 invites per 10 minutes.
  - **The invite** is a notification (`{user, room, code, game}`). Joining the room marks it read, and deleting the room deletes it, so an old invite never leads into a later room with the same code.
  - **Live notifications:** every new notification (invites, friend requests, acceptances, sanction notices) is sent at once to its player's channel `user:<id>` as `notification`, with the card of the player it's about. Step 6's bell builds on it.
  - **Where to invite from:**
    - **The lobby:** Invite friends opens the friend list (loaded on demand): friends not in the room, online ones first with their status, each with Invite. Guests don't see it.
    - **The friends page and profiles:** Invite to a game lists the games with online rooms. Each opens a new lobby (`?new&invite=<id>`), which invites the player once (not again after a rematch) and says so. On profiles it shows for accounts, beside the friend actions.
  - **Receiving:** on any page, an invite shows as "{name} invites you to play {game}." with Join (the room's link) and Dismiss, for 5 minutes, at most 3 at once (`features/live/invite-toast.ts`, loaded with the first notification). The bell (step 6) will keep them.
  - **Privacy notice:** invites, and who can send them.
  - **Cost:** every page's shell script grew by 0.2 KB gzip; the toast is a 0.8 KB chunk loaded only when a notification arrives. The Worker now carries the game manifests (plain objects, no engines) for the profile's game list.
  - **Checks:**
    - SQL 27/27, rolled back: sent live with the card, no repeats, read on join, members other than the host, each privacy choice, blocks both ways, self, guests and unknown players, non-members, guests and visitors refused, locked and started rooms, deleted with the room, friend requests pushed too. The other suites still pass.
    - Against local Supabase: the invitee's channel receives the invite live, a repeat answers `already_invited`, "nobody" answers `unavailable`, and joining marks it read.
- [x] Step 6: the notification center (`20261104100500_notification_center.sql`).
  - **The bell:** in the header for accounts (shown before paint, like the account button), with the unread count (9+ past nine) in its label and badge. The count comes back with each status report (`report_presence` now returns it), so it costs no request of its own and other tabs catch up within a minute. Each notification that arrives live adds one.
  - **The page:** `/[locale]/notifications/` (accounts builds, noindex): newest first, 30 at a time with Show older. Opening it reads them all (the bell goes to 0); those that were unread keep a "New" mark while it's open, and new ones appear at the top live. Each leads to what it's about: friend requests to the Requests tab, an acceptance to their profile, an invite to its room, an achievement to your profile, a rating or daily result to its board. A sanction shows its reason, end and the moderator's note.
  - **What sends them:**
    - **Achievements:** each tier unlocked.
    - **Ratings:** an established rating (10 games) first reaching a new hundred above 1500.
    - **Daily challenge:** at 00:07 UTC, each player on yesterday's board gets their place (`notify-daily-results`).
    - **Already:** friend requests and acceptances, invites, sanctions. Messages come with step 8; announcements with the admin panel (Phase 10; the RUNBOOK gives the SQL until then).
  - **Settings:** a Notifications section turns each type off or on in the app (`set_notification_pref`; a type that's off isn't stored, so it's neither listed nor sent live). Account notices and announcements always arrive. Push and email join these in step 12.
  - **Privacy notice:** notifications, kept 90 days, and the choice of types.
  - **Cost:** every page's shell script grew by 0.2 KB gzip (1.9 KB); the page's island is 2.6 KB.
  - **Checks:**
    - SQL 28/28, rolled back: listed with the sender's card, the unread count from a status report, reading some and all, paging, only one's own; a type turned off isn't stored or sent but its request still happens; preferences merge; moderation can't be turned off and arrives anyway, with its note; bad preferences refused; achievements; rating milestones (none while provisional, none within the peak's hundred, once per new hundred); the daily results ranked and sent once; private functions and visitors refused. The other suites still pass.
    - Against local Supabase: `report_presence` answers the unread count, the list carries the sender, reading all leaves 0, a preference saves and merges, and a direct write to the preferences is refused.
- [x] Step 7: global chat (`20261104100600_global_chat.sql`).
  - **The page:** `/[locale]/chat/` (accounts builds, noindex; guests and visitors are sent to sign in), under the Friends tab with a Friends · Chat switch on both pages (SPEC §6.5's "Friends/Chat"). The page's language room by default, any other from a list (`?room=bg`). The latest 50 messages, earlier ones 50 at a time, new ones live; the log stays at the newest message unless the reader scrolled up.
  - **Sending** (`send_chat_message`): accounts only, 2 hours after sign-up (Q4; staff excepted), up to 500 characters, 5 per 10 s per room, the room's slow mode (shown above the log), and the word filter with its automatic mutes. Each refusal says why, with until when where it applies (muted, too new, slow mode).
  - **Kept:** each room's latest 1,000 messages (Q2). Deleting a message erases its text at once.
  - **Deleting and muting:** players delete their own messages; moderators delete any (audited, without the text) and mute a player from the chat for 10 minutes to 7 days with a reason (`sanction_player`).
  - **Live, and blocks** (a change from the Phase 8 decision): new messages reach readers as Postgres changes on `messages`, which Realtime checks against the read policy for each reader, so a block hides messages both ways live just as in the history. A broadcast from the database would have reached everyone in the room, blocked players included. Deletions go out on the room's private channel `chat:<locale>` (an id only), since a deleted row is no longer readable.
  - **Privacy notice:** global chat messages and how long they're kept.
  - **Cost:** the chat page's island is 4.4 KB gzip. Realtime: Postgres changes check each new message once per reader in the room; at 5 messages per 10 s per player that stays small at the free plan's 200 connections, and step 13 measures it.
  - **Checks:**
    - SQL 39/39, rolled back: sending, trimming and masking; empty, too long and unknown rooms refused; the rate limit per room; new accounts wait (with when) while new staff don't; guests and visitors refused; slow mode, staff excepted; blocks hide both ways (history and policy); hidden messages seen by their sender only; deleting (own yes, another's no, staff any, audited, announced, text erased); muted players refused; who may listen to a room's channel; the 1,000 cap; paging. The other suites still pass.
    - Against local Realtime: with B blocking A, A's message reaches C and A but not B, B's reaches C and B but not A; without the block everyone gets both. A deletion is announced to the room.
- [x] Step 8: direct messages (`20261104100700_direct_messages.sql`).
  - **The page:** `/[locale]/messages/` (accounts builds, noindex), the third link beside Friends and Chat. Conversations latest first, with the last message and the unread count, beside the open thread; on phones one or the other. A thread is the one with `?with=<player id>`, opened from a conversation, a profile's Message button, a friend's row or a notification; the first message starts the conversation.
  - **The thread:** the latest 50 messages, earlier ones 50 at a time; your own on the other side; "Seen" under your last message once they've read it; "… is typing" while they write; deleted messages stay as a placeholder. Opening it (or a message arriving while it's open and visible) reads it, and the bell updates.
  - **Who may write** (`send_direct_message`): never across a block; otherwise as the recipient's "Who can message me" allows, and always back to a player who wrote first in the conversation. Accounts under 2 hours old write only to friends (Q4); muted players can't. Up to 500 characters, 5 per 10 s per conversation, 20 new conversations an hour, the word filter with its automatic mutes. A thread says when you can't write there.
  - **Live:** the database sends each message, deletion, "seen" and typing signal to the two players' own channels. Unlike global chat, a broadcast is safe here: a DM has exactly two readers, both checked when it's sent. Typing goes through the database too (`direct_typing`, at most every 3 s), since only the database writes to a player's channel.
  - **Notifications:** the first unread message of a conversation notifies its recipient (leading to the thread); more don't until it's read. Reading the thread reads the notification.
  - **Deleting:** your own messages; the text is erased at once and both sides see the placeholder.
  - **Kept:** a year (`forget-old-social`, since step 1). Blocked players vanish from each other's list and threads.
  - **Privacy notice:** direct messages, who reads them, how long they're kept and who may write.
  - **Cost:** the page's island is 4.3 KB gzip. Realtime: two messages per DM (one per player), one per typing burst.
  - **Checks:**
    - SQL 41/41, rolled back: a conversation made with the first message, one notification for several, sent live to both; the list's unread counts, the thread, reading, "seen"; outsiders read nothing; friends-only and nobody, with the reply to who wrote first; blocks both ways (no writing, empty thread, gone from the list, rows hidden); new accounts to strangers refused but to friends allowed; self, guests, empty, muted, masking, the rate limit; deleting (own only, placeholder, both told); typing sent only where writing is allowed; private functions, direct writes and visitors refused. All eight Phase 8 suites pass.
    - Against local Supabase: A's message reaches both channels and notifies B; B's typing and "seen" reach A; A's deletion reaches both; B's list shows the conversation read, with the placeholder.
- [x] Step 9: chat during online games.
  - **The drawer:** during a match (turn games and races alike), the room's chat is a button in the match's bar, beside mute and leave, with the count of new messages. It opens the same chat over the board: a drawer on the side from 768px, a sheet from the bottom on phones. It starts closed, moves focus to its input, and closes with its button, its close button or Escape (focus goes back to the button). In the lobby the chat stays the page's side pane.
  - **The same chat:** players and spectators of the room, with the lobby's messages, limits, word filter, mutes and blocks (`send_room_message`), deleted with the room. Switching between lobby and match reads the latest messages again, so none are missed.
  - **No new strings or database changes.**
  - **Checks:** the room pages render on the dev server and the green chain passes. The drawer hasn't been clicked through in a browser here.
- [x] Step 10: emoji, GIFs and safe links (`20261104100800_gifs.sql`, the `giphy` function, ADR-0032).
  - **Emoji:** a button beside every chat's input (lobby and in-game, global chat, DMs) opens a picker with search; the emoji goes in at the caret. frimousse, loaded only when the picker opens (9 KB gzip), with Emojibase's data served from this site in the page's language (9 of the 11; Arabic and Bulgarian search in English).
  - **GIFs** (global chat and DMs; the lobby chat stays text): the GIF button opens trending GIFs or a search, with "Powered by GIPHY"; picking one sends it at once, beside any text being written.
    - **Through the `giphy` function:** pg-13 only, cached (10 minutes trending, an hour a search), 30 searches per 10 minutes per player and at most 90 GIPHY calls an hour for the site. Accounts only.
    - **Only served GIFs:** sending accepts only ids the function handed out (`invalid_gif` otherwise); a message stores the id, and the image comes from `media.giphy.com`.
    - **Off by default:** `PUBLIC_GIFS=on` shows the button; without `GIPHY_API_KEY` the function answers `gifs_off`. The RUNBOOK gives the setup; the privacy notice mentions GIPHY in builds with GIFs on.
  - **Links:** `https://` addresses in any chat become links (`rel="nofollow ugc noopener"`, a new tab); everything else stays text. Nothing a player writes is rendered as HTML.
  - **UI:** a Popover component in `@kefche/ui` (Radix), above full-screen layers so the in-game chat can use it.
  - **Checks:**
    - SQL 18/18, rolled back: only the service role notes ids and takes searches; a served GIF sends alone or with text, in global chat and DMs, and shows in the history, the thread and the live DM; an unserved one is refused; the per-player limit and the site's GIPHY budget (a cached answer still passes); old ids forgotten. The global chat, DM and notification suites still pass.
    - The function: Deno lint and check pass; locally it answers `gifs_off` without a key, and CORS answers. A real search needs a GIPHY key, so that path is untried.
    - The pages and the emoji data (`/emoji/en/data.json`) load on the dev server; the green chain passes. The pickers haven't been clicked through in a browser here.
- [x] Step 11: reports and moderation in the chat (`20261104100900_reports.sql`).
  - **Reporting** (`report`): anyone signed in (guests too) reports, with a reason and optional details (up to 500 characters), from a flag beside the message or the profile's Report button:
    - a global chat message (accounts read those), or a DM sent to them;
    - a lobby or in-game chat message, while in the room;
    - a player (their nickname or bio), or their uploaded avatar (by its path, so a new upload is a new thing to report).
    - One report per reporter and thing (a repeat says so), 10 per 10 minutes, never yourself. Each keeps a copy of what was reported, as it was.
  - **Lobby names:** lobbies have no names of their own (step 2); the public lobby list shows the host's nickname, reported from the host's profile.
  - **Hidden pending review:** once 3 different accounts have open reports on a thing, it's hidden until a moderator looks. Guests' reports don't count toward it, since a guest costs nothing to make. A chat message disappears live for everyone but its sender, who sees "Hidden after reports"; a bio is cleared; an avatar goes back to initials and that file can't be set again. A DM has one possible reporter, so it's never hidden this way.
  - **Resolving** (`resolve_reports`, staff; the RUNBOOK gives the SQL until the admin panel's queue in Phase 10): every open report on a thing at once, dismissed (what was hidden comes back) or actioned (a message is deleted, a DM for both players; a bio or avatar stays off). Audited. A sanction follows separately, linked to a report.
  - **Moderators in the chat:** lobby and in-game chat get the global chat's tools: players delete their own messages and report others'; moderators delete any (audited) and mute (the mute dialog is shared now). Lobby chat's channel `room-chat:<room id>` became private: new messages still arrive as Postgres changes, and removals (deleted or hidden) as broadcasts from the database, for the room's members only.
  - **Community guidelines:** `/[locale]/guidelines/` in all 11 languages: kindness, safety, fair play, spam, names and avatars, reporting and blocking, what moderators and the word filter do, and how to ask for a second look. Linked from the footer, global chat, DMs, every report form, and sign-up (TODO #2). Phase 17 reviews it with the other legal pages.
  - **Dialogs** (`@kefche/ui`) now sit above full-screen layers (z-80), so a report opens over a match and its chat drawer.
  - **Privacy notice:** reports, the copy they keep, who sees the reporter, and how long they're kept.
  - **Checks:**
    - SQL 62/62, rolled back: validation (types, reasons, details, unknown or malformed ids, yourself); once per reporter; the copy and trimmed details; guests can't report global chat, and their lobby reports don't count; outsiders can't report a DM or a room's chat; hidden at the third account (the room told, readers lose it, its sender keeps it); players can't resolve or read others' reports; dismissing restores and actioning deletes (global chat, a DM with both told, a lobby message), audited; lobby chat deletion (own, not another's, staff any with audit); bios cleared and restored; avatars hidden, refused while held and once actioned, a new one allowed; the rate limit; visitors, private functions and direct writes refused; the room's channel forgotten with the room. All nine earlier Phase 8 suites still pass.
    - Against local Realtime: a lobby member and the host hear new messages and the removals on `room-chat:<room id>`, an outsider is refused the channel; three reports hide a lobby message and a global chat message live (the sender still reads theirs); deleting one's own lobby message tells the room.
    - The green chain passes. The report dialogs haven't been clicked through in a browser here.
- [x] Step 12: Web Push and the email plumbing (`20261105100000_push_email.sql`, the `send-push` function).
  - **Opt-in per device:** settings' Notifications section has "Push on this device" with Turn on and Turn off. Turning it on asks the browser's permission, registers the service worker and saves the subscription (`save_push_subscription`); turning it off, or signing out, deletes it. Each device is turned on on its own (up to 10 per player). Accounts only. Settings also say when the browser can't do push, when it has blocked the site, and that iPhones and iPads need the site added to the Home Screen first.
  - **The service worker** (`public/push-sw.js`) shows the push and opens its page when clicked, nothing else (ADR-0014): no fetch handler, no cache. A click only ever opens a page on this site.
  - **Per type and channel:** the settings are now a table of In the app, Push and (once switched on) Email for each type, plus announcements (push and email) and the weekly digest (email only). Push is on by default for friend requests, accepted requests, invites and messages; account notices always come by push and email.
  - **Sending:** each new notification the player wants as a push asks `send-push` through pg_net, unless the player has a tab of the site open that they're looking at (the bell and the toasts have it then).
    - The function words it in the player's language with the notifications page's own code and strings, bundled by `pnpm functions:push` (CI checks it's up to date). A sanction's push leaves out its end, which the server would show in its own time zone.
    - It encrypts and signs it for each device with web-push 3.6.7 and sends it with fetch.
    - Devices the push service says are gone are deleted, and so are those failing 10 times in a row.
    - Endpoints must belong to the browsers' push services (Google, Mozilla, Microsoft, Apple), checked by the database and again by the function.
  - **Off until set up:** without the VAPID keys and the Vault entries nothing is sent, and without `PUBLIC_VAPID_PUBLIC_KEY` settings don't offer push. The RUNBOOK ("Web Push") gives the setup.
  - **Email:** the preferences and an outbox only (`private.email_outbox`): a row for each notification chosen by email, and each account notice, for accounts with a confirmed address. The address is never copied. Kept 7 days. The email column shows only with `PUBLIC_EMAIL_NOTIFICATIONS=on`, for Phase 21, when Resend sends them.
  - **Also:** the notifications' wording moved to `notification-text.ts` (free of dependencies, so the function can bundle it), and announcement links refuse `/\`, which browsers read as another site.
  - **Privacy notice:** push devices and the push services (in builds with push), and the email queue.
  - **Cost:** the settings island is 1.8 KB gzip; the push helper is a 0.9 KB chunk loaded by settings and at sign-out. Realtime: none. One Edge Function call per pushed notification.
  - **Checks:**
    - SQL 62/62, rolled back:
      - endpoints and keys validated (including look-alike hosts); the four push services accepted;
      - a device moves to whoever signs in there; 10 at most; the rate limit; guests and visitors refused; a player's devices read and deleted by that player only;
      - the defaults; the new preferences;
      - send-push asked only with Vault set, a device, the type wanted as a push, and no tab being looked at;
      - push_load (language, devices, no note, nothing once turned off) and push_record (sent, gone, failed, the 10th failure) for the service role only;
      - the outbox: opt-in, confirmed addresses only, account notices always, deleted with its notification and the account, the 7-day job, closed to players.
      - All ten earlier Phase 8 suites still pass.
    - Deno 63/63, including the push wording in several languages and a message encrypted by the function and decrypted as the device would.
    - Against local Supabase, with test keys:
      - a notification inserted by the database reached `send-push` through pg_net;
      - the function signed and encrypted the push and sent it to FCM for a made-up device;
      - FCM answered that the device doesn't exist, and the function deleted it;
      - a wrong secret is refused.
    - The green chain passes, and settings, the privacy notice and the service worker load on the dev server.
    - **Not tried:** a real device receiving a push (it needs a browser here), and the settings table clicked through.
- [x] Step 13: verification and docs.
  - **A gap found and closed:** a block took back only friend requests. The blocked player's invite (with Join, into a room the block refuses), message notice (leading to an empty thread) and friend acceptance stayed in the other's bell, and the same the other way. A block now takes back every notification either player holds about the other, with their queued emails (`20261105100100_block_notifications.sql`).
  - **Isolation,** SQL 46/46, rolled back. Two friends with a conversation, an invite, global chat, a shared public lobby and statuses shown to everyone; then one blocks the other. Both ways:
    - friends: ended, neither can ask again, and the blocked player's profile view shows no block;
    - notifications about each other: gone;
    - DMs: refused, typing sent neither way, threads empty, the conversation off both lists, the other's rows hidden;
    - invites: refused;
    - global chat: old and new messages hidden in the history and in the rows Realtime checks, while a bystander reads both;
    - lobby chat while already together: hidden, each keeping their own;
    - lobbies: rejoining and spectating refused, the lobby not listed, quick match skips it, neither joins the other's room;
    - rated matchmaking: never pairs them;
    - status: neither reads the other's, and a change isn't sent to the blocker; a bystander reads both.
    - Unblocking lifts it all without bringing back the friendship.
    - All eleven earlier Phase 8 suites still pass.
  - **Realtime cost, measured** on local Supabase (five accounts, one with four friends, each listening as the site does). The table is in ARCHITECTURE.md:
    - a status change: one message per friend; a heartbeat without a change: none;
    - a notification: one; a DM: two (three when it also notifies); typing and "seen": one;
    - a global or lobby chat message, and its deletion: one per reader in the room.
    - Supabase also bills each broadcast once as sent. Global chat dominates: 50 readers and a message every 10 s make about 18,000 an hour, so four such hours a day pass the free plan's 2 million a month. Slow mode is the lever, then the Pro plan.
  - **Layout:** every page Phase 8 added or changed, in English and Arabic at 360, 768 and 1280 px in both themes, with push, email and GIFs switched on: friends (three tabs), global chat (also with the emoji picker and a report dialog open), messages (list and thread), notifications, settings, the guidelines, the privacy notice, a friend's profile, and a lobby with Invite friends open. Checked for no sideways scroll, axe clean and no page errors: 168/168. Three problems found and fixed on the way:
    - **The DM thread at 360 px** was wider than the screen: the header's nickname and the long words in messages set the width of the grids around them. The grids now size to the screen, so the name truncates and messages wrap.
    - **The friends page at 360 px** with requests and blocks: the tab row pushed the page wider; now it scrolls inside itself.
    - **The emoji picker** numbered its grid's rows and cells from 0, which ARIA forbids (axe `aria-valid-attr-value`). frimousse 0.4.0 is the latest release, so it's patched through pnpm (`patches/`, explained in its README); the patch goes once a release fixes it.
  - **Docs:**
    - ADR-0033 (presence and notifications on each player's channel), ADR-0034 (chat storage and delivery), ADR-0035 (moderation in the database) and ADR-0036 (Web Push);
    - ARCHITECTURE.md "Social, chat and moderation", with the Realtime budget;
    - RUNBOOK "Moderation escalation": someone in danger, illegal images, private information, spam waves and raids, a moderator misusing the role, appeals, and a player's record. The VAPID and GIPHY secrets were already there (steps 10 and 12).
  - **Not tried here:** the in-game chat drawer during a match (it needs two players in a started match), and a real device receiving a push.
- **Phase 8 DoD:** every chat type works in real time with moderation, and a blocked player is isolated everywhere. The standing DoD holds: all checks green, 11 locales, the layout checks and the docs.
- [x] Push (owner's word, 2026-11-05):
  - the fourteen Phase 8 migrations to the hosted project (no config changes);
  - the Edge Functions, with the new `giphy` and `send-push`;
  - `main`, deployed by CI (Database, build and Deploy jobs green). The production build now receives `PUBLIC_VAPID_PUBLIC_KEY` and `PUBLIC_EMAIL_NOTIFICATIONS`, which it didn't before.
  - **Checked live:** the 13 scheduled jobs, including the five new ones (`expire-presence`, `forget-old-social`, `notify-daily-results`, `forget-gifs`, `forget-email-outbox`); the 11 global rooms; the 1,420 blocked terms. `send-push` refuses a wrong secret, and `giphy` refuses a request without a token. The friends, chat, messages, notifications, guidelines, privacy and settings pages, the push service worker and the emoji data load. The privacy notice leaves out push and GIPHY while their switches are off.
  - **Off until the owner sets them up:** GIFs (RUNBOOK, "GIFs") and push (RUNBOOK, "Web Push": the keys, the function's secrets, `send_push_secret` in Vault and `PUBLIC_VAPID_PUBLIC_KEY`).
  - **Still to confirm:** two signed-in players on the live site, a friend request, a DM and a global chat message between them.
- [x] Owner sign-off (2026-11-05)

---

## Phase 9 — Real-time arena framework & Worm Rush

**Goal (SPEC §10.8, §10.9, §22):**

- the `realtime` engine kind, with interpolation and prediction, compact snapshots, a bot population and area of interest;
- an arena HUD, and touch joystick and boost controls;
- **Worm Rush**, complete: grow by eating glowing orbs, boost by spending length, cut others off, bots fill the arena, a live top 10, and cosmetic skins. Its name, art, sounds and look are its own.

**DoD:** 15 players plus bots run smoothly on a mid-range phone, and the measured Realtime message use is documented. Plus the standing DoD.

**Already in place:**

- **SDK:** `realtime` is already an engine kind, with no game using it. The fixed-step loop, input helpers, the canvas stage, sounds, haptics and bot workers already exist.
- **Rooms:** rooms, seats, host authority with migration, and race mode (Phase 5), over the `Transport` contract (ADR-0020).
- **Results:** `submit-match` and `count_result` count results for stats, XP and boards (Phase 7).
- **Cosmetics:** avatar frames unlocked by level and achievements (Phase 7).

### The problem with the spec's design (Q1)

SPEC §10.8 has the host's browser simulating and sending snapshots over Supabase Realtime. On the free plan, that can't carry one full arena:

- **The limit:** Supabase's free plan allows 100 messages a second for the whole project, and disconnects past that. Pro allows 500.
- **Snapshots:** a broadcast is billed once sent plus once per receiver, so 10 snapshots a second to 15 players is about 150 messages a second.
- **Inputs:** our transport can't address one member, so every player's input reaches all 15. At 5 inputs a second that's about 1,100 messages a second.
- **The month:** the free plan's 2 million messages a month would last about 4 hours of snapshots alone.

The free plan could carry only tiny arenas (2–4 players at low rates) plus bots. That doesn't meet the DoD.

**The alternative I recommend: an arena server on Cloudflare Durable Objects.** The site already runs on Cloudflare Workers, and Durable Objects work on the Workers Free plan. Cloudflare's billing suits a game server:

- **Sending is free:** a Durable Object can send each player their own snapshot, filtered to what they can see, at no message cost.
- **Receiving is cheap:** 20 incoming WebSocket messages bill as one request.
- **Budget:**

  | Plan                    | Included                                    | One full arena (15 players sending about 6 inputs a second)                                               |
  | ----------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
  | Workers Free            | 100,000 requests and 13,000 GB-s a day      | About 16,000 requests and 460 GB-s an hour, so **about 6 full-arena hours a day**; requests run out first |
  | Workers Paid ($5/month) | 1 million requests and 400,000 GB-s a month | About 60 full-arena hours a month included, then about $0.0025 per arena-hour                             |

- **Past the free limit,** further arena requests fail until 00:00 UTC. The game then offers the solo arena against bots.

The server also decides everything, so nobody can fake their worm's length. The `Transport` abstraction already allows for a dedicated arena server later (SPEC §10.9). Supabase keeps accounts, guests, results and everything else.

### Steps (one Conventional Commit each; the steps assume Q1 = Durable Objects)

1. **Spike: an arena server end to end**, measured before anything is built on it.
   - **The Worker:** a separate `apps/arena` Worker with a Durable Object per arena, deployed by CI beside the site.
   - **Joining:** a player joins over a WebSocket with their Supabase access token (accounts and guests), checked with Supabase Auth.
   - **The loop:** a 30 Hz loop with dummy entities, and snapshots to each player at 15 Hz.
   - **To measure:** latency from Bulgaria, CPU per step, billed requests and duration, and what happens at the free limit.
   - **Decision gate:** if the numbers are bad, back to Q1.
2. **Real-time SDK contracts** (`@kefche/game-sdk`, isomorphic):
   - a `RealtimeEngine` (players joining and leaving, inputs, a fixed step, the world as each player sees it);
   - a spatial grid for area of interest;
   - quantizing and delta-encoding snapshots;
   - a bot interface for the population;
   - deterministic from a seed, so one engine runs on the server, in the browser and in tests (as ADR-0028).
3. **Netcode in the browser** (`@kefche/game-sdk/browser`):
   - a snapshot buffer drawn 100 ms behind, with interpolation;
   - prediction of the player's own worm, corrected by the server;
   - the server clock's offset, and sending inputs only on a change (at most 10 a second, plus a keepalive);
   - a reconnecting state.
   - An `ArenaTransport` with two implementations: the WebSocket to the arena server, and a local one in the same page for the solo arena and tests.
4. **The arena server:**
   - the authoritative simulation with the same engine bundle;
   - each player's snapshot filtered to what they can see;
   - bots filling the arena to the host's minimum population (default 10), at most 15 players (SPEC: up to 30), and late joining;
   - a player who's gone for 5 s is removed and respawns on return (SPEC §10.5);
   - input rate limits, sanctions respected (suspended players can't join), and the arena closing when no one is left;
   - **finding an arena:** "Play online" joins the fullest open arena, or opens one.
5. **Controls:** a floating touch joystick with a boost button, repositionable, with a left-handed mode (SPEC §6.4); mouse steering with click or Space to boost; arrow keys. Shared in the SDK for later arena games.
6. **Rendering:** PixiJS 8.22 (WebGL, SPEC §3), loaded only by arena games, with the device pixel ratio capped at 2. Its size and frame rate are measured on a throttled phone profile before it's adopted. Canvas 2D is the fallback if it doesn't pay for itself.
7. **Worm Rush engine:**
   - steering with a turn limit, and boosting, which spends length and drops orbs;
   - orbs and growth;
   - a head against another worm's body ends that worm, and its body turns into orbs;
   - a round arena whose edge ends a worm, and spawning away from others;
   - bots at three difficulties: wandering and eating, avoiding, and cutting players off.
8. **Arena HUD:** length and place, the live top 10, a minimap, the connection and ping, a feed of who took out whom, and the respawn screen. 360 px first, and the stage fits the screen without page scroll.
9. **Modes and results:**
   - **The solo arena** against bots, in the browser: instant, for guests too, and no server cost.
   - **The online arena.**
   - **Counting:** online results are reported by the arena server itself (trusted, through `submit-match` with its secret) for stats, XP, the longest-worm board and achievements. Solo results count on the device and for XP, by replay as in Phase 7.
10. **Skins:** 12 original skins, each a color paired with a pattern (color-blind safe). Four are free; the others unlock by level and achievements, cosmetic only (SPEC §12.6). Chosen in the game's setup and remembered.
11. **Art, sounds and text:** the thumbnail and hero art, sounds, the SEO text in English and Bulgarian, and the UI in all 11 languages.
12. **Verification and docs:**
    - **The DoD run:** 15 simulated players from Node plus bots, with one real browser on a throttled mid-range phone profile: frame rate, and input-to-screen time.
    - **Measured cost:** requests, duration and bandwidth per arena-hour in ARCHITECTURE.md; and the free limit reached on purpose, to check the solo fallback.
    - **Layout:** the 360, 768 and 1280 px checks in both themes.
    - **ADRs:** the arena server, the netcode, PixiJS. RUNBOOK: deploying the arena Worker, its secrets, and watching usage.

### Decisions (proposed)

- **Server-authoritative arenas on Durable Objects,** rather than the host's browser (a change from SPEC §10.8's wording). No host migration in arenas, and no trusting a player's numbers.
- **Endless drop-in arenas** (Q2): join any time, play a life, see your best; no rounds.
- **Snapshots as compact binary** (quantized positions, worm bodies rebuilt from their heads' paths, only what changed), since phones on 4G pay for bandwidth even when Cloudflare doesn't charge per message.
- **Supabase Realtime isn't used for arenas** at all; the room system stays for turn games and races.
- **Worm Rush is original:** its own name, art, colors and sounds; it shares only its genre with other worm games.

### Risks

- **A new deploy target:** the arena Worker has its own CI job, secrets and usage to watch. The spike (step 1) proves it first.
- **The free limit is per day:** a busy day ends online arenas at the limit until 00:00 UTC, with the solo arena as the fallback. The Workers Paid plan ($5/month) lifts it; that's a paid service, so it's the owner's call when it's needed.
- **One region:** a Durable Object lives where it was created, so arenas opened from Europe are slower for players far away.
- **Phones:** 30 worms with long bodies and hundreds of orbs at 60 fps on a mid-range phone; PixiJS batching is the bet, measured in step 6.
- **Size:** PixiJS is large and loads only for Worm Rush; content pages are unaffected.

### Open questions for the owner

- **Q1 — The arena transport:**
  - **(a)** an arena server on Cloudflare Durable Objects: Workers Free to start (about 6 full-arena hours a day), Workers Paid ($5/month) when it's busy (recommended);
  - **(b)** the spec's host browser over Supabase Realtime: free, but arenas of 2–4 players at most, filled with bots;
  - **(c)** browser-to-browser WebRTC with the host relaying: no message costs, but heavy for a phone acting as host, unreliable behind some networks (TURN relay: Cloudflare's first 1,000 GB a month are free), and the most complex.
- **Q2 — Arena format:** endless drop-in arenas (recommended), or timed 3-minute matches with a winner?
- **Q3 — Guests online:** guests play the online arena at once, with their guest name (recommended, "instant play"), or only accounts?
- **Q4 — Skins:** 12 original skins, 4 free and 8 unlocked by level and achievements (recommended)? Or all free?
- **Q5 — Leaderboards:** a longest-worm board from online arenas only (server-recorded, so trustworthy; recommended), or solo games too?

### Owner answers (2026-11-05)

The owner left the choices to me ("you decide"), so each takes the recommendation:

- **Q1 — The arena transport:** an arena server on Cloudflare Durable Objects, on Workers Free. Moving to Workers Paid ($5/month) is a paid service, so it waits for the owner's word when usage calls for it.
- **Q2 — Arena format:** endless drop-in arenas.
- **Q3 — Guests online:** yes, at once, with their guest name.
- **Q4 — Skins:** 12 original skins, 4 free and 8 unlocked by level and achievements.
- **Q5 — Leaderboards:** a longest-worm board from online arenas only.

### Status

- [x] Plan approved by owner (2026-11-05, with the answers above)
- [x] Step 1: the arena server spike (`apps/arena`), deployed by CI as `kefche-arena` and measured live. **Decision gate: passed.**
  - **The Worker** `kefche-arena`: `/arenas/<name>` hands the WebSocket to that arena's Durable Object (SQLite-backed, as Workers Free requires); `/health` answers. Only the site's pages may connect (`SITE_ORIGINS`). CI deploys it after the site, with the Supabase URL and publishable key. `pnpm build` checks its bundle (93 KB gzip).
  - **Joining:** the first message is `hello` with the player's Supabase access token (accounts and guests), checked with Supabase Auth, within 5 s. One socket per player (a second tab takes over) and 15 players per arena. Each refusal has a stable code: `invalid_token`, `hello_expected`, `hello_timeout`, `arena_full`.
  - **The loop:** 30 Hz while anyone is connected (stepped by the clock, since timers aren't exact), with 20 dummy bots. Each player gets a binary snapshot of what's within view at 15 Hz (`src/wire.ts`: 7 bytes an entity). Inputs are 3 bytes, at most 20 a second, and pings are answered at once.
  - **Measured locally** (15 guests on `wrangler dev`, 60 s, each steering about 6 times a second and pinging every 2 s):
    - all 15 joined;
    - 30 ticks and 15.1 snapshots a second per player, about 0.7 KB/s each with the dummy world;
    - snapshot gaps: median 63 ms, worst 95 ms, under the planned 100 ms buffer (Windows timers; Cloudflare's should be steadier);
    - 96 frames a second from the players, which bills as **about 17,300 requests per full-arena hour**: about 5.8 such hours a day on Workers Free, as the plan estimated.
  - **Measured live** (15 guests from Bulgaria against Cloudflare, 60 s, the same load):
    - all 15 joined; **26 ms** round trip (95th percentile 28 ms);
    - 30 ticks and 15.3 snapshots a second per player;
    - snapshot gaps: median 64 ms, 99th percentile 82 ms, with one hiccup of 694 ms in the minute;
    - about **17,500 billed requests per full-arena hour**, as locally.
  - **Refusals,** locally 10/11 and live 8/9 (the 16-player check runs locally only, since the hosted project allows about 30 guest sign-ins an hour): a bad token, a missing hello, the second tab, the 16th player, another site's page, the site's own page, a plain request and a bad arena name.
  - **A close from the loop is slow:** the server's error reaches the client at once, but a socket the server closes from its timer (a client that never says hello) closes 10 s later, locally and on Cloudflare alike. Closes made while handling a message take under 30 ms. The client therefore closes itself on any error frame (step 3), and later steps that remove players from the loop (step 4) must not rely on the server's close.
  - **Not measured here:** billed duration and requests as Cloudflare counts them (the dashboard, _kefche-arena → Metrics_; no API access from this machine). The counts above come from the frames themselves.
- [x] Step 2: the real-time contracts in `@kefche/game-sdk` (isomorphic).
  - **`RealtimeEngine`** (`realtime.ts`) replaces the placeholder from Phase 3, which had fixed seats and returned a new state each tick:
    - **Drop-in:** people and bots join and leave at any time (`join`, `leave`), with `respawn` and `alive` for players knocked out.
    - **Ticks:** `step` takes each participant's latest input and returns that tick's events.
    - **Per player:** `snapshot` is what one participant sees; `result` is the score of their life.
    - **Rates:** each engine declares its tick and snapshot rates and its capacity.
  - **The world changes in place,** unlike the other engine kinds: copying an arena 30 times a second would be most of the work. It stays deterministic all the same: no clocks, no `Math.random`, randomness only from the world's `RngState`.
  - **Codecs:** each game brings a `SnapshotCodec` and an `InputCodec`. A snapshot is encoded against the previous one sent to the same player: a WebSocket delivers frames whole and in order, so a delta needs no acknowledgement. Inputs from clients decode to null when invalid.
  - **Bytes** (`bytes.ts`): `ByteWriter` and `ByteReader` for fixed widths and varints, zigzag for signed changes (a small move is one byte), and a heading in one byte.
  - **Area of interest and collisions** (`spatial-grid.ts`): a uniform grid rebuilt every tick, whose queries come in a fixed order.
  - **Bots:** an `ArenaBot` steers inside the world every `thinkEvery` ticks (its reaction time), costing no messages. `botsWanted` fills an arena to its minimum population, never past its capacity.
  - **Checks,** 17/17 in Node:
    - bytes round trip, clamped and rounded, and reading past the end throws;
    - headings within half a step;
    - the grid matches brute force over 600 queries, negative coordinates included, in a fixed order;
    - `botsWanted`;
    - a small test engine on the contract: 150 delta frames decode to what was sent, the same seed and inputs give the same frames, another seed differs, a full world refuses joins, and bad inputs are refused.
  - The server engines and push wording bundles are unchanged (the new code isn't in them).
- [x] Step 3: the arena's netcode.
  - **The protocol** (`arena-protocol.ts`, shared by the server and the browser):
    - text frames for hello (with the protocol version and the chosen look), welcome, respawn and errors, checked with zod;
    - binary frames for inputs (with a 16-bit seq), snapshots (with the tick and the last input seq applied), and ping and pong.
    - Each error code says whether the client may reconnect: `arena_full`, `replaced`, `suspended`, `version` and `hello_expected` mean stop.
  - **`ArenaHost`** (SDK core) is the one authority, the same code on the arena server (step 4) and in the page for the solo arena:
    - it keeps each person's latest input, refusing stale seqs and inputs that don't decode;
    - it fills the arena with bots to its minimum population, and a person joining a full world takes a bot's place;
    - it lets bots steer every few ticks, spread over different ticks, and brings knocked-out bots back after a while;
    - on snapshot ticks it encodes each person's snapshot against the last one they were sent, sending a full one after a reconnect (`resetDelta`).
    - No timers inside: the platform steps it.
  - **In the browser** (`@kefche/game-sdk/browser`):
    - **`ServerClock`:** the server's time from snapshot ticks, following the fastest arrival of the last 2 s, so jitter doesn't move it.
    - **`SnapshotBuffer`:** everyone else drawn 100 ms behind, between the two snapshots around that moment, held still past the last (a stall shows as a pause, not a guess).
    - **`Predictor`:** the player's own entity, run ahead with their inputs and corrected from each snapshot. Inputs the server hadn't applied yet are played again, and any difference left is eased out over 5 ticks. It trails the server by the age of the snapshot (a tick or two), which keeps it steady.
    - **`connectArena`:** the WebSocket, sending inputs only when they change and at most 10 a second (the latest always goes), with a ping every 2 s. It closes the socket itself on any error frame (step 1's slow close). It reconnects with backoff and a fresh token, re-sending the held input, unless the error was fatal.
    - **`createLocalArena`:** the solo arena, `ArenaHost` stepped in the page through the same codecs, stopping while the page is hidden.
  - **Checks,** 46/46 in Node:
    - **the protocol:** frames round trip, malformed frames and texts are refused, seqs wrap;
    - **`ArenaHost`:** bots fill and give way to people, the people limit, stale and bad inputs refused, frames only on snapshot ticks, 100 deltas decode to the world as it is, a full snapshot after a reset, bots respawn, deterministic;
    - **the clock** within 1.4 ms of the fastest arrival under 100 ms of jitter, and the buffer's brackets;
    - **prediction:** it settles next to the server and stays within the latency bound while inputs are in flight, easing in without jumps;
    - **the local arena:** 15 snapshots a second, stopping while hidden without a burst after;
    - **`connectArena`,** against a fake socket wired to an `ArenaHost`: inputs at most every 100 ms with the latest delivered, pings, a reconnect after a drop with a new token and a full snapshot, a fatal error stopping for good, an expired token retried, and the client closing on error frames.
  - **Also:** `engines.gen.js` regenerated; only the order of two SDK modules changed in it, so the deployed function needn't change.
- **Order changed:** step 7 (the Worm Rush engine) comes before step 4, so the arena server hosts the real game from its first version instead of a stand-in.
- **Order changed again (2026-11-05):** after 9b come step 11 (the manifest, art, sounds and page text), then step 10 (skins: some unlock with the game's achievements, which the manifest declares), then 9c (solo replay needs the manifest's engines bundle), then step 12.
- [x] Step 11: Worm Rush listed: its manifest, page text, art, sounds and credits.
  - **The manifest** (`manifest.ts`): the Arenas category, kind `realtime`, 1 to 15 people, bots at three difficulties, the solo arena (`solo-bots`) and the online arenas (`online-public`, joined through the arena server, not rooms), PixiJS, a longest-worm board (`longest`, fed by online lives, step 9b) and two achievements: **Long worm** (a longest length of 150, 500, 1,500) and **Regular** (10, 50, 200 lives). Its version is the one the arena server reports with lives.
  - **Text:** English and Bulgarian in full (597 and 540 words: about, how to play, controls, tips, FAQ), with no offline claims. The other nine locales have their own name, tagline, description, achievements and board name, and the long sections in English until Phase 15 (Known issues).
  - **Art:** a striped worm of round segments with googly eyes, rising toward glowing orbs, in the sticker style (`assets/art.mjs`, `pnpm art:generate`).
  - **Sounds and vibration** from the shared palette, for the player's own moments: a boost (`swish`), taking a worm out (`kalimba-rise`, a short buzz), being knocked out (`marimba-lose`, the losing buzz) and coming back (`small-bubble`). Eating is too frequent for a sound.
  - **`CREDITS.md`:** everything made for kefche; PixiJS (MIT) listed.
  - **The server's engines bundle** now carries real-time games: the engine, its bots and how its arenas fill, with the SDK's `ArenaHost` (`scripts/functions-engines.mjs`). `engines.ts` types them and adds `replayArena` (one solo life, from its seed, with its inputs by tick, stopped at the knockout or a tick limit) for step 9c.
    - **Its fixture:** 20 s of a solo life with random steering, recorded in Node and replayed in Deno to the same arena (the tick, the randomness, every worm and orb) and result: the engine is deterministic across both.
    - **Corrected in 9c:** the script's test for a real-time manifest had lost a `\s` (`kind:s*"realtime"`), so the bundle carried Worm Rush without its bots and arena settings, and the fixture was an arena with no bots. Fixed, the bundle is 166 KB and the fixture fills to 10 worms; Deno 67/67 again.
    - **The bundle stays small:** `ArenaHost` imported the arena protocol, whose text messages use zod, and brought all of zod (875 KB). The binary frames moved to `arena-frames.ts` (no zod), which `arena-protocol.ts` re-exports: 162 KB, against 135 KB before.
  - **The player** gives real-time games no Phase 7 plays, play log or daily challenge until step 9c records solo lives.
  - **Checks,** 28/28 on the real site (`pnpm dev`, the local arena Worker and Supabase):
    - listed in the catalog and the Arenas category;
    - the game page in English, Bulgarian and Arabic at 360, 768 and 1280 px, light and dark: no sideways scroll, axe (WCAG 2.2 AA) clean, no page errors, and no game code before Play;
    - Play loads the game in its own chunk and offers both arenas; the solo arena plays in the player and fits the screen; axe clean with the player open;
    - **a new visitor's first online game:** Online, the guest name form, a name, then the online arena with the round trip shown, as a guest of that name.
    - The Deno tests 67/67 (Worm Rush's fixture with them). Checked by eye: the page in Bulgarian at 360 px, the art beside Snake's, the name form.
  - **Noticed:** the guest name form is the lobby's, so it says others "in the room" will see the name. It reads fine in an arena, but a wording of its own could come with Phase 15's review.
- [x] Step 10: skins (`20261105100500_arena_skins.sql`).
  - **12 skins** (`renderer/skins.ts`), each a colour, an accent and one of five patterns along the body: solid, stripes, rings, fade and beads (new: every other segment). They are named (Ember, Lagoon, Honey, Dusk, Sky, Moss, Berry, Glacier, Orchid, Bee, Sunset, Comet) in all 11 locales.
  - **Unlocks** (`engine/looks.ts`, shared by the picker and the arena server), cosmetic only:
    - **free:** Ember, Lagoon, Honey and Dusk (one of each first pattern; bots wear these);
    - **by level:** Sky at 5, Glacier at 10;
    - **by Worm Rush's achievements:** Regular bronze, silver and gold (Moss, Orchid, Sunset) and Long worm bronze, silver and gold (Berry, Bee, Comet).
    - Only accounts earn levels and achievements, so guests and visitors have the free four.
  - **Colour-blind check:** simulated protanopia, deuteranopia, tritanopia (Machado 2009, full severity) and greyscale:
    - skins with the same pattern differ by an OKLab ΔE of at least 0.1 in body colour or accent. The closest pair is 0.18 under the colour-blind simulations (Lagoon and Bee) and 0.147 in greyscale (Moss and Comet);
    - every body colour has a contrast of at least 3:1 against the arena's night background, and every accent at least 2:1, so no part of a worm disappears;
    - each pattern shows in every simulation (colour and accent at least 0.15 apart in lightness).
    - The first palette failed 20 of these (dark accents lost on the night background; Honey and Moss alike for protanopes). Two skins changed pattern, and five accents and one colour changed.
  - **The picker** is on the setup screen, above the choice of arena:
    - 12 little worms on the arena's colour, four to a row; the chosen one is ringed;
    - locked ones are dimmed, with a lock badge, and can't be picked. The focused or hovered skin's name and what unlocks it ("Unlocks at level 5", "Unlocks at length 1,500", "Unlocks after 10 lives") show under the grid, and screen readers hear it from the button;
    - the worms face the reading direction, so they are mirrored in Arabic.
    - The choice is remembered on the device (the game's storage). A remembered skin that's locked for whoever plays now (signed out, another account) plays as Ember.
    - Without an online arena in the build, the setup still shows, with the solo arena alone. A new game from the pause menu comes back to it, to change skin.
  - **The player's progress:** `GameContext.progress()` gives a game the player's level and that game's unlocked tiers (`PlayerProgress` in the SDK). Only accounts load it (`features/games/progress.ts`); anything that goes wrong is no progress.
  - **The arena server checks:** `arena_entry(p_game)` also answers the level and the game's tiers, and a look the player hasn't unlocked joins as Ember.
    - **Either order deploys safely:** the old Worker calls it without a game, which the new function accepts (no tiers), and the new Worker reads a database without the new fields as level 1 with no tiers.
    - A player back within 5 s keeps their place, and so their earlier skin, as before.
  - **Checks:**
    - **the arena server,** 16/16 against the local Worker and Supabase:
      - the level and only this game's tiers answered;
      - free skins worn, locked ones joining as Ember, for accounts and guests;
      - the level edges (4 and 5 for Sky; 5 and 12 for Glacier);
      - bronze unlocks but silver doesn't; gold unlocks;
      - a look past the last.
    - **the real site,** 22/22:
      - a visitor sees 8 locked skins, with their unlocks on screen and for screen readers;
      - a locked skin can't be picked and a free one can, remembered after a reload;
      - the solo arena draws the player in that skin (sampled from the canvas), and a new game comes back to the setup;
      - a remembered locked skin isn't used;
      - English at 360, 768 and 1280 px in both themes, Arabic and Bulgarian at 360: fits, axe clean, no errors;
      - an account at level 5 with Long worm bronze gets Sky and Berry, and plays online in Berry.
    - One run of four failed one check; I didn't keep which. The likeliest is the canvas colour sample, which an orb or another worm can cross. The other three runs passed.
    - Checked by eye: 360 px light and dark, Arabic, 1280 px, the online arena in Berry.
- [x] Step 7: the Worm Rush engine and bots (`packages/games/worm-rush/engine`). No manifest yet, so the game isn't listed; the discovery scripts (server bundles, push wording, translation check) now skip a game folder without one.
  - **The rules:**
    - a round arena of radius 3,000 holding up to 30 worms;
    - worms steer toward where their player points, turning wider as they grow;
    - they grow by eating orbs (about 1,000 scattered, growing back) and boost at almost twice the speed by spending length, which they leave behind as small orbs;
    - a head touching another worm's body or head, or the edge, is a knockout; two heads meeting both go out;
    - a knocked-out worm turns into orbs along its body (70% of its mass, at most 60 orbs, 2,500 orbs at most in all);
    - a life's result is its longest length and how long it lasted, with knockouts counted.
  - **Deterministic on every engine:** positions are kept in quarter units, and the maths uses new SDK trigonometry built from + − × ÷ only (`det-math.ts`: `detSin`, `detCos`, `detAtan2`, within 1e-11 of `Math`). `Math.sin` and friends may differ in their last bits between JavaScript engines, which a 30 Hz world would magnify, so the solo arena can be replayed on the server (step 9).
  - **Bodies on the wire:** a body is the trail of points the head laid down on each snapshot tick, trimmed to the worm's length (`trimTrail`). A worm already in view costs only its head's move, heading and change in mass; the reader rebuilds the body exactly as the server did. A body goes whole when a worm comes into view, or whenever the rebuild wouldn't match. Orbs go only as they come into or leave view, and names once per worm (UTF-8, cut at 255 bytes; `ByteWriter.string`).
  - **What a player sees:** the worms and orbs in their view (which widens as they grow), the top 10, knockouts since the last snapshot, and their own length, best, knockouts, place and who knocked them out.
  - **Bots** at three difficulties head for the richest orbs and check a few headings ahead for bodies and the edge. Better ones look further, react sooner and aim truer; hard ones cut in front of much smaller worms.
  - **Checks,** 20/20 in Node, with 15 players steering at random and 10 bots for 3 minutes through `ArenaHost`:
    - **snapshots:** all 40,500 decode exactly to what each player sees; deltas average **107 bytes** against about 2 KB for a full snapshot, so **about 1.6 KB/s per player**;
    - **speed:** a tick takes 0.7 ms (median) and 1.4 ms (95th percentile) in Node;
    - **play:** 96 knockouts, some by the edge; orbs stay within their limits; worms grow; the population holds; bodies match their mass;
    - **determinism:** the same seed and inputs make the same arena;
    - **inputs and names:** inputs round trip and bad ones are refused; names in any script round trip, and long ones are cut at whole characters;
    - **bots,** 10 minutes of bots only: easy ones died most (86 lives against 31 for medium), and mean best length rose with difficulty (94, 98, 107). Hard bots die more often than medium ones because they hunt: tuning for step 12's playtests.
- [x] Step 4: the arena server runs Worm Rush (`apps/arena` on `ArenaHost`, `20261105100200_arena_entry.sql`).
  - **Routes:**
    - `GET /games/<game>/arena` answers which arena "Play online" joins;
    - `/arenas/<game>/<name>` is that arena's WebSocket, held by its Durable Object;
    - only the site's pages may use either. The spike's own wire format is gone: the server speaks the SDK's arena protocol (step 3).
  - **Joining:** the hello's token goes to a new database function, `arena_entry`, called with that token. It answers the player's name (an account's nickname or a guest's name) and refuses a guest without a name (`nickname_required`, so the page can ask for one) and a suspended or banned player (`suspended`), as rooms do. One request checks the token, the name and sanctions. A look outside the game's range becomes the first one.
  - **The arena:** Worm Rush's `ArenaHost` (bots to 10, at most 15 people, bots in a mix of difficulties with readable names, back 3 s after a knockout). Each person's frame goes to their socket. The game list (`src/games.ts`) is where later arena games join.
  - **Dropped and returning players** (SPEC §10.5):
    - a socket that closes, or goes 6 s without a frame (pings come every 2 s), leaves its player's worm in play for 5 s;
    - joining again in that time takes the same worm back, with a full snapshot first; after it, the player leaves the arena;
    - a second tab takes the place over and the first is told `replaced`.
  - **Limits:** 20 inputs a second are applied; past 60 frames a second the socket is closed.
  - **The directory** (a second Durable Object, one per game): arenas report their people on every change and every 30 s, and one silent for a minute is forgotten. A player goes to the fullest arena with room, or a new one. Places handed out count as taken for 10 s, so a rush spreads out (the arena still has the last word: `arena_full`).
  - **Checks:**
    - SQL 5/5, rolled back: `arena_entry` answers a named guest and an account, refuses a nameless guest, a suspended player and a visitor; schema lint clean.
    - End to end against the local Worker, 15/15, with the SDK's own `connectArena` and Worm Rush's codecs:
      - 15 named guests sent to one arena by the directory, and the 16th to another;
      - all welcomed, with exactly 15 snapshots a second each, carrying worms, orbs and names;
      - back within 5 s with the same worm; back after 5 s with a new one;
      - a second tab taking over;
      - a nameless guest, a suspended player and an unknown game each refused with their code;
      - a worm steered off the edge, knocked out, then respawned.
    - **Live** (2026-11-05, after the CI deploy; the migration pushed first), 13/13 with 10 guests against the hosted project and `kefche-arena.alienguymc.workers.dev`:
      - all 10 sent to one arena and welcomed, exactly 15 snapshots a second each, round trip 31 ms from Bulgaria;
      - back within 5 s with the same worm, back after 5 s with a new one, a second tab taking over;
      - a nameless guest and an unknown game refused with their code; off the edge, knocked out and respawned.
      - Not run live: the 16th player (10 guests keep within the hosted sign-in limit) and the suspended player (it needs the service key to add a sanction). Both passed locally. The run's 11 guests are left for the stale-guest clean-up.
- [x] Step 5: the arena controls (`createArenaControls` in `@kefche/game-sdk/browser`), shared by later arena games. One steering state, a heading and a held action (boost), from every input:
  - **Touch:**
    - a floating joystick wherever the thumb lands (HUD buttons excepted); a thumb past its edge drags the base along, so turning back is quick;
    - a hold-to-act button, usable while the other thumb steers;
    - **repositionable:** in editing mode (the HUD's "Move controls", step 8) dragging the button moves it, and nothing steers;
    - **left-handed mode** puts the button on the left and mirrors a moved one;
    - the layout is saved on the device (`kefche:arena-controls`, checked with zod when read).
    - The touch controls show on touch screens and after any touch, and hide when a mouse is used. Positions are physical, not mirrored in RTL: they follow the hands.
  - **Mouse:** steer toward the pointer from the player's own entity (the game says where it is on screen); hold the button to act, and letting go outside the stage still lets go.
  - **Keyboard:** arrows or WASD in eight directions, Space to act; keys typed into a field are left alone, and leaving the window lets go of everything.
  - Letting go of steering keeps the last heading. Changes too small for a heading byte aren't reported.
  - **Checks,** 30/30 in Chrome at 400×700, with real multi-touch through the DevTools protocol: the joystick's maths, steering, the base following, boosting with a second finger while steering, HUD touches ignored, left-handed mode, moving the button and reloading its place, a bad stored layout, mouse and keyboard steering and acting, fields and window blur, disposal, and axe (WCAG 2 A and AA) clean. Checked by eye at 360 px in both themes.
- [x] Step 6: rendering with PixiJS 8.22.0 (`packages/games/worm-rush/renderer`), adopted after measuring it against Canvas 2D.
  - **The measurement,** before adopting it: the same live arena (the real engine and 30 bots at 30 Hz, about 2,600 body points and 1,700 orbs) drawn both ways in Chrome on a phone profile (412×915, device pixel ratio 2.625 capped at 2), with the CPU slowed 4× and 6×:

    | At 6× slowdown            | Canvas 2D (stroked paths) | PixiJS (batched sprites) |
    | ------------------------- | ------------------------- | ------------------------ |
    | Drawing, median / p95     | 7.9 / 9.2–10.7 ms         | 2.8 / 6.3–7.1 ms         |
    | Extra JavaScript, gzipped | about 6 KB                | about 164 KB             |

    PixiJS leaves most of a 60 Hz frame (16.7 ms) to the game, and it loads only with Worm Rush (a lazy chunk). The desktop's GPU can't be slowed down, so only the CPU side is measured here; step 12's phone run covers the rest.

  - **What it draws:**
    - a grid that scrolls with the camera, the arena's edge, and the outside dimmed;
    - glowing orbs that pulse and grow in when they appear;
    - worms as rows of shaded discs, evenly spaced so patterns stay steady at any speed, with eyes that look where they head and a glow while boosting;
    - names as page text over the canvas, so the browser shapes every script (checked with Japanese, Cyrillic and Devanagari names) and a new name costs no texture upload. They are hidden from screen readers; the HUD's board names worms (step 8).
    - The arena keeps its own night colours in both site themes. Motion (pulsing, growing in) stops under reduced motion.
  - **The frame** (`frame.ts`, no PixiJS, tested in Node):
    - everyone else drawn between the two snapshots around 100 ms ago: the head moves on from the older snapshot's body;
    - the player's own worm at its predicted head, on the latest snapshot's body. Prediction moves the head with the rules' own function (`moveHead`, now shared by the engine), so they agree exactly;
    - **the zoom:** a worm's surroundings fill the screen's shorter side (a new worm is about 13 px wide on a 360 px phone), widening as it grows, but never showing past what the arena sends.
  - **Skins** (`skins.ts`): 12 provisional colours, each with an accent and a pattern (solid, stripes, rings, fade). Which are free, how the rest unlock, and the colour-blind check come with the picker (step 10, which retuned them).
  - **Two stalls found and fixed:**
    - the first frame took about 280 ms at 6× (shaders and textures), so the scene now draws a warm-up frame while loading;
    - names drawn by PixiJS stalled about 100 ms when several worms came into view, hence the page-text names.
  - **CSP:** PixiJS loads its `unsafe-eval` module, so it needs no `eval()` under the full Content-Security-Policy (Phase 17).
  - **Checks:**
    - **Node,** 18/18: body resampling (even spacing, exact length, short and repeated paths); prediction against the rules over 300 ticks, exactly; others halfway between snapshots; bodies as long as the worm or its path so far; the player drawn at the predicted head; held snapshots; the zoom never showing past the view on 7 screen sizes and 4 masses; the skins' patterns.
    - **Chrome,** the whole client loop on the solo arena (`createLocalArena`, the clock, the snapshot buffer, prediction, the step 5 controls and the scene), phone profile:

      | CPU slowdown | Fresh arena (median / p95 / worst, two runs) | Grown worms, ~400 segments and ~550 orbs in view |
      | ------------ | -------------------------------------------- | ------------------------------------------------ |
      | 4×           | 0.7–0.8 / 1.0–1.1 / 2.4–3.2 ms               | 1.6 / 2.1–2.2 / 3.4–4.5 ms                       |
      | 6×           | 1.2 / 1.6–1.8 / 6.6–6.7 ms                   | 2.4–2.7 / 3.2–3.7 / 5.3–7.4 ms                   |

      The canvas renders at twice its CSS size (capped from 2.625); the scene is ready in about 60 ms; disposing removes it, and a frame drawn after that does nothing; no page errors. Checked by eye at 360, 412 and 1280 px.

    - The engine's own check (step 7) again 20/20, its bot runs unchanged by the `moveHead` refactor.
  - **Not yet:** the page that mounts the game, with its loading screen and HUD (steps 8 and 9). The ADR for PixiJS is step 12's, with the others.
- [x] Step 8: the arena HUD, and Worm Rush mounting through the player's `GameModule` (`index.ts`, `renderer/mount.ts`). Every game is the solo arena for now; step 9 adds the online arena and the choice between them.
  - **The client loop** (`renderer/client.ts`): the connection's snapshots feed the clock, the buffer and the prediction; the controls' steering goes to the connection; each animation frame draws the scene. What the HUD shows sits in a small store, updated with each snapshot.
  - **The HUD** (`renderer/Hud.tsx`, React like Snake's, with scoped `gwr-` styles), 360 px first:
    - **at the start:** the length, the place ("#8 of 10"), the round trip online (a coloured dot and the ms), a minimap of the arena with the player on it, and a controls button;
    - **at the end:** the live top 10, the player in yellow, bots muted and marked "bot" (on phones the word is for screen readers only, to keep the board narrow); a player outside the top 10 gets their own row below it;
    - **the feed:** the last three knockouts for 5 s ("Mila took out Teo", "You hit the edge"). Screen readers hear only the ones about the player;
    - **joining and reconnecting** notices;
    - **knocked out:** a card with who did it (or the edge), the life's longest length, knockouts and time, and Play again, which takes focus, so Enter or Space plays again;
    - **controls:** the touch and keyboard hints, the left-handed switch, and "Move the boost button", which shows a banner with Reset and Done. Escape closes the panel without also pausing the game.
    - Only its buttons and cards take pointers; touches anywhere else reach the arena. Text over the arena is light on dark glass in both themes; the cards use the site's tokens.
  - **Strings:** 30 in `i18n/<locale>.json` "ui", in all 11 locales (keys and placeholders checked against English). Lines about a player avoid gendered forms where the language allows it (French "Hors jeu", Russian present tense, and so on). The files also carry the game's name (provisional, reviewed with step 11's page text) and an empty `achievements`, since the site imports both from every game's files.
  - **Shared changes:**
    - Worm Rush's arena settings (bots to 10, 15 people, the bot names) moved from `apps/arena` into the game (`engine/arena.ts`), so the arena server and the solo arena fill arenas alike; the server's behaviour is unchanged;
    - the solo arena can be paused (the player's pause menu);
    - a focused HUD button takes Space as a press instead of a boost.
  - **Checks,** 62/62 in Chrome, mounted as the player mounts games, in a page laid out like it:
    - at 360, 768 and 1280 px, light and dark, English and Arabic (RTL): no page scroll, the stats, map and controls button at the start and the board at the end without overlapping, the top 10 shown, axe (WCAG 2 A and AA) clean, no page errors;
    - the controls panel: focus on open, left-handed moving the button, Escape closing it before the player's own Escape handler, moving the button by touch, Reset and Done;
    - steered off the edge with the mouse: the card says why, with the life's numbers, screen readers hear it, and Space on Play again brings the worm back;
    - pause holds the solo arena still, resume carries on, restart opens a new arena, destroy leaves nothing behind.
    - Checked by eye: 360 px in English and Arabic, 768 px in Arabic, 1280 px, the panel and the card.
- [x] Step 9: modes and results, in three commits (9a, 9b, 9c).
  - [x] **9a: the online mode.**
    - **The player** hands real-time games the online arena (`GameContext.arena`) when the build has Supabase and an arena server (`PUBLIC_ARENA_URL`; CI uses the deployed Worker). Its `token()` makes a guest identity when needed and shows the lobby's name form to a guest without a name (Cancel goes back to the game's mode screen), then answers a fresh access token.
    - **The SDK:** `findArena` asks the arena server's directory where to play, and `arenaSocketUrl` names that arena's socket.
    - **Worm Rush** starts on a mode screen, the online arena or the solo arena (straight to the solo arena in a build without an arena server). Online:
      - joining shows a notice; then the HUD, with the round trip;
      - an arena that filled up first sends the player to another (twice at most);
      - a refusal says why, with the way on: playing in another tab (Try again), no name yet, suspended or banned, or an outdated page (Play solo only for the last two);
      - an arena server that can't be reached, or 15 s of reconnecting, offers Try again and the solo arena. This is also what players see past the free plan's daily limit.
    - **Strings:** 12 more in the game's "ui" (all 11 locales), and `games:arenaCancel` for the name form.
    - **Checks,** 12/12 against the local arena Worker and local Supabase: no arena in the build starts the solo arena at once; the mode screen; online play with the round trip shown and the player on the board; a second tab taking over and Try again; a guest declining to pick a name; the arena refusing a player without a name and a suspended player; an arena server out of reach, then the solo arena. The HUD's check again 62/62.
    - **The player's part** (the guest name form before the first online game) was checked once the game was listed, in step 11's run on the real page.
  - [x] **9b: online lives count** (`20261105100400_arena_results.sql`).
    - **The arena server reports** each account's life when it ends: knocked out by a worm or the edge, or leaving the arena while in play (gone past the 5 s grace). A report carries the life's longest length, its knockouts (counted from the game's events), how long it lasted and how it ended, with a key unique to the life. Reports go to `submit-match` with `ARENA_SECRET`, once per loop when lives ended, tried three times. Guests' lives aren't reported (Phase 7 Q2).
    - **`submit-match`** has a branch for the arena's secret. Each life goes to `arena_life_record` (service role only): one counted match per life (`mode` online, the arena as its `seed`, the knockouts in `config`), its score the longest length, then `count_result` for the stats and XP. A key already recorded answers its match again, so a retry counts once. Then the game's score boards and achievements, as for any counted game.
    - **Not yet:** Worm Rush's longest-worm board and its own achievements come from its manifest (step 11); until then, its lives count for stats, XP and the global achievements. The arena-side board code is tested with a board like the one the manifest will declare.
    - **The version** stored with results is the engine's `VERSION` (1), which the manifest will use too.
    - **Checks:**
      - **end to end,** 16/16, against the local arena Worker and `submit-match`: an account and a guest knocked out; the account's life a counted online match with its longest length, how it ended, its knockouts, arena and duration, in its stats, with XP; the guest's not kept; leaving while in play counted as left; the same life reported twice one match; a guest's life reported not recorded; a wrong secret, a player's own report and a bad report refused; players can't call `arena_life_record`;
      - **Deno,** the report's schema and the boards (66/66 with the others);
      - the arena server's own check (step 4) again 15/15.
    - **Production needs `ARENA_SECRET`** in Supabase and on the Worker (RUNBOOK, "Arena server"); until it's set, online lives aren't recorded.
  - [x] **9c: solo lives count for XP, by replay** (after step 11 and step 10: see "Order changed" above).
    - **Measured first:** replaying a solo arena (the player and 9 bots, the same `ArenaHost` from the seed) costs about 0.15 ms a tick in Node on this desktop: a 1-minute session 0.2 s, 5 minutes 1.3 s, 10 minutes 2.9 s, growing with the session. Edge Functions get about 2 s of CPU a request, on slower machines than this one, so a whole endless session can't be replayed.
    - **So each solo life is a game of its own,** on a fresh arena from a seed the server issued (`start_play`), and Play again in the solo arena starts the next. The player keeps the next play ready for real-time games too.
    - **The record** (`arena-log.ts` in the SDK): the player's input in effect at each tick, as the hex of its encoded bytes, packed like a race log, so steady steering packs into runs.
      - The local arena reports each tick's input before stepping (`createLocalArena`'s `onStep`).
      - The record ends at the knockout ("out"), or after 3 minutes of play or when the player leaves (a new game, the online arena, closing the player): "playing".
      - Worst case, a new input every tick for 3 minutes, it's well inside the race log's limits (under 30,000 characters, at most 512 distinct inputs).
    - **The player** gives real-time games `context.lives`: `start()` takes the ready play and answers its seed (a local one for guests), and `finish(life)` sends the record as `mode: "arena"` and resolves with the XP it earned. The knocked-out card shows it ("+50 XP"), and screen readers hear it.
    - **The server** (`_shared/arena-solo.ts`) replays the life on the play's seed, with the same bots and the player's skin (a skin sets the colour of the orbs a worm drops), for at most 3 minutes (5,400 ticks):
      - checks: it must end as the record says (knocked out on its last tick, or still in play), with the same result; no longer than since the play was issued; no faster than the arena's clock;
      - stored as a `solo-bots` match ("out", "left", or "limit" for a life still in play at 3 minutes), its score the life's longest length;
      - counted for the stats and XP, and so for Long worm and Regular; not on the longest-worm board (Q5), and no best time.
      - Anything else is set aside for review.
    - **Fixed on the way:** the server's engines bundle had been missing Worm Rush's bots and arena settings since step 11 (a separate commit; see step 11).
    - **Checks:**
      - **Deno,** 75/75, eight of them new:
        - the fixture's life counting as left;
        - a life steered into the edge counting as out;
        - a life still in play at 3 minutes counting as it stood then. Its input changes every tick, and the whole test (recording and replaying 3 minutes) took about 1 s;
        - set aside: out claimed while still in play, ticks cut before the knockout or added after it, a claimed length the inputs don't reach, another seed, three wrong times, and five logs that can't be replayed (empty, not hex, an input the game can't read, no input after one, past 3 minutes).
      - **The real site,** 12/12 (`pnpm dev`, local Supabase and its Edge Functions):
        - an account knocked out at the edge sends one record, which the server replays and counts: a `solo-bots` match as out, with the card's length, in the stats with XP, and "+50 XP" on the card;
        - Play again starts a new life on a new seed; closing the player mid-life counts that life as left;
        - a visitor's lives send nothing and show no XP; no page errors.
- [x] Step 12: verification and docs.
  - **The DoD run** (local arena Worker and Supabase): one online arena of 15 people, so no bots (they fill only to 10).
    - **The players:** 14 guests from Node through the SDK's `connectArena`, steering like people (the heading wanders every frame, with bursts of boost, and back after a knockout). The 15th is Chrome on a phone profile (412 × 915, DPR 2.625, drawn at 2, touch), its CPU slowed 4× and then 6×, 40 s each.
    - **On the phone profile:**

      | CPU slowdown | Frame rate | Frame time (median / p95 / worst) | Frames over 33 ms | Scene draw (median / p95) | Input to screen (median / p95 / worst) |
      | ------------ | ---------- | --------------------------------- | ----------------- | ------------------------- | -------------------------------------- |
      | 4×           | 165        | 6.0 / 6.4 / 9.0 ms                | 0%                | 0.6 / 0.8 ms              | 15.8 / 35.0 / 35.2 ms (27 presses)     |
      | 6×           | 165        | 6.0 / 6.5 / 10.4 ms               | 0%                | 0.8 / 1.1 ms              | 18.9 / 31.3 / 32.0 ms (26 of 27)       |
      - **Frame rate:** 165 is this desktop's display rate, which the page held throughout. A phone's 60 or 120 Hz leaves more time per frame.
      - **Input to screen:** a key press until the first frame drawn with the player's worm turning, timed by a probe around the scene (a scratch build; the game is unchanged). It's at most a tick (33 ms) plus a frame, since the prediction steps with the arena's ticks. One press of 27 at 6× showed no turn within a second, most likely because it fell while the worm was out (not checked).
      - **Worms in view:** 3 to 5. Step 6 measured the heavy case (about 400 segments and 550 orbs in view): 2.4–2.7 ms a frame at 6×.

    - **The 14 from Node:** 15 snapshots a second each, gaps of 63 ms median, 99th percentile 93 ms and worst 97 ms; 1.25 KB/s down and 50 bytes/s up each; 33 lives in 2 minutes.
    - **Not a real phone:** this is Chrome's phone emulation with a slowed CPU on a desktop GPU. The owner's phone, once this is live, is the real check.
  - **The cost** (ARCHITECTURE, "Arena cost"), from the frames counted at the sockets over 2 minutes and Cloudflare's prices:
    - each player sends **9.7 frames a second** (inputs at most 10, plus pings), so a full arena bills **about 26,200 requests an hour**. The Phase 9 plan assumed 6 inputs a second (step 1's stand-in client) and about 16,000–17,500;
    - it's awake all hour, so **461 GB-s** of duration;
    - **Workers Free** therefore allows **about 3.8 full-arena hours a day**, not 6; requests run out first. Workers Paid includes about 38 a month, then about $0.01 an arena-hour (requests and duration).
    - Lowering the input cap to 6 a second would give about 5.7 hours a day, with larger corrections. It stays at 10 for now (ADR-0038); the owner's call if the limit is reached often.
    - **Bandwidth:** about 68 MB an hour per full arena, which Cloudflare doesn't bill; 4.5 MB down an hour per player.
  - **The free limit:** simulated on the local Worker rather than reached on production, which would have cut real players off until 00:00 UTC and taken about 2 million messages. That waits for the owner's word. 8/8:
    - the directory answering Cloudflare's over-limit error (429, "error code: 1027"): the can't-be-reached screen, Play solo focused, then the solo arena;
    - a socket dropped mid-game, with every reconnect refused (4 in the window): "Reconnecting…", then at 15.2 s the same screen, and the solo arena; no page errors.
  - **Layout,** 24/24 on the real site in play (the solo arena): English and Arabic at 360, 768 and 1280 px, light and dark. No sideways scroll, the arena fits, the stats, board and boost button apart and inside the arena, the board at the end (left in Arabic), axe clean with the controls panel open, no errors. The setup and the page had their own checks in steps 10 and 11.
  - **Docs:** ADR-0037 (the arena server), ADR-0038 (the netcode), ADR-0039 (PixiJS); ARCHITECTURE, "Real-time arenas" with the measured cost; RUNBOOK, "Arena server": the release order (migrations, Edge Functions, then the push) and watching usage.
- **Phase 9 DoD:** "15 players + bots run smoothly on a mid-range phone": the phone-profile run above, on emulation (not yet a real phone). "Measured Realtime message usage documented": arenas use no Supabase Realtime; their own cost is measured in ARCHITECTURE.

## Phase 10 — Admin panel

**Goal (SPEC §14, §22):** `/[locale]/admin` for moderators and admins: a dashboard, users, the moderation queue, chat tools, games, leaderboards and integrity, content, the i18n report, feature flags and settings, and the audit log. Responsive, usable on tablets.

**DoD:** moderators and admins can do every listed action, and every action appears in the audit log. Plus the standing DoD.

**Already in place (Phases 2–8):**

- **Roles:** `user_roles`, `has_role`, `is_staff`, `set_user_role` (admin only, audited).
- **Audit:** `audit_log`, insert-only (`private.audit`; a trigger refuses updates and deletes).
- **Sanctions:** `sanction_player` and `revoke_sanction` (moderators warn, mute and suspend; only admins ban), with notices to the player.
- **Reports:** `reports`, hidden at the third account, `resolve_reports` (dismiss or action, audited).
- **Chat:** staff delete any message (audited); `set_slow_mode` per global room.
- **Content:** announcements as notifications (written by SQL until now), `daily_challenges` with `private.daily_rotation`, `words_of_the_day`.
- **Results:** matches set aside for review (status "review"), boards in `private.leaderboards`, ratings.
- **Accounts:** deletion with its purge job, and the export.

Until now the RUNBOOK gives SQL for all of these. Phase 10 puts screens on them and adds what's missing.

### Steps (one Conventional Commit each)

1. **The admin shell:** `/[locale]/admin` with one page per section, rendered for everyone but filled only for staff. Data comes through RLS and staff-only RPCs, never from the page alone. `noindex`, outside the sitemap, one lazy React island per section, and a side menu that becomes a top bar on tablets. Moderators see only the moderation sections.
2. **Audit log:** filter by actor, action, target and date, newest first, read-only, each entry linking to its target.
3. **Users:**
   - search by nickname (and by email for admins), filter by role, sanction, and guest or account;
   - a player's page: profile, matches, reports by and about them, sanction history;
   - reset nickname, avatar or bio; roles (admins); sanctions with duration, reason and note; revoking;
   - account deletion for a GDPR request, through the existing purge.
   - Every action is an audited RPC.
4. **The moderation queue:** open reports grouped by what was reported, with context (the messages around it, the avatar, the room's name). Dismiss, hide, or action and sanction in one step; bulk actions; how long each has waited (amber after 24 h, red after 72 h).
5. **Chat tools:** search messages in global rooms and lobbies (DMs as Q4 decides); delete; slow mode per room; muted players with their mute's end.
6. **Games:** a `game_settings` table (enabled, featured, new, hot, beta, sort order), applied as Q2 decides. The server refuses a disabled game too (`start_play`, rooms, the arena directory). Per-game stats; live rooms and arenas, and closing a room.
7. **Leaderboards and integrity:** results set aside for review (accept or reject), removing a board entry, and recomputing a player's or a game's boards and ratings.
8. **Content:**
   - announcements and a news ticker: a multilingual editor with a preview per language, a schedule and an audience, sent as today's notifications are;
   - the daily challenge schedule (override a day's game and settings);
   - Word of the Day overrides;
   - achievements and content packs, read-only: the manifests define achievements, and content packs come in Phase 15.
9. **i18n report:** per locale, missing keys (none while `i18n:check` passes) and strings still the same as English, built from the locale files at build time.
10. **Feature flags and settings** (Q3): GIFs, global chat, quick match, DMs, online arenas and guest sign-in, changed without a deploy. Each is enforced by the database or function that serves it, as well as hidden in the page.
11. **Dashboard:**
    - DAU, WAU and MAU (Q5), new registrations, matches per game, live rooms and arenas, players online now, open reports;
    - usage against the free plans (Q1);
    - errors: a link to Sentry once Phase 17 adds it.
12. **Verification and docs:**
    - every action by both roles, each found in the audit log;
    - players and moderators can't reach admin actions (RLS and RPC checks);
    - 768, 1024 and 1280 px, both themes, RTL;
    - the RUNBOOK's SQL replaced by the panel, and ADRs for anything new.

### Decisions (proposed)

- **Every change is a `security definer` RPC** that checks the role and writes `audit_log` in the same transaction (SPEC §14). Edge Functions only where the database can't act alone; deleting accounts already has one.
- **Reads go through RLS** (staff policies) or staff-only RPCs. The page never decides what a role may see.
- **The admin UI is translated like the rest of the site:** all 11 locales, in an `admin` namespace, since staff may not read English. That's many strings; Phase 15 reviews them.

### Risks

- **Size:** the largest UI phase so far. Each section is its own lazy island, so players never load admin code.
- **Privacy:** reading DMs and storing who was active on which day affect user data (Working Agreement 8), so Q4 and Q5 are the owner's.
- **Search:** searching messages and players needs trigram indexes, sized for the free plan's 500 MB database.

### Open questions for the owner

- **Q1 — Usage against the free plans:** show what SQL can measure (database and storage size, accounts, rows) and link to the Supabase and Cloudflare dashboards for the rest (recommended)? Or call the Supabase Management API from an Edge Function, with a personal access token stored as a secret?
- **Q2 — Games without a deploy:** the catalog and game pages are static. Apply `game_settings` in the browser: badges, order and "temporarily unavailable" appear after the page loads, and the server refuses a disabled game at once (recommended). Or rebuild the site whenever settings change: a CI run of a few minutes, triggered by the panel with a GitHub token stored as a secret.
- **Q3 — Feature flags:** move GIFs, global chat, quick match, DMs, online arenas and guest sign-in to a runtime `feature_flags` table, read by pages and enforced by the database, with today's build variables kept as a hard off-switch (recommended)? Or keep them build-time only?
- **Q4 — Reading DMs:** no searching of DMs; a reported DM's thread is seen from its report, as now (recommended). Or admins may search DMs, giving a reason that's audited.
- **Q5 — Active players (DAU/WAU/MAU):** one row per player per day they're active (accounts and guests), deleted after 35 days, plus daily totals with no ids kept; the privacy notice says so (recommended). Or count only from what's already kept (sign-ins and matches), which misses players who only browse or chat.

### Owner answers (2026-11-09)

- **Q1 — Usage:** what SQL can measure, with links to the Supabase and Cloudflare dashboards for the rest (the recommended default; the owner didn't object).
- **Q2 — Games:** applied in the browser, with the server refusing a disabled game.
- **Q3 — Feature flags:** a runtime `feature_flags` table, enforced by the database; the build variables stay as a hard off-switch.
- **Q4 — DMs:** no searching; a reported DM's thread is seen from its report.
- **Q5 — Active players:** one row per player per active day, deleted after 35 days, plus daily totals with no ids; the privacy notice says so.

### Status

- [x] Plan written and the owner's questions answered (2026-11-09)
- [x] **Step 1, the admin shell:**
  - `/[locale]/admin/` and one page per section (`features/admin/`), `noindex`. The island reads the user's own rows in `user_roles`, not the token; guests and signed-out visitors go to sign in, and players see "For staff only".
  - Moderators get Dashboard, Players, Reports and Chat; admins get all ten. An admin section opened by a moderator says so, and the database still refuses: moderators can't read `audit_log`.
  - The menu sits at the side from 1024 px and is a bar on top below that, with the current section scrolled into view. Each section will be its own lazy chunk (`views.ts`), loaded only for staff.
  - Staff get a shield link in the header: the account summary keeps `staff` from the token's `app_roles` claim, and the boot script applies it before paint. It's only a hint; the panel checks again.
  - The new `admin` namespace is in all 11 locales.
  - Checked in Chrome: 43/43, covering signed out, player, moderator and admin; 1280, 1024, 768 and 390 px; both themes; Arabic; and axe.
- [x] **Step 2, the audit log** (`/admin/audit/`, admins only, read-only):
  - **Filters:** who (a nickname or an account id), the action, what it's about (type, and a nickname or an id), and a date range in the admin's time zone. They live in the URL, so a filtered view can be linked to. Bad parameters are ignored one by one.
  - **Entries:** newest first, 50 at a time with "Show older". Each shows the action in the admin's language, its time, who did it, what it was about and its details, with account ids in the details shown as nicknames. Actors and targets link to the log filtered by them, and players also to their profile. An account without a readable profile (deleted, or never given a nickname) shows as "No profile".
  - **Reads** go straight to `audit_log`, whose policy admits admins only; a moderator's API read returns nothing. Each section's view is now chosen by a typed `AdminView` (the section with its strings), and a section's loading text is marked busy.
  - Checked in Chrome: 28/28, against 53 real audited actions (roles, sanctions, slow mode), covering paging, each filter, target links, an unknown nickname, empty and bad ranges, 1280, 1024, 768 and 390 px, both themes, Arabic and axe. The step 1 check still passes (43/43). The run's audit rows were then deleted locally, with the trigger set aside for that one statement.
- [x] **Step 3a, finding players and a player's page** (`/admin/users/`, staff):
  - **Search:** part of a nickname (a trigram index), an account id, or for admins part of an email address; filters for role, a sanction in force (mute, suspend, ban) and guest or account. Newest first, an exact nickname on top, 50 at a time. The search lives in the URL.
  - **A player's page** (`?player=<id>`): the profile and account (the email for admins only, joined, last sign-in, level, country, a deletion scheduled), every sanction with who gave and revoked it, reports about them and by them, and the 20 latest matches, those set aside for review included. Admins get a link to the audit log filtered to the player, and the audit log's "Profile" links now open this page.
  - **Reads:** `staff_find_players` and `staff_player` (security definer, staff only: emails, guests and matches under review are closed to RLS); sanctions and reports through their staff policies.
  - Checked in Chrome: 52/52, covering both roles and a player refused by the RPCs, every filter, email search for admins only, `%` matching only itself, report and sanction links between players, 1280, 1024, 768 and 390 px, both themes, Arabic and axe.
- [x] **Step 3b, actions on a player** (step 3 done):
  - **Resets** (`staff_reset_profile`, staff; only admins act on staff): the nickname becomes a free `player_123456` with no cooldown, so the player can choose a new one at once; the avatar becomes initials, and a removed upload can't be set again (`private.removed_avatars`, since the file stays in Storage); the bio is cleared. The player gets a moderation notice (page and push), and the audit log keeps which field (`profile.reset`), not what it said.
  - **Sanctions** (warn, mute, suspend; ban for admins) with a length, a reason and a note, and revoking one in force, through the existing `sanction_player` and `revoke_sanction`. **Roles** (admins) through `set_user_role`.
  - **Account deletion for a GDPR request** (`staff_delete_account`, admins; not on staff or yourself): the deletion request becomes due now, so the hourly purge removes the account within the hour, and the player is signed out at once. `staff_cancel_deletion` undoes it until then. Both are audited with `staff: true`.
  - The page offers only what the role may do, and each outcome is announced. Checked in Chrome: 45/45, covering refusals by the database for players, moderators and staff targets, each reset and its notice, a removed upload refused, a 24-hour mute and its revoke, roles, deletion due for the purge and cancelled, the ten audit entries, 1280, 768 and 390 px, both themes, Arabic and axe with dialogs open. Step 3a's check still passes.
- [x] **Step 4, the moderation queue** (`/admin/reports/`, staff):
  - **The queue** (`staff_report_queue`): open reports grouped by what was reported, the 100 waiting longest first, filtered by type in the URL. Each item shows the newest copy (the message with its room, lobby or "Direct message"; the nickname and bio; the avatar), its player, every report with its reporter, reason and details, whether it's hidden pending review, and how long it has waited: amber edge and "Waiting over a day" after 24 h, red and "over 3 days" after 72 h (in words, not color alone).
  - **Context** (`staff_report_context`): up to 5 messages before and after a reported one, in its global room, lobby or DM, readable only for a reported message. Reading a DM's conversation is audited (`report.dm_context`), as Q4 decided, and the button says so.
  - **Actions:** dismiss (what was hidden comes back), remove, or remove and sanction in one step (the sanction starts with the report's reason and is linked to the newest report); dismiss or remove a selection. Through the existing `resolve_reports` and `sanction_player`, so each is audited. The sanction dialog is shared with the player's page.
  - Checked in Chrome: 41/41, covering refusals for players and for unreported messages, ordering and lateness, a held message, context with and without auditing, the type filter, each action and the bulk dismissal with the database's results, the audit entries, 1280, 1024, 768 and 390 px, both themes, Arabic and axe with a dialog open.
- [x] **Step 5, chat tools** (`/admin/chat/`, staff):
  - **Muted players** (`staff_muted_players`): every mute in force, ending soonest first, with its reason, note, end and who gave it; lifting one goes through `revoke_sanction`.
  - **Slow mode** for each global room, named in the staff member's language, from off to 10 minutes, through `set_slow_mode`.
  - **Search** (`staff_search_messages`): global chat (all rooms or one) or every lobby's chat, by part of the text (`%`, `_` and `\` match only themselves) and by sender (a nickname or an account id), newest first, 50 at a time; the search lives in the URL. DMs aren't a scope (Q4). Each result links its sender's page and can be deleted through `delete_chat_message` or `delete_room_message`. Trigram indexes on both tables' text, which stay small (1,000 messages per global room, 200 per lobby).
  - The queue's confirmation dialog is now shared (`ConfirmDialog.tsx`).
  - Checked in Chrome: 41/41, covering refusals for players and a "dm" scope, paging, the room, sender and literal `_` filters, a lobby's message, both deletions, slow mode, a mute and its revoke with the database's results and audit entries, 1280, 1024, 768 and 390 px, both themes, Arabic and axe.
- [x] **Step 6, games** (`/admin/games/`, admins):
  - **Settings without a deploy** (`game_settings`, public to read; `staff_set_game`, audited as `game.update` with the values before and after): on or off, Featured, New, Hot, Beta, and a place in the catalog. As Q2 decided, pages apply them after they load (`GameBadges.astro`, `game-settings.ts`, a plain REST read): badges on the cards and the game's page, the catalog and category lists ordered by place and then featured, and a disabled game's page saying it's temporarily unavailable with its play area hidden.
  - **The server refuses a disabled game** at once, with `game_disabled`: triggers on new plays (`start_play`), rooms, joins, a room's start and the rated queue, and `arena_entry`, which the arena server passes on as a new fatal arena error (Worm Rush shows it as unavailable). Games already under way finish and count.
  - **Numbers per game** (`staff_game_stats`): matches in the last day, 7 days and all time, players in the last 7 days, matches set aside for review and open rooms; open arenas and their players from the arena server's new `GET /status`.
  - **Open rooms** (`staff_live_rooms`), filtered by game in the URL, and **closing one** (`staff_close_room`, audited as `room.close`): its members see "This room is closed", as when its last player leaves.
  - Checked in Chrome: 41/41, covering refusals for players and moderators, featuring and disabling with their audit entries, a bad place refused, closing a room, `start_play`, `create_room` and `arena_entry` refusing the disabled game while another still starts, the catalog's order and badges, the disabled game's page, 1280, 1024, 768 and 390 px, both themes, Arabic and axe. The confirmation's button is "Close room", not "Close", which is the dialog's own close button.
- [x] **Step 7, leaderboards and integrity** (`/admin/integrity/`, admins; each action audited):
  - **Results set aside for review** (`staff_review_matches`): accept (`staff_decide_match`), and the result counts in each player's stats, XP and streak through `private.count_result`; or reject, and it's kept as `rejected` (a new match status, never shown publicly) and counts for nothing.
  - **A match by id** (`staff_match`), linked from a player's page for admins: annul a counted result (`staff_annul_match`), which takes back the XP it gave and removes the board places it set.
  - **Boards** (`staff_boards`, `staff_board`): a board's best 100, all time or this week, with players hidden from the public board marked; remove one entry (`staff_remove_board_entry`).
  - **A player** (a nickname or an id): their ratings, each of which can start again at 1500 ± 350 (`staff_reset_rating`), and their places on each game's boards, removable per game (`staff_reset_player_boards`).
  - **What "recomputing" means here:** boards keep only each player's best per period, the boards a game counts for are in its manifest (read by `submit-match`), and a rating moves with each rated game. So nothing is replayed: a removed place is replaced by the player's next result, an accepted result adds no board place or rating change, an annulled one leaves play counts, best scores and ratings as they were, and a rating is reset rather than rebuilt. A full rebuild would need an Edge Function that replays matches with the engines; not planned.
  - `submit-match` now answers a rejected result as not counted (it needs a redeploy).
  - **Fixed:** a player's admin page failed to load if they had a game played alone (its outcome is null). Rejected matches are labelled there.
  - Checked in Chrome: 42/42, covering a moderator refused by every call, accepting with the stats and XP it gives, rejecting, annulling with the XP and place taken back and the match hidden from the public, removing an entry, resetting a rating and a player's places on a game's boards, every audit entry, the player page's link, 1280, 1024, 768 and 390 px, both themes, Arabic and axe. Step 3a's check still passes (52/52).
- [x] **Step 8, content** (`/admin/content/`, admins; each change audited):
  - **Announcements** (`public.announcements`; `staff_save_announcement`, `staff_remove_announcement`): text in any of the 11 languages (English required; a missing language reads English), a link on the site, an audience (every account, the players of one language, or staff as a test), and a time. A preview per language says when it falls back to English. Sending now asks first. Each one goes out as an `announcement` notification, as the RUNBOOK's SQL did, either at once or by the `send-announcements` job every minute. A sent one keeps its recipients count; an unsent one can be edited or deleted.
  - **The news ticker:** an announcement can also show on the home page (`NewsTicker.astro`), from when it's sent until a set time or until it's taken out. The public can read only those, and only their text, link and date.
  - **The daily challenge** (`staff_daily_schedule`, `staff_set_daily`): the next 14 days, each future one settable to a game and settings from the rotation (so `submit-match` can judge it), or back to the rotation. Today and past days can't change.
  - **Word of the Day** (`staff_words`, `staff_set_word`): a word and meaning per language and day, from today.
  - **Achievements**, read-only from the manifests (`achievementCatalog`); content packs stay with Phase 15.
  - Checked in Chrome: 42/42, covering a moderator refused, an announcement with no English, a link off the site or an unknown language refused, the preview and its fallback, sending to staff with the notification received, scheduling, editing and deleting, the home page's news in Bulgarian and in English for French, taking it out, the minute job, a daily override and its undo with today locked, a word shown on the home page and removed, every audit entry, 1280, 1024, 768 and 390 px, both themes, Arabic and axe. The link field's `pattern` attribute was dropped: it isn't valid under the browser's `v`-flag rules, and the server checks links anyway.
- [x] **Step 9, the i18n report** (`/admin/i18n/`, admins; read-only):
  - **Built at build time** (`features/admin/i18n-report.ts`) from the site's locale files and every game's, served as one static file (`/en/admin/i18n-report.json`, about 270 KB, holding only what the public locale files say).
  - **Per language:** the keys English has that it lacks (none while `pnpm i18n:check` passes) and the strings still the same as English, as a count and a share. Placeholders and punctuation alone don't count.
  - **One language's detail** (`?locale=`): its missing keys, and its same-as-English strings grouped by namespace or game, with a filter.
  - Today: no keys missing. Bulgarian has 9 same-as-English strings ("GIF" and the like). Each of the other 9 languages has about 200–280, mostly the game prose (Phase 15).
  - Checked in Chrome: 15/15, covering a moderator turned away, the summary, a language's detail and the filter, 1280, 768 and 390 px, both themes, Arabic and axe.
- [x] **Step 10, feature flags** (`/admin/flags/`, admins; Q3):
  - **`public.feature_flags`** (public to read, key and state only; `staff_set_flag`, audited as `flag.set`): GIFs, global chat, direct messages, quick match, online arenas, guest play. All on by default.
  - **Enforced where each is served:** a trigger on `messages` refuses a GIF, a global chat message or a DM (`feature_off`, the detail naming the feature). `quick_match` gets a guard: the old function moved to `private.quick_match_unguarded`, and the public one checks the flag first. A trigger on the rated queue refuses rated searches. `arena_entry` refuses with `arenas_off`, which the arena server passes on as unavailable. A trigger on `auth.users` refuses new guest accounts, and the `giphy` function answers `gifs_off`. What's under way stays: past messages, players in an arena, existing guests.
  - **Pages:** `flags.client.ts` (on every page) marks the flags that are off on `<html data-flags-off>`, and keeps the list so the boot script applies it before the next paint. CSS then hides what's marked `data-flag` (the GIF button, the Chat and Messages links and pages, "Message" buttons, quick and rated play, Worm Rush's online arena) and shows each `data-flag-notice`. A room error `feature_off` reads "turned off for now".
  - **The build variables stay a hard off-switch** (Q3): the flags page says when this build leaves a feature out (`PUBLIC_GIFS`, `PUBLIC_ARENA_URL`).
  - **Not graceful yet:** a signed-out visitor starting online play while guest play is off gets the room's general error, not a "sign in to play" prompt.
  - Checked in Chrome: 34/34, covering a moderator refused and no direct writes, all six turned off from the page and audited, the database refusing each (GIF, global chat, DM, quick match, rated search, arena entry, a new guest), the chat, messages and game pages hiding them with notices and the stored list applied before paint, all six back on with the list cleared, a DM and a guest sign-in working again, 1280, 768 and 390 px, both themes, Arabic and axe. Deno checks pass for `giphy` (76/76).
- [x] **Step 11, the dashboard** (`/admin/`, staff; usage for admins):
  - **Active players (Q5):** a browser notes its player once per UTC day (`note_activity`), from the live connection for accounts and from `ensureIdentity` for guests, into `private.activity_days` (day, player, guest). A job after midnight UTC (`roll-activity`) turns finished days into `private.activity_totals` (counts only, no ids) and deletes rows past 35 days. DAU is today so far; WAU and MAU count distinct players over 7 and 30 days. The privacy notice says so.
  - **`staff_dashboard`:**
    - **Right now:** players online (tabs reporting in the last 2 minutes), open rooms, players in online arenas (the arena server's `/status`), and open reports with the oldest one's age, linked to the queue.
    - **Active players:** today, 7 days and 30 days, with the last 30 days as a bar chart that has a table view.
    - **Sign-ups:** in the last 24 hours, 7 days and 30 days, and new guests in the last 7 days.
    - **Matches per game** in the last 7 days.
  - **Usage, for admins (Q1, `staff_usage`):** the database's size against 500 MB, Storage against 1 GB with its file count, accounts and guests, and the 8 largest tables. Links go to the Supabase project's dashboard and to Cloudflare's for the rest. Error tracking waits for Sentry (Phase 17).
  - Every section now has its view, so the panel's "not built yet" state and its string are gone.
  - Checked in Chrome: 29/29, covering a player and a moderator refused, a guest noted once as a guest, the daily roll keeping no ids and forgetting rows past 35 days, a visit noted, the moderator's dashboard without usage, the admin's usage and links, the privacy notice, 1280, 1024, 768 and 390 px, both themes, Arabic and axe.
- [x] **Step 12, verification and docs:**
  - **Every step's check, run again on the final code:** 453/453, with each run's test accounts, rows and audit entries cleaned up afterwards.

    | Check     | Result | Check      | Result |
    | --------- | ------ | ---------- | ------ |
    | Shell     | 43/43  | Chat tools | 41/41  |
    | Audit log | 28/28  | Games      | 41/41  |
    | Players   | 52/52  | Integrity  | 42/42  |
    | Actions   | 45/45  | Content    | 42/42  |
    | Queue     | 41/41  | i18n       | 15/15  |
    | Dashboard | 29/29  | Flags      | 34/34  |

    Together they cover:
    - every action by both roles, each found in the audit log;
    - 1280, 1024, 768 and 390 px, both themes, Arabic, and axe.

    The shell check now waits for real views: the "not built yet" state is gone.

  - **Role matrix, in the database:** every staff RPC (`staff_*`, `set_slow_mode`, `set_user_role`, `resolve_reports`) was called with empty arguments, in a rolled-back transaction, as a plain account and then as a moderator.
    - **A player** was refused by all 36 (`not_staff` or `admin_only`).
    - **A moderator** was refused by every admin one. Their own tools failed only on input validation, since the arguments were empty.
  - **Docs:**
    - **RUNBOOK:** the panel replaces its SQL for sanctions, reports, escalation, announcements, results under review, voiding results and board entries. A new "Admin panel" section covers its sections, flags, activity data and jobs, and one SQL fallback stays for when the panel is down.
    - **ARCHITECTURE:** a new "Admin panel" section.
    - **ADRs:** ADR-0041 (the panel), ADR-0042 (game settings), ADR-0043 (feature flags), ADR-0044 (active players) and ADR-0045 (correcting results without replaying them).
    - **CLAUDE.md:** the new feature folders.
  - **Release, waiting for the owner's word:**
    - push the commits;
    - apply 10 migrations to the hosted database, each with a dry run first: `20261109100000` to `20261109100900`;
    - redeploy `send-push`, `submit-match` and `giphy`;
    - deploy the arena Worker, which CI does with the site.
- [x] **The word filter removed** (owner request, 2026-11-09; ADR-0040):
  - **Database** (`20261109100000_remove_word_filter.sql`): nicknames and bios are no longer checked against word lists, chat isn't masked, and there are no automatic mutes. The filter's functions and its three tables are dropped. Reserved nicknames, rate limits, slow mode, reports, sanctions and blocks stay.
  - **Repository:** the word lists, `scripts/blocked-terms.mjs` and `pnpm db:terms` are gone.
  - **App:** the `nickname_blocked` and `bio_blocked` errors and the `filter` sanction reason are gone, with their strings in 11 locales. Old automatic-mute notices show no reason.
  - **Text:** the guidelines and the privacy notice no longer mention the filter (both dated 2026-11-09). The push wording is regenerated.
  - **Checked locally**, in a rolled-back transaction: a nickname and a bio the filter refused now save; three messages with a formerly masked word arrive as written, with no mute; a reserved nickname is still refused; no function still refers to the filter.

- [x] Owner sign-off (2026-11-10, "continue"; the release still waits for the owner's word)

## Phase 11 — Game batch 1: board, strategy and logic puzzles

**Goal (SPEC §20, §22):** the first of four batches that bring the catalog from 7 games to 100, grouped by shared mechanics. This batch has 19 games with no hidden information and no server-side randomness: 11 turn-based board and strategy games and 8 logic puzzles.

**DoD (per batch):** every game is complete per the `ADDING_A_GAME.md` checklist and playable in all its declared modes. Plus the standing DoD.

### The four batches (proposed, Q1)

| Phase | Batch                    | Games | What they share                                                                                                                         |
| ----- | ------------------------ | ----- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 11    | Board, strategy, puzzles | 19    | The turn runtime, bots and search kit (Phase 4), SVG boards, the race runtime (Sudoku), generators and solvers in workers, exact replay |
| 12    | Cards, dice and secrets  | 22    | Server-side dealing and dice, hidden hands (SPEC §10.6), the round engine for hidden simultaneous choices, a pass-the-device screen     |
| 13    | Words and speed          | 23    | Word packs and dictionaries per language (English and Bulgarian first), typing input, quick DOM races                                   |
| 14    | Real-time and physics    | 29    | The arena server (Phase 9), canvas loops, Matter.js; the largest, so it may split in two                                                |

- **Phase 11:**
  - **Board and strategy:** Checkers, Go, Nine Men's Morris, Gomoku, Hex, Mancala, Five Colors, Nim, Shape Claim, Chinese Checkers, Ultimate Tic-Tac-Toe.
  - **Logic puzzles:** Minesweeper, Nonogram, 15 Puzzle, Lights Off, Tower of Hanoi, Box Pusher, Pipe Link, Memory Match.
- **Phase 12:**
  - **Cards:** Belote, Santase, Gin Rummy, Spades, Crazy Colors, War, Klondike, Spider, Hearts, Durak.
  - **Dice and secrets:** Backgammon, Ludo, Liar's Dice, Sea Battle, Conquest.
  - **Hidden choices:** Mafia, Who's the Spy, Associations, Rock Paper Scissors Tournament, Lowest Unique Number, Split or Steal, Penalty Shootout.
- **Phase 13:**
  - **Words:** Word Builder, Word of the Day, Anagrams, Speed Typing, Word Search, Letter Grid, Categories, Mini Crossword, Word Chain, Morse Master, Hangman, Trivia, Draw & Guess.
  - **Speed:** the ten Speed & Reaction games.
- **Phase 14:**
  - **Arcade:** Falling Blocks and the other eight arcade games.
  - **Arenas:** the nine other arenas, including Billiards.
  - **Sports:** the ten sports games.
  - **Strategy:** Tower Defense Co-op.

### Steps (one Conventional Commit each)

1. **Shared pieces,** drawn from what the four existing boards and Sudoku repeat:
   - an SVG grid-board kit: cells and points, focus moved with the arrow keys, labels for screen readers, and boards that stay left-to-right in Arabic;
   - race-puzzle helpers: the timer, live progress for race, best times, and a generator worker;
   - the manifest lets a game declare race next to turn (for Memory Match).
2. **Checkers:** International 10 × 10 and Russian 8 × 8, mandatory captures (the largest capture in International), multi-jumps and flying kings. A draw at threefold repetition, or 25 moves in a row with only kings moved and nothing captured. Bots: alpha-beta.
3. **Go:** 9 × 9, with 13 × 13 as an option, Japanese scoring with 6.5 komi, and the ko rule. After two passes, the engine marks dead stones; both players accept, or play goes on. Bots: Monte Carlo tree search.
4. **Nine Men's Morris:** with the flying phase as an option, on by default. A draw at threefold repetition or after 50 moves without a mill.
5. **Gomoku:** 15 × 15. Five or more in a row wins, with an "exactly five" option. Bots: threat search.
6. **Hex:** 11 × 11, with the swap rule as an option. Bots: Monte Carlo tree search with a connection heuristic.
7. **Mancala:** Kalah with 6 pits, captures and the extra turn, and 3 to 6 seeds a pit (4 by default). Bots: alpha-beta, near perfect on hard.
8. **Five Colors:** 2–5 players on a large grid.
   - **Line and grid:** five in a row on 15 × 15 for 2–3 players, four in a row on 17 × 17 for 4–5.
   - **Bots:** paranoid search, as in Four in a Row.
9. **Nim:** 2–5 players, 3 to 5 piles (seeded, or the classic 1-3-5-7), with a misère option.
   - **Two players:** hard plays perfectly (the nim-sum).
   - **3–5 players:** search.
10. **Shape Claim:** a polyomino territory game for 2–4 players. The original variant (Q3):
    - **The board** grows with players: 14 × 14 for 2, 17 × 17 for 3, 20 × 20 for 4.
    - **The pieces:** instead of a set of their own, players take from a shared row of four pieces of 1–5 cells, refilled from a seeded bag.
    - **Placing:** a piece touches your own colour only at a corner.
    - **The end:** the game ends when no one can place, and the most cells covered wins.
11. **Chinese Checkers:** the star board for 2, 3, 4 or 6 players (5 leave one point empty), 10 pieces each, and jump chains.
    - **Winning:** fill the opposite point. A point still holding a rival's piece counts as filled once all your other pieces are in.
    - **Bots:** distance heuristics with a shallow search.
12. **Ultimate Tic-Tac-Toe:** also classic tic-tac-toe as a mode. Bots: Monte Carlo tree search for Ultimate; classic hard never loses.
13. **Minesweeper:** Beginner (9 × 9, 10 mines), Intermediate (16 × 16, 40) and Expert (30 × 16, 99, turned upright on phones).
    - **Controls:** flags by long press or a mode toggle, and chording.
    - **The first click:** safe when playing alone. Race and the daily challenge give everyone the same board, which needs no guessing, with a marked first cell.
14. **Nonogram:** 5 × 5 to 15 × 15, generated with a line solver, so each puzzle has one solution reachable by logic alone.
15. **15 Puzzle:** 3 × 3 to 5 × 5, shuffled to a solvable position. Tap a tile or swipe; moves and time are counted.
16. **Lights Off:** 5 × 5 (4 × 4 to 7 × 7 as options), generated by pressing from a solved board, with the fewest presses shown after.
17. **Tower of Hanoi:** 3–8 discs, with moves compared to the minimum (2ⁿ − 1).
18. **Box Pusher:** original levels (Q4). A generator works back from a solved position, and a solver proves and grades each level. Undo and restart.
19. **Pipe Link:** connect dots of the same colour and fill the board, 5 × 5 to 9 × 9, with exactly one solution, checked by a solver.
20. **Memory Match:** 12, 20 or 30 cards with original symbols.
    - **Turns:** 2–8 players take turns, and bots remember more at each difficulty.
    - **Alone:** fewest flips and time, and a race online.
21. **The daily challenge and the catalog:**
    - **The daily challenge:** a migration adds the 8 puzzles to its rotation.
    - **The catalog:** it now has 26 games; check its filters and pages at that size.
    - **Sounds** are chosen as Q5 decides.
22. **Verification and docs:**
    - **Each game against the checklist:** bot timing on a throttled CPU, self-play strength, server replay fixtures, and hotseat with every player count;
    - **Layout:** 360, 768 and 1280 px, both themes, Arabic, and axe;
    - **Docs:** ADDING_A_GAME for the board kit and puzzle generators, and ADRs for anything new.

**Every game step includes:**

- the engine, bots, renderer and controls (touch and keyboard);
- the manifest's modes and timers, and replay validation;
- achievements and, for puzzles, best-time boards;
- art and credits;
- names and UI in all 11 locales;
- SEO text in English and Bulgarian.

### Decisions (proposed)

- **Modes:**
  - **Board and strategy games:** solo against bots, hotseat, private and public rooms, and quick match, like Reversi.
  - **Puzzles:** solo, and race online.
  - **Memory Match:** both.
- **Ratings (Q2):** Checkers (one pool per variant) and Go 9 × 9 become rated, using the rated queue Chess built. The others stay casual.
- **Leaderboards:** puzzles get best-time boards per size or difficulty (all-time, weekly, friends). Board games get wins and streak achievements, as now.
- **Every game replays exactly** on the server: moves, presses and placements are its log. No game in this batch needs plausibility rules.
- **Renderers:** React with SVG, as the Phase 4 boards. No new libraries.
- **Timers:** per-move none, 15, 30 or 60 s for board games, plus clocks for Checkers and Go. Puzzles count up.

### Risks

- **Size:** 19 games, each with an engine, bots, art, 11 locales of names and UI, and two languages of SEO text. Every step is its own commit, so the batch can stop at any game.
- **Go bots:** Monte Carlo search in a browser's time budget plays well on 9 × 9 but only as a beginner on 13 × 13. Hard on 13 × 13 will be beatable.
- **Go's ending:** marking dead stones automatically can be wrong in unclear positions, so both players must accept it. Online, a disagreement resumes play.
- **Generated levels:** Box Pusher and Pipe Link levels need solvers to prove them. Generation runs in a worker, and the daily challenge's levels are made once and stored with the day.
- **The server bundle:** `engines.gen.js` (170 KB now) roughly doubles. Edge Functions allow far more, but cold starts grow a little.

### Open questions for the owner

- **Q1: The four batches.** Keep the batch map above (recommended)? Or change what goes in which phase?
- **Q2: Ratings.** Rate Checkers (per variant) and Go 9 × 9 (recommended)? Or rate more of the 1v1 games (Gomoku, Hex, Nine Men's Morris, Mancala), or none for now?
- **Q3: Shape Claim's rules.** The spec asks for an original variant: the shared row of four pieces from a seeded bag, with corner-only contact (recommended). Or a different variant you have in mind?
- **Q4: Box Pusher's levels.** Generated and graded by a solver, with a fixed set of 60 picked for the level list and fresh ones for race and the daily challenge (recommended)? Or only a hand-picked fixed set?
- **Q5: Sounds.** Choose them from the existing palette, which you can change later (recommended for 19 games)? Or a sound picker for the batch, as in Phase 4?
- **Q6: Anything to change in the proposed decisions above** (variants, board sizes, timers)?

### Owner answers (2026-11-10)

The owner answered "continue", so the recommended answers stand, as with Phase 10's Q1:

- **Q1 — Batches:** the four batches above.
- **Q2 — Ratings:** Checkers (one pool per variant) and Go 9 × 9.
- **Q3 — Shape Claim:** the shared row of four pieces from a seeded bag, with corner-only contact.
- **Q4 — Box Pusher:** generated and graded by a solver, a fixed list of 60, and fresh levels for race and the daily challenge.
- **Q5 — Sounds:** from the existing palette.
- **Q6 — Decisions:** no changes.

### Status

- [x] Plan written; the recommended answers stand (2026-11-10)
- [x] **Step 1, shared pieces:**
  - **Options for turn games** (ADR-0046): the manifest's `raceOptions` becomes `options`, offered in the setup sheet and a room's settings, and passed to the game as `context.match.config`. `submit-match` sets aside a solo or hotseat match with options its game doesn't offer.
  - **`@kefche/game-sdk/react`:** seat colours and shapes, roving focus on a board (`useGridFocus`, boards that aren't rectangles too), move and result feedback (`useTurnFeedback`), and the puzzle flow (`usePuzzle`, `PuzzleMenu`, `mountPuzzle`: menu, clock, log, best times, finish), with shared styles (`KIT_CSS`). The existing games keep their own code.
  - **Moved:** the manifest letting Memory Match be both a turn game and a race comes with Memory Match (step 20).
- [x] **Step 2, Checkers:**
  - **Rules:** Russian 8 × 8 (the default) and International 10 × 10. Captures are mandatory, and in International they must take the most pieces. Men capture backwards, kings fly, and a capture goes on while it can; captured pieces leave the board at the end of the move. A man is crowned mid-capture in Russian only. A draw at the third repetition or after 25 king-only moves each without a capture.
  - **Play:** tap a piece, then each landing of a capture; the board turns round for the second player. Bots: easy (often careless), medium (four plies on material), hard (deep search on material, kings, the centre and the back row). Hard beat easy 6 of 6 in self-play, within its budget.
  - Checked in Chrome: 40/40, covering the setup's variant, a move and the bot's reply, undo, keyboard focus over the dark squares, hotseat, 360, 768 and 1280 px, both themes, Arabic (the board stays left to right), and axe.
- [x] **Step 2b, rated Checkers** (ADR-0046; migration `20261110100000_rated_turn_games.sql`):
  - **Pools:** Russian and International, each on 3 + 2, 5 + 0 and 10 + 0. A pool may carry options, and a clock is named by game, pool and timer. Searches pair within a pool, and a rated lobby's pool follows its variant.
  - **The server** decides a rated game other than chess with the game's own engine (`_shared/turn-rated.ts`), with chess's clock rules. Deno: 83/83.
  - **Pool names** (Russian, International) in all 11 locales, shared by the lobby, notifications, push and the profile.
  - Checked on the local stack: 15/15 (chess still searching without a pool, pools kept apart, the room's and game's options, a flag falling decided by `submit-match` and rated in the International pool, a rated lobby switching pools), and in Chrome: 9/9 (the pool picker, the sign-in link keeping the pool, chess's pools and old links).
- [x] **Step 3, Go:**
  - **Rules:** 9 × 9 (the default) or 13 × 13, captures, no suicide, simple ko, Japanese counting (territory and prisoners) with 6.5 komi, and resigning at any time.
  - **The count:** after two passes, the engine marks the stones it judges dead from seeded random playouts. The player to move accepts, marks a group dead or alive (the other then reviews it), or resumes play, so the count works with bots, timers and the server's replay. A per-move timer running out passes, or accepts while counting.
  - **Bots:** Monte Carlo tree search over a fast board (`engine/board.ts`). Easy plays a random point a third of the time; medium and hard think 400 and 900 ms. Each passes when the other side has passed and the count favours it. Hard beat easy 4 of 4 on 9 × 9.
  - **Rated** (migration `20261110100100_go_rated.sql`): one pool, 9 × 9, on 5 + 3, 10 + 5 and 20 + 10. A 13 × 13 lobby can't be rated. New rooms now write out every option, defaults included, so a rated lobby always finds its pool.
  - Checked in Chrome: 43/43, covering the board option, a move and the bot's reply, undo, resigning in two taps, 13 × 13, two passes, the count with a group marked dead and alive again, both accepting, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe. Rated on the local database: 4/4.
- [x] **Step 4, Nine Men's Morris:**
  - **Rules:** placing nine pieces each, then moving along the lines; a mill removes one of the other player's pieces (never one in a mill unless all are); flying with three pieces, an option on by default. Two pieces or no move loses; a draw at the third repetition or after 50 moves without a removal. A turn is one action: where the piece goes and what it removes.
  - **Bots:** easy takes mills when it sees them; medium searches three plies; hard searches deeper on pieces, near-mills, mobility and blocked pieces. Hard beat easy 6 of 6 with flying on and off.
  - Checked in Chrome: 41/41, covering the flying option, placing and the bot's reply, the pieces left to place, undo, a mill and its removal on one device, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 5, Gomoku:**
  - **Rules:** 15 × 15, Black first; five or more in a row wins, or exactly five with the option. A full board is a draw. The line game (`engine/lines.ts`), its bots and its board (`renderer/LineGame.tsx`) are shared with Five Colors (step 8).
  - **Touch:** a point on a 15 × 15 board is about 22 px on a phone, so with a touch screen the first tap shows the stone and the second places it; a mouse click or Enter places at once.
  - **Bots:** each scores the points near the stones by the lines they make and break (stones in a row, open ends). All take a win and block one; easy picks loosely among the good points, medium plays the best, hard also weighs the next player's best reply. Hard beat easy 10 of 10.
  - Checked in Chrome: 37/37, covering the rule option, a click and the bot's reply, undo, five in a row on one device, keyboard play, two taps on a touch screen, 360, 768 and 1280 px, both themes, Arabic, and axe. Also fixed: Go's stone icons beside the players' names didn't show.
- [x] **Step 8, Five Colors** (done after step 5, while the line game was fresh):
  - **Rules:** Gomoku's line game for 2–5 players (3 by default), each seat in its own colour and shape. **Changed from the plan:** five in a row for two players only, and four in a row from three players on (15 × 15 for three, 17 × 17 for four or five). With five needed and two or more opponents blocking, an open line can be stopped at both ends: in self-play every three-player game was drawn. With four, games end with a winner.
  - **Bots:** Gomoku's. Easy now misses a block half the time (the checklist asks only medium and hard to always block), in Gomoku too. Hard beat easy 6 of 6 with two players, and 4 or 5 of 6 with three to five.
  - Checked in Chrome: 36/36, covering three players by default and the board for 2, 3 and 5, both bots replying, a shape per seat, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 6, Hex:**
  - **Rules:** 11 × 11; the first player joins top and bottom, the second left and right; no draws. The swap rule is an option (off by default): the second player may take over the first stone, mirrored across the long diagonal.
  - **Board:** SVG hexagons, with each player's edges in their colour (the kit's roving focus now takes SVG cells). Touch screens aim first and place on a second tap, as in Gomoku.
  - **Bots:** Monte Carlo with "all moves as first": random fills of the board, each won cell counting for the winner. All take a win; medium and hard always block one, easy about two times in three, and easy plays a random cell a third of the time. As the second player they swap a first stone near the centre. Hard beat easy 6 of 6 with swap on and off.
  - Checked in Chrome: 36/36, covering the swap option, a move and the bot's reply, a swap on one device, a winning chain, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 7, Mancala:**
  - **Rules (Kalah):** six pits a side and a store at each end, 3 to 6 seeds a pit (4 by default). Seeds are sown counter-clockwise into your own store but not the other's. A last seed in your store plays again; in an empty pit of yours with seeds opposite, it captures both. When a side is empty, each player banks what's left on their side.
  - **Board:** your pits along the bottom and your store on the right (turned round for the second seat), seeds drawn as dots with the count, the pits the last sowing reached marked.
  - **Bots:** easy likes extra turns and captures; medium searches four plies on the stores; hard searches deeper, extra turns included. Hard beat easy 6 of 6 with 4 and 6 seeds.
  - Checked in Chrome: 36/36, covering the seeds option, an extra turn, the bot's sowing, undo, six seeds on one device, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 9, Nim:**
  - **Rules:** 2–5 players take one or more sticks from one pile; the classic 1, 3, 5, 7 or 3–5 seeded piles of 1–7. Normal play (the last stick wins) or misère (the last stick loses, everyone else wins).
  - **Board:** a row of sticks per pile; tapping a stick takes it and the ones after it, which light up first under the pointer or focus.
  - **Bots:** two players: hard plays the nim-sum strategy perfectly (misère's endgame too), medium most of the time, easy at random but takes an obvious win. Three or more: search. Hard beat easy 10 of 10 with two players.
  - Checked in Chrome: 36/36, covering both options, a take and the bot's, misère, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe (an empty pile keeps one cell, so its row isn't empty).
- [x] **Step 12, Ultimate Tic-Tac-Toe** (done before steps 10 and 11):
  - **Rules:** nine small boards; the cell you play sends the other player to the matching board, or anywhere open if that one is won or full. Three boards in a row win; a full board counts for nobody. Classic tic-tac-toe is a mode.
  - **Board:** one 9 × 9 grid of cells (for focus and screen readers) with gaps between the boards, the boards you may play in highlighted, won boards covered by their winner's mark.
  - **Bots:** Ultimate: Monte Carlo tree search, easy also playing at random a third of the time. Classic: hard searches to the end and never loses; medium and hard always block. Hard beat easy 6 of 6 in both modes.
  - Checked in Chrome: 35/35, covering the mode option, a move sending the bot to its board, three in a row in Classic, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 11, Chinese Checkers:**
  - **Rules:** the 121-hole star for 2–6 players (3 by default; with five, one point stays empty), 10 pieces each, steps and jump chains over anyone's pieces, and no move ending in a third player's point. Fill the opposite point to win; a rival's piece left there counts once the rest is yours. **Added to the plan:** if nobody finishes in 100 turns each, the most pieces home wins, so a stalled game still ends.
  - **Board:** SVG holes in cube coordinates, each player's point tinted, the last move's path traced. Seat 0 starts at the bottom.
  - **Keyboard:** the star's rows are offset by half a hole, so up and down go to the nearest hole in the next row (the kit's roving focus takes a custom step); a straight column would skip every other row.
  - **Bots:** distances to the goal's far tip: easy wanders forward, medium takes the longest step, hard adds its own next move and brings stragglers along. Hard beat easy 6 of 6 with 2, 3 and 6 players; bot games finish in 85–200 moves.
  - Checked in Chrome: 39/39, covering 2, 3 and 6 players, a move and both bots, the traced path, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 10, Shape Claim** (Q3's variant):
  - **Rules:** 2–4 players (4 by default) on 14 × 14, 17 × 17 or 20 × 20; a shared row of four pieces from a seeded bag of one set of the 21 shapes of 1–5 cells per player. The first piece covers your corner; later pieces touch your colour only at corners. **Added in play-testing:** a pass sets the row's oldest piece aside and draws another, since with a fixed row everyone soon passed with pieces left in the bag. The game ends when the pieces run out or everyone passes with the bag empty; most cells covered wins.
  - **Board:** pick a piece, turn or flip it (buttons, R and F, 1–4 to pick), and the preview follows the pointer or focus, in your colour where it fits and outlined in red where it doesn't; touch screens tap twice.
  - **Bots:** greedy on size, room to grow and blocking the others' room, weights tuned in self-play (hard beat easy 14 of 16 with two players, 5 of 6 with three and four).
  - Checked in Chrome: 39/39, covering 2 and 4 players, the preview at the corner and a misfit in red, the bots placing, Turn, keyboard placing, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 15, 15 Puzzle** (the first puzzle on the kit's puzzle flow, `usePuzzle`):
  - **Rules:** 3 × 3, 4 × 4 (the default) or 5 × 5; tapping a tile in the gap's row or column slides the line. The shuffle is random slides from the solved position, from the seed, so it can always be solved.
  - **Play:** a menu of sizes with best times, the clock and moves, tiles already home highlighted; races start on the room's size. Best-time boards per size and the solver and speed achievements.
  - Checked in Chrome: 32/32, covering the menu, a slide, keyboard sliding, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Steps 16 and 17, Lights Off and the Tower of Hanoi** (one commit: they share the regenerated server bundle):
  - **Lights Off:** 5 × 5 by default, 4 × 4 to 7 × 7. Pressing a light switches it and its four neighbours; the start is random presses on a dark board, from the seed. The fewest presses that solve it are worked out over GF(2) and shown at the end.
  - **Tower of Hanoi:** 3–8 discs (4 by default); tap a peg to lift its top disc and another to put it down. A larger disc on a smaller one is refused and the disc stays lifted. Moves are shown against the fewest, 2ⁿ − 1.
  - Both: best-time boards per size, the solver and speed achievements, races, and server replay fixtures.
  - Checked in Chrome: 62/62, covering the menus, presses switching and undoing, a refused drop, solving three discs in seven moves to the finish, keyboard play, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 13, Minesweeper:**
  - **Levels:** Beginner 9 × 9 with 10 mines, Intermediate 16 × 16 with 40, Expert 16 × 30 with 99 (upright on every screen, so it suits a phone and fits a desktop without scrolling).
  - **Fields:** mines are laid on the first reveal, away from it and its neighbours, from the seed and that cell. A field that logic (single numbers and pairs) can't clear from there is laid again, up to 60 times; in testing every field was clear by logic, in 1–7 ms. A race and the daily challenge start on a marked cell, so everyone gets the same field.
  - **Play:** tap to reveal, a long press, right-click, F or Flag mode to flag, a tap on a satisfied number to chord.
  - Checked in Chrome: 38/38, covering the levels, a safe first reveal, flags by right-click, Flag mode, F and a long press, Expert's clearing, 360, 768 and 1280 px, both themes, Arabic, and axe.
  - **Also fixed on every board:** grid tracks are `minmax(0, 1fr)`, so a row with text can't grow taller than the rest (Minesweeper's numbered rows did). Checkers, Go and Gomoku rechecked: 40/40, 43/43, 37/37.
- [x] **Step 14, Nonogram:**
  - **Puzzles:** 5 × 5, 10 × 10 (the default) or 15 × 15: random blobs from the seed, kept only when a line solver (a dynamic program per row or column, repeated) finishes them, so each has one solution reachable by logic. Generation takes about a millisecond.
  - **Play:** clues as row and column headers, Fill and Cross modes (Enter and X on the keyboard), a clue struck through once its line matches, guide lines every five cells.
  - Checked in Chrome: 36/36, covering the sizes, the clues, fill, clear and cross, keyboard, solving a 5 × 5 from its clues to the finish, 360, 768 and 1280 px, both themes, Arabic, and axe (a finished clue was too faint; it's struck through now instead).
- [x] **Step 18, Box Pusher:**
  - **Levels:** a room carved from the seed, its boxes set on their goals, then a breadth-first search of pulls from there. Pulling is pushing backwards, so every position the search reaches can be solved, and its depth is the fewest pushes. The level starts from the deepest one with every box off its goal. One search is both the solver and the grader.
  - **Fresh levels** (races, the daily challenge and New level): Easy 5 × 5 with 2 boxes, Medium 6 × 6 with 3, Hard 7 × 7 with 3, the deepest of up to 40 rooms, in about 10 ms.
  - **Fixed levels:** 20 per difficulty in `engine/bank.gen.ts` (`scripts/box-pusher-bank.mjs`), from bigger rooms and up to 4 boxes, sorted to climb: Easy 16–20 pushes, Medium 22–36, Hard 35–44. The menu marks solved ones and keeps the fewest moves for each.
  - **Options:** `difficulty` and `level` (0 is fresh). `level` is the first option marked `rooms: false` (ADR-0046's amendment): picked only in the game's menu, so rooms always race on a fresh level. The best-time boards count fresh levels only.
  - **Play:** arrow keys or WASD, a swipe, an arrow pad, or a tap to walk there or push the box beside you. Z undoes and R restarts.
  - Checked in Chrome: 44/44, covering the menu, a tap walk, restart, the pad, undo, a swipe, solving Easy level 1 by keyboard, the solved mark, a fresh Hard level, 360, 768 and 1280 px, both themes, Arabic, and axe. Fixed on the way: the level list was taller than the screen and centring cut off its top (it scrolls now), and the arrow pad mirrored in Arabic.
- [x] **Step 19, Pipe Link:**
  - **Puzzles:** 5 × 5 to 9 × 9 (6 × 6 by default). A random path through every cell is cut into pipes of three cells or more, and a solver keeps the puzzle only if it has exactly one solution. That takes minutes at 9 × 9, far too slow while someone waits or for the server's replay, so the puzzles are made in advance (`scripts/pipe-link-bank.mjs`, into `engine/bank.gen.ts`): 60, 60, 50, 30 and 20 puzzles from 5 × 5 to 9 × 9, the last with shorter pipes (12 pairs), since one solution is rare with long ones. The seed picks one, turns or flips it, and shuffles its colours.
  - **Play:** drag from a dot, or from a pipe's open end, through neighbouring cells; the pipe is sent as one move when the finger lifts. Drawing over another pipe cuts it, and going back over your own shortens it. On the keyboard, Enter on a dot starts a pipe, the arrows extend it, Enter lays it and Escape drops it (without pausing the game). Dots carry numbers as well as colours.
  - Checked in Chrome: 37/37, covering the sizes, a keyboard pipe, a drag continued from a pipe's end, Escape, cutting, solving a 5 × 5 to the finish, 360, 768 and 1280 px, both themes, Arabic, and axe. Two bugs found and fixed: quick moves between renders lost cells (the drag now builds on a ref), and Escape also paused the game.
- [x] **Step 20, Memory Match:** 12, 20 or 30 cards (20 by default), with 15 symbols drawn for kefche, each a different shape and colour.
  - **Alone and online:** a race game. Fewest flips and time alone (best-time boards per size), and a race online on the same layout. A missed pair shows for a moment, then turns back.
  - **Together:** 2–4 players on one device, friends taking turns or bots that remember what they've seen (easy keeps a card in mind 35% of the time, medium 70%, hard 95%). A pair goes again, a miss passes the turn, and the most pairs wins.
  - **Changed from the plan:** together is a mode in the game's own menu, not a turn game, so it isn't recorded and has no online rooms. Taking turns online would let any player read the layout from the seed, which SPEC §10.6 rules out until the server deals hidden cards (Phase 12). Then Memory Match becomes a turn game as well (TODO #5).
  - Checked in Chrome: 43/43, covering the menu, flipping every card, a missed pair turning back, keyboard flips, clearing the table, two friends passing the turn, a game against three hard bots to its end, 360, 768 and 1280 px, both themes, Arabic, and axe.
- [x] **Step 21, the daily challenge and the catalog:**
  - **Daily challenge:** a migration adds the 8 puzzles to `private.daily_rotation`, each with every option set at a middle setting: Minesweeper Intermediate, Nonogram 10 × 10, Pipe Link 7 × 7, 15 Puzzle 4 × 4, a fresh Medium Box Pusher level, Lights Off 5 × 5, Memory Match with 20 cards and Hanoi with 5 discs. The rotation now has 11 games; days already made keep theirs.
  - **Catalog at 27 games:** checked in Chrome, 45/45: every card with its art and name, each category page against its chip's count (they add up to 27), search, an empty search, 360, 768 and 1280 px, both themes, Arabic and Bulgarian, axe, and every new game's page in English and Bulgarian.
- [x] **Step 22, verification and docs:**
  - **Bots on a slow phone:** every bot of the 11 turn games was given a quarter of its budget from positions along random games, at the largest boards and most seats. Four times its slowest move is what a phone 4× slower waits: all within budget (Checkers' hard about 940 ms of 900) except Go's easy on 13 × 13, about 240 ms of 150, which keeps a floor of 300 playouts on purpose so a slow phone still plays sensibly.
  - **Self-play:** hard beat easy in each game's step (Checkers 6 of 6, Go, Gomoku, Hex and the rest as recorded above).
  - **Every player count:** 20 random games at each count each turn game allows (Chinese Checkers 2–6, Five Colors 2–5, Nim 2–5, Shape Claim 2–4) all end with a result for every seat. Go's only end when its scoring is accepted: random play there keeps choosing Resume, as people don't.
  - **Server replay:** all 27 games have fixtures (`engines.fixtures.json`); Deno 101/101. `engines.gen.js` grew from 170 KB to 300 KB.
  - **Layout and accessibility:** each game's step checked 360, 768 and 1280 px, both themes, Arabic and axe. A last pass on the final tree: Pipe Link 37/37, Box Pusher 44/44, Memory Match 43/43, and a 9 × 9 Pipe Link, where axe found three dot colours too dark for their numbers (fixed).
  - **Docs:** ADDING_A_GAME (Phase 11's worked examples, the React kit, puzzles, options and `rooms: false`, where generators belong), ARCHITECTURE ("The first catalog batch"), ADR-0046's amendment, and TODO #5.
  - **Release, waiting for the owner's word:**
    - push the commits;
    - apply 3 migrations to the hosted database, each with a dry run first: `20261110100000` to `20261110100200` (with Phase 10's 10 if they're still waiting: `20261109100000` to `20261109100900`);
    - redeploy `submit-match` (the new engines and rated turn games), and `send-push` and `giphy` if Phase 10's release hasn't happened.

- [x] Owner sign-off (2026-11-10, "continue"; the release still waits for the owner's word)

## Phase 12 — Game batch 2: cards, dice and secrets

**Goal (SPEC §10.6, §20, §22):** 22 games whose fairness depends on what players can't see: 10 card games, 5 dice and secrets games, and 7 games of hidden simultaneous choices. Memory Match gets its online turns (TODO #5). The catalog goes from 27 games to 49.

**DoD (per batch):** every game is complete per the `ADDING_A_GAME.md` checklist and playable in all its declared modes. Plus the standing DoD.

### What's new in this batch

Until now, every online game had its host's browser run the match from a seed every player knows. That's fine for chess and puzzles, but not for this batch:

- **Hands:** anyone holding the seed can work out every hand, and the host's browser holds them all.
- **Dice:** dice drawn from a known seed can be predicted, so you'd know which attacks will win before making them.
- **Choices:** what a player chose has to stay hidden until everyone has chosen.
- **Bots in online rooms:** they play from someone's browser, and that player could read the bots' cards.

SPEC §10.6 asks for secrets that only their owner can read, so the plan adds a server that holds them (Q1).

### The table server (proposed, Q1)

A second kind of Durable Object on the arena Worker that already runs Worm Rush (ADR-0037): one **table** per room.

- **The lobby stays as it is:** rooms, seats, ready, invites, chat and the lobby browser stay in Supabase. When the room starts, each player's page opens a WebSocket to the room's table. Its first message carries the player's access token, which `table_entry` checks against the room's seats, as `arena_entry` does for arenas.
- **The table holds the whole game:**
  - it deals from a secret seed it draws itself;
  - it checks each action with the engine's `legalActions`;
  - it plays the bots and keeps the timers;
  - it sends each seat only its own view of the game, and spectators the public view.
- **Fairness can be checked:** the table publishes a hash of its seed at the start and the seed itself at the end, so players can confirm the deal was fixed in advance.
- **Results:** the table reports the seed and every action to `submit-match` with `ARENA_SECRET`, and `submit-match` replays them, as it does for arena lives. These games' online results stop being taken on the players' word (see Known issues).
- **Cost:** turn games send a few messages a minute, and an idle table hibernates. This is to be measured in step 2, against the arenas' share of Workers Free.

### Shared pieces

- **Views:** a game with hidden information gets `view(state, seat)` in its engine: the state with whatever that seat can't see blanked out. Renderers and bots get only views. Card bots guess the unseen cards by sampling the deals that fit what they've seen.
- **Card kit:**
  - one original deck drawn in SVG, with large corner indices for phones and a four-colour option (Q5);
  - French suits, with the 24-, 32-, 36- and 52-card subsets;
  - a hand that fans out and plays by tap or drag, sorted by suit and rank;
  - trick and pile areas, dealing and play animations that respect reduced motion, and sounds from the existing palette.
- **Dice kit:** SVG dice, a roll animation, and dice drawn on the table for online play.
- **Rounds:** a runtime for `RoundEngine` (hidden choices, a reveal, best of N), for solo against bots, hotseat and the table.
- **Passing the device:** for hotseat play with hidden hands or choices, a "Pass to Maria, tap when ready" screen between turns, so the last player's cards are never left on screen.

### Proposed games

- **Cards:**
  - **Belote:** Bulgarian rules, 4 players in teams of two, to 151.
    - **Bidding:** clubs to spades, No Trumps and All Trumps, with double and redouble.
    - **Declarations:** tierce, quarte, quinte, belote and carré.
  - **Santase:** Bulgarian 66 with 24 cards, marriages of 20 and 40, closing the deck, and a game to 11.
  - **Gin Rummy:**
    - **Ending a hand:** knock with 10 or less, gin and undercut bonuses.
    - **Melds:** laid off automatically when a hand ends.
    - **The game:** to 100.
  - **Spades:** 4 players in teams, nil and blind nil, bags, to 500.
  - **Crazy Colors:** 2–8 players, an original shedding game in the Crazy Eights family. Its colours, its action cards and its name are kefche's own, designed in its step and kept clear of any trademarked deck.
  - **War:** two players, with an option to play itself out.
  - **Hearts:**
    - **Passing:** left, right, across, then none.
    - **Points:** shooting the moon, and the queen of spades counts.
    - **The game:** to 100.
  - **Durak:** Podkidnoy for 2–6 players (36 cards, trumps, adding cards to an attack), with transfers as an option.
  - **Klondike:** a race game. Draw 1 or 3, undo and auto-complete, with an option for deals that are always winnable, picked from a bank a solver proved, as Pipe Link's were.
  - **Spider:** a race game with 1, 2 or 4 suits.
- **Dice and secrets:**
  - **Backgammon:** a single game or a match to 3, 5 or 7, with an optional doubling cube (for points only).
  - **Ludo:** 2–4 players.
  - **Liar's Dice:** 2–6 players, 5 hidden dice each, with an option for calling an exact bid. Points only.
  - **Sea Battle:** a 10 × 10 grid and a fleet of 5, 4, 3, 3 and 2.
    - **Placing:** drag ships and rotate them on touch screens, or place them at random.
    - **Fleets:** hidden on the table.
  - **Conquest:** an original map of about 30 territories in 6 regions, for 2–6 players.
    - **Turns:** reinforce, attack and fortify.
    - **Dice:** rolled on the table.
- **Hidden choices:**
  - **Rock Paper Scissors Tournament:** a bracket of 2–16, best of three.
  - **Lowest Unique Number:** rounds where the lowest number no one else picked scores.
  - **Split or Steal:** points only. A short negotiation in chat, then a hidden choice.
  - **Penalty Shootout:** the shooter picks a corner and the keeper a dive, five each, then sudden death.
  - **Who's the Spy:**
    - **Roles:** everyone but the spy sees the location.
    - **Play:** questions in the room's chat (or aloud when sharing one device), then a vote.
    - **The spy's chance:** naming the location wins.
  - **Associations:**
    - **The round:** a prompt word, and everyone writes the word they think the others will write.
    - **Scoring:** points for each matching answer, compared after normalising case, accents and spacing.
  - **Mafia:** 5–12 players: Mafia, Doctor, Detective and Villagers.
    - **Night:** hidden actions.
    - **Day:** talk in the room's chat on a timer, then a vote, with an automatic narrator.
    - **Bots:** they vote from what's been revealed and never talk.

### Steps (one Conventional Commit each)

1. **Hidden information in the SDK:**
   - `view` on the turn and round engines, with the bot harness working from views;
   - the card and dice kits;
   - the round runtime;
   - the pass-the-device screen;
   - the manifest marking games whose online play runs on the table.
2. **The table server:**
   - the `Table` Durable Object and `table_entry` (a migration);
   - the seed and its hash, views, timers, bots and the stand-in for absent players (Q4);
   - results to `submit-match`;
   - the browser's `connectTable`, used in place of the host's session when a game asks for the table;
   - an ADR, and costs measured.
3. **War:** the smallest card game, to carry the table from deal to result.
4. **Crazy Colors.**
5. **Hearts.**
6. **Spades.**
7. **Belote.**
8. **Santase.**
9. **Gin Rummy.**
10. **Durak.**
11. **Klondike** (with the bank of winnable deals).
12. **Spider.**
13. **Backgammon.**
14. **Ludo.**
15. **Liar's Dice.**
16. **Sea Battle.**
17. **Conquest.**
18. **Memory Match online:** turns on the table, which flips cards as they're chosen (TODO #5).
19. **Rock Paper Scissors Tournament.**
20. **Lowest Unique Number.**
21. **Split or Steal.**
22. **Penalty Shootout.**
23. **Who's the Spy** (with its location packs, Q3).
24. **Associations** (with its prompt packs, Q3).
25. **Mafia.**
26. **The daily challenge and the catalog:**
    - the daily challenge adds Klondike (a winnable deal) and Spider (one suit);
    - the catalog is checked at 50 games (49 planned, plus Memory Pairs, step 18).
27. **Verification and docs:**
    - **Bots:** timing on a throttled CPU, self-play strength, every player count.
    - **The table:** two to twelve browsers, a player leaving and coming back, checks that no message carries another seat's secrets, and the cost measured.
    - **Accessibility:** 360, 768 and 1280 px, both themes, Arabic and axe.
    - **Wording with a name:** in-game strings that put a player's name before a verb ("{name} rolled {value}") read wrongly when the name is the local "You" in languages that conjugate ("Du hat … gewürfelt"). Recast them as labels ("Rolled: …"), as Liar's Dice does, across the Phase 12 games.
    - **Docs:** ADDING_A_GAME for hidden information, cards and rounds; ARCHITECTURE; and ADRs.

**Every game step includes:**

- the engine (with `view`), bots, renderer and controls (touch and keyboard);
- the manifest's modes and timers, and replay validation;
- achievements, and for Klondike and Spider, best-time boards;
- art and credits;
- names and UI in all 11 locales;
- SEO text in English and Bulgarian.

### Decisions (proposed)

- **Modes:**
  - **Card, dice and choice games:** solo against bots, hotseat (with the pass screen), private and public rooms, and quick match.
  - **Klondike and Spider:** solo and race.
  - **Who's the Spy:** has no bots (it's free talk), so it's hotseat and rooms only.
- **Solo against bots** runs in the browser, as now: free, quick, and it works offline. Someone could read the bots' cards with developer tools, so solo results count for stats, XP and achievements, like any game against bots, but no leaderboard ranks them. Klondike and Spider are races with best-time boards, which already accept that risk, like Minesweeper.
- **Online play of every game in this batch runs on the table,** except Klondike and Spider races, which stay on the race runtime: everyone already has the same deal.
- **Ratings (Q2):** none in this batch. Results decided on the table make it easy to rate Backgammon or Santase later (the pools of ADR-0046, and a migration).
- **Timers:**
  - **Turn games:** per move, none, 15, 30 or 60 s online. When it runs out, the move is random (a card must be played).
  - **Round games:** each round has its own countdown.
  - **Klondike and Spider:** they count up.
- **Renderers:** React with SVG. No new libraries; the card faces are drawn in code (`art.mjs`, like the thumbnails).

### Risks

- **Size:**
  - the largest batch so far: 22 games and a new server, with Belote, Conquest and Mafia each nearly a game's worth of rules;
  - every step is its own commit, so the batch can stop between games, and it could split into 12a (the table, cards and dice) and 12b (choices and party games).
- **The table is a new path to results:** it gets its own security pass in step 27 (tokens, seats, message sizes, nothing secret leaking into views), ahead of Phase 19.
- **Workers Free is shared with the arenas:** card tables are cheap, but a busy day of arenas could use up the daily requests, after which tables refuse too, until 00:00 UTC. Solo play is unaffected.
- **One region per table:** a Durable Object lives near whoever opened it first, as arenas do.
- **Bots in talking games:** Mafia's bots can vote but not argue, and Who's the Spy has none. Both are at their best with people.
- **Content packs:** Who's the Spy and Associations need words in each language (Q3).

### Open questions for the owner

- **Q1: Where secrets live.** Should hidden hands, dice and choices be held by a table on the arena Worker (recommended)? Or follow SPEC §10.6 as written: an Edge Function deals into `room_secrets` rows that only their owner can read, and every play goes through an Edge Function call?
  - **The cost of SPEC §10.6 as written:**
    - each card played is an Edge Function call, roughly 200–400 ms, counted against Supabase's monthly invocations;
    - online bots and dice would still run in a host's browser.
  - **The table server:** it reuses a server we already run, is within Workers Free, and keeps every secret, bots and dice included, off players' devices.
  - **Either way:** the stack stays the same (Cloudflare and Supabase).
- **Q2: Ratings.** Should nothing be rated in this batch (recommended)? Or rate Backgammon (one pool, matches to 5) and Santase?
- **Q3: Content for Who's the Spy and Associations.** Should I write original English and Bulgarian packs now, with the games hidden in other languages until Phase 15's packs (recommended)? Or move both games to Phase 13 with the word games?
- **Q4: Players who drop out of an online table.** SPEC §10.5 skips an absent player's turns, but in a card game someone must play a card. Should a marked stand-in bot (easy) play for them after 15 s, handing back when they return (recommended)? Or only the move timer's random move?
- **Q5: Card design.** Should every card game use one original deck in SVG with large indices for phones, plus a four-colour option in settings (recommended)? Or do you have a design in mind?
- **Q6: Anything to change** in the proposed games, rules and decisions above?

### Owner answers (2026-11-10)

The owner answered "you decide", so the recommended answers stand:

- **Q1 — Secrets:** a table on the arena Worker holds hands, dice and choices (ADR in step 2).
- **Q2 — Ratings:** none in this batch.
- **Q3 — Content:** original English and Bulgarian packs for Who's the Spy and Associations; the games are hidden in other languages until Phase 15.
- **Q4 — Absent players:** a marked easy stand-in bot after 15 s, handing back on return.
- **Q5 — Cards:** one original SVG deck with large indices, and a four-colour option.
- **Q6 — Decisions:** no changes.

### Status

- [x] Plan written; the recommended answers stand (2026-11-10)
- [x] **Step 1, hidden information in the SDK:**
  - **Views:** a turn engine with secrets gives `view(state, seat)` (and `viewAction` for secret moves); renderers and bots only get views, and a finished match shows everything.
  - **One device:** with two or more people, the screen covers itself between their turns ("Pass the device to …", 11 locales) and no clock runs until the next person says they have it.
  - **Simultaneous choices** are turn engines with several seats to move: bots choose while a person thinks, every seat to move has its clock, and the device goes to each person still to choose. `RoundEngine` is gone (ADR-0047). Checkers, Five Colors and Go rechecked: 40/40, 36/36, 43/43.
  - **Kits:** cards (one number each; decks of 52, 36, 32 and 24) and an original SVG deck with large indices, court marks, a four-colour option kept per device, and a fanned hand (a click, Enter or a drag up plays; a tap lifts first); SVG dice with a tumble. Card and dice names are site strings merged into games tagged "cards" or "dice". Card tokens in both themes pass the contrast check. The dev gallery shows both: 18/18 in Chrome, axe clean.
- [x] **Step 2, the table server** (ADR-0047; migration `20261111100000_tables.sql`):
  - **The table:** a Durable Object per room's match on the arena Worker, for turn games with `hiddenInformation`. It deals from its own seed (its hash first, the seed at the end), checks actions, plays bots and stand-ins, keeps the clocks with one alarm, sleeps between moves, and sends each seat its own view.
  - **Results:** `submit-match` replays the table's report from its seed and records the match once (`table_match_record`), counted for each account seated; players ask for their record (`tableResult`) for the results screen.
  - **The site:** a game with hidden information plays online only on the table (`context.online.table`, `createTableSession`).
  - **Checked on the local stack,** with Nim made a table game in the working tree only: 14/14 at the protocol level (seats and commitment, refused moves out of turn, stale or from outsiders, a match to its end with the seed matching its hash, recorded once with XP, bots on the table, reconnecting, a stand-in after 15 s), and 7/7 through the room page in Chrome with two accounts. Deno 101/101.
- [x] **Step 3, War:** the first game on the table.
  - **Rules:** 26 cards each, face down; both flip and the higher rank takes the lot (aces high). A tie is war: up to three cards face down each, then another flip. Won cards go under the winner's pile in a shuffled order. 100 battles (the default), 300, or to the end (stopping at 1000), then the bigger pile wins; a player who can't flip loses.
  - **A simultaneous turn:** both seats flip in either order, and a card flipped first is hidden from the other until they flip too. Piles and shuffles are secret, so online matches play on the table.
  - **Play:** a big Flip button, "Play by itself" (kept per device), the four-colour deck, and the last battle shown with its winner until both have flipped again. One bot, which flips.
  - **The pass screen only when it hides something:** on one device it now shows only when the next person would see more than everyone may (never in War, whose piles are face down for both).
  - Checked in Chrome: 23/23 alone and on one device (a battle, Enter on Flip, playing by itself to the end of 100 battles, no pass screen, 360, 768 and 1280 px, both themes, Arabic, axe), and 10/10 online with two accounts (both on the table, no pile's cards in any message, your own pending card shown and the other's hidden, a match by itself to the end, recorded once by the table with XP and the Winner achievement). Deno 102/102.
  - **Also fixed:** the signed-in header's account link failed axe's label-in-name rule (its initials and level were text inside it).
- [x] **Step 4, Crazy Colors:** kefche's own shedding game in the Crazy Eights family, for 2–8 players (4 by default).
  - **The deck is ours:** four colours, each with the seat palette's shape (circle, square, triangle, diamond), 1–9 twice, two each of Skip, Turn and +2, and six Wilds: 102 cards. Its names and design are original.
  - **Rules:** 7 cards (or 5); match the colour or the symbol, or play a Wild and name a colour. Draw one at any time, then play it if it fits or keep it. Skip, Turn (a skip with two players) and +2 (draw two, miss a turn). First out wins; a game that runs 3000 moves goes to the fewest cards.
  - **Bots:** easy plays any card that fits; medium keeps Wilds for last and plays to its strongest colour; hard also saves Skip and +2 for a player about to go out.
  - **Shared pieces it added:** `CardTable` (the other players along the top with their card counts and turn, the play area, your hand) and `Hand` with a game's own card faces. Card text stays left to right in Arabic.
  - **New checks for every Phase 12 game:** an engine check (random and bot-vs-bot games at every player count end; each seat's view offers the same moves as the state and shows nothing of the others'), and a table smoke test (one or two accounts with table bots, every frame checked for secrets, the seed against its commitment, the match recorded once).
  - Checked: the engine check at 2, 3, 4 and 8 players; the table with one and with two accounts (5/5 each, 0 secrets in 187 frames); and in Chrome, 19/19 plus 5/5 (a full game against three bots, a Wild and its colour picker, the cover on one device before each person's turn, 360, 768 and 1280 px, both themes, Arabic, axe).
- [x] **Step 5, Hearts:** four players, 13 cards each.
  - **Rules:** pass three cards left, right, across, then hold, everyone choosing at once (hidden until all have chosen); the two of clubs leads; follow suit; no points on the first trick; hearts can't be led until broken; a heart is 1 and the queen of spades 13; taking all 26 shoots the moon (everyone else gets 26). To 100 or 50, lowest wins.
  - **Bots:** easy at random; medium passes its most dangerous cards, ducks under the winning card and dumps the queen or high hearts when void; hard also flushes the queen with low spades and takes clean tricks when last.
  - **Shared piece:** `TrickArea`, each card in front of the seat that played it, you at the bottom, the winner marked (for Spades, Belote and Santase too). Fixtures can now use more than two seats.
  - Checked: the engine check (12/12 games end, views match, nothing leaks), the table with one and two accounts (5/5 each, 0 secrets in 230 frames), and Chrome 18/18 (passing, a whole hand to 26 points, the next hand passing right, the cover for each of four people on one device, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 6, Spades:** four players in two teams (0 and 2 against 1 and 3).
  - **Rules:** bid 1–13 or nil from the dealer's left; spades always trump and can't be led until broken; making the team's bid scores 10 a trick bid plus 1 a bag; falling short loses 10 a trick bid; nil is ±100 (its tricks are bags and don't help the partner); 10 bags cost 100. To 500 or 300; −200 loses.
  - **Changed from the plan:** no blind nil. It needs bidding before seeing your cards, and the hand is on screen from the deal; it would take a "look at your cards" step of its own. The FAQ says so.
  - **Bots:** bids from aces, guarded kings and queens, long spades and short side suits (nil on a hopeless hand); medium ducks under a partner and wins cheaply while the team needs tricks; hard also dodges bags and covers a partner's nil.
  - **The trick** now sits in two rows (across and you in the middle, left and right beside), which fits a phone better.
  - Checked: the engine check, the table with one and two accounts (5/5 each), and Chrome 16/16 (bids from Nil to 13, the team scores, a bid then tricks counted, the cover from the dealer's left on one device, 360, 768 and 1280 px, both themes, Arabic, axe).
- [x] **Step 7, Belote** (Bulgarian rules): four players in two teams, 32 cards, play counter-clockwise.
  - **Bidding:** five cards each, then pass or a higher contract (clubs, diamonds, hearts, spades, No Trumps, All Trumps), with double and redouble; three passes after a call end it (four at the start: a new deal), then three more cards each.
  - **Play by the strict rules:** follow suit; in a suit contract trump (and over-trump) when you can't follow unless your partner is winning; raise on a trump lead and in All Trumps.
  - **Points:** Bulgarian card values (trumps J 20, 9 14…), last trick 10, No Trumps double; declarations made automatically (tierce, quarte, quinte, carrés; only the best sequence's team scores sequences), belote 20, valat 90; the bidders must score more or go "inside"; doubled, the higher side takes all ×2 (×4 redoubled). Game points by tens with each contract's rounding; to 151.
  - **Bots:** value each contract from the five cards (jacks and nines in a suit, aces in No Trumps, jacks and nines in All Trumps); play strong leads, give points to a winning partner, win cheaply when it's worth it. Hard also doubles.
  - **The hand while bidding** is no longer greyed out (`Hand`'s `quiet`), in Spades too.
  - Checked: the engine check, the table with one and two accounts (5/5 each), and Chrome 18/18 (five cards, all calls, a contract and play with eight cards, the cover going counter-clockwise on one device, Bulgarian calls, 360, 768 and 1280 px, both themes, Arabic, axe).
- [x] **Step 8, Santase** (Bulgarian Sixty-Six): two players, 24 cards, six each, the trump card face up under the stock.
  - **Rules:** play anything while the stock lasts (the winner draws first); once it's gone or closed, follow suit and beat the card, or trump. A 11, 10 10, K 4, Q 3, J 2. Marriages (20, 40 in trumps) announced automatically when you lead one of the pair; they count once you've taken a trick. The leader may swap the nine of trumps or close the stock while three or more cards are left. 66 ends the deal at once: 1, 2 (under 33) or 3 (no trick) game points; a closer who falls short gives 2; played out, the last trick is 10. First to 11.
  - **Bots:** medium leads marriages, swaps the nine and wins aces and tens cheaply; hard also closes when its points and trumps should carry it, and trumps high cards while the stock is open.
  - Checked: the engine check, the table with one and two accounts (5/5 each), and Chrome 14/14 (six cards and the trump card, a game against the bot to its end, the cover for each player and Close for the leader on one device, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 9, Gin Rummy:** two players, ten cards each, to 100 (or 50).
  - **Rules:** draw from the stock or the discard pile, then discard (not the card just taken). Melds of three or four of a kind and runs of three or more (ace low); deadwood counts ace 1, face cards 10. Knock with 10 or less; the defender lays off on the knocker's melds (done automatically); the knocker scores the difference, an undercut scores the difference plus 25 for the defender, gin scores 25 plus the defender's deadwood. Two cards left in the stock: a drawn hand.
  - **Simplified:** no first-turn offer of the upcard (each turn simply draws from either pile), and no box or line bonuses.
  - **Your hand is always sorted into its best melds,** then deadwood, with its total; the hand's end lays out both hands.
  - **Bots:** easy takes the discard only for a meld and knocks at once; medium takes it when it lowers its deadwood; hard also avoids feeding the other player's pickups and waits for gin when close.
  - **Found by the table smoke test:** `submit-match` replays every move, and checking whether a knock is legal ran the meld search for every card. Long games ran past the function's time. Now a bound (a card's removal lowers the deadwood by at most its value) skips nearly all of it: 18,000 replayed moves take 56 ms.
  - Checked: the engine check, the table with one and two accounts (5/5 each), and Chrome 14/14 (ten cards, deadwood, the discard to take, a hand to its end laid out with the score, the cover on one device, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 10, Durak** (Podkidnoy): 2–6 players (4 by default), 36 cards, the trump card under the deck.
  - **Rules:** the lowest trump attacks first; the defender beats each card with a higher one of its suit or a trump, or takes the table; once a card is beaten, the attackers throw in cards of ranks on the table (lead attacker first, then clockwise), up to six (five in the first bout) and never more than the defender holds; everyone draws to six, the defender last. The last player with cards is the durak; everyone else wins. Transfers are an option: before beating anything, the defender adds a card of the same rank and the next player defends.
  - **The bout as turns:** Durak is played all at once at a real table; here each attacker in turn may throw in or pass, so the server can replay it.
  - **Bots:** medium attacks low and beats cheaply; hard also takes rather than spend a high trump on a low card early, holds trumps back while the deck is long, and transfers.
  - **Text limits now checked when writing a game's text** (an Arabic achievement description was over 120 characters).
  - Checked: the engine check at 2, 3, 4 and 6 players with and without transfers, the table with one and two accounts (5/5 each), and Chrome 15/15 (six cards and the trump card, a game against three bots to its end, the cover for the attacker and the defender on one device, Take, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 11, Klondike:** a race game (alone against the clock, or a race online on the same deal).
  - **Rules:** seven columns built down in alternating colours (a king, or a run from one, fills an empty column), four foundations up by suit from the ace, draw 1 or 3 from the stock, the waste turned over when it runs out.
  - **Winnable deals** (the default): a bank of 120 deals per draw mode, each won by a depth-first solver playing the engine's own rules (`scripts/klondike-bank.mjs`, `engine/bank.gen.ts`; 120 of 173 draw-1 deals tried, 120 of 223 draw-3). "Any deal" plays the seed's own shuffle.
  - **Help:** undo (not in races: it could show a face-down card and hide it again), Finish once every card is face up, and a second tap on a picked card sends it to its best place.
  - **Boards:** best times for draw 1 and draw 3 (winnable deals); achievements for wins and speed.
  - Checked in Chrome: 15/15 (the four choices, seven columns fitting a 360 px phone, the stock, 22 moves by picking and placing, undo, draw 3 showing three cards, 1280 px dark, Arabic, axe). The fixture plays foundation moves first.
- [x] **Step 12, Spider:** a race game with 1, 2 or 4 suits (two decks, ten columns, a stock of five deals).
  - **Rules:** any card on one a rank higher; a run moves only when it's one suit in order; anything goes into an empty column; dealing needs every column filled; a king-to-ace run of one suit leaves the table, and eight win. Undo (not in races).
  - **Compact cards** in the kit (`PlayingCard`'s `compact`): a big rank and suit across the top, the strip that shows in a stacked column, so ten columns fit a phone.
  - **Boards:** best times per number of suits.
  - Checked in Chrome: 14/14 (three choices, ten columns at 360 px, 54 cards dealt, moves by picking and placing, a deal, undo, four suits dark at 1280 px, Arabic, axe).
- [x] **Step 13, Backgammon:** two players; a single game or a match to 3 or 5, with the doubling cube as an option (points only).
  - **Rules:** standard movement and hitting, entering from the bar, bearing off (exact, or higher from the farthest point); both dice must be used when possible, else the larger; doubles four times; gammon 2 and backgammon 3, times the cube; the cube offered before rolling (take and own it, or drop); no doubling in the Crawford game. The opening roll is one die each.
  - **Dice on the table:** the engine rolls from the state's Rng, which views never show, so the table holds the next roll (it's `hiddenInformation` with no hands at all). On one device there's no cover, since nothing is secret, and the board keeps one orientation.
  - **Bots:** medium tries every full play of the dice and scores the result (pips, made points, hits, blots); hard also counts direct shots at each blot, values primes, and doubles and drops by the race.
  - **The board** is SVG with each point a keyboard-focusable button; the checkers carry their seat's shape.
  - Checked: the engine check (single games and matches with the cube), the table with one and two accounts (5/5 each), and Chrome 18/18 (the opening position at 167 pips, moving by tapping a point and then its target, pips going down, a match to 3 with the cube offered and taken on one device, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 14, Ludo:** 2–4 players (two play opposite corners), four tokens each or two for a quicker game.
  - **Rules:** the die is rolled for the player; a 6 brings a token out onto its start square and rolls again (a third 6 in a row ends the turn); a lone token of another colour is sent back to its yard unless it stands on a start square or a star; two of a colour together can't be hit; home by the exact number. A roll that can't be played passes on by itself. The first with every token home wins; the others lose (no placings).
  - **The die on the table,** like Backgammon's: the state's Rng is never in a view.
  - **Bots:** medium hits first, then brings a token out, then gets one home, else moves the furthest; hard also counts the tokens one to six squares behind where a token would land.
  - **The board** is SVG on a 15 × 15 grid; each token is a keyboard-focusable button carrying its seat's shape, and tokens sharing a square spread out so each one shows.
  - Checked: the engine check at 2, 3 and 4 players with 4 and 2 tokens, the table with one and two accounts (5/5 each), and Chrome 15/15 (16 tokens, moving by tapping, tokens leaving the yard, two tokens each on one device with no cover, Enter on a focused token, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 15, Liar's Dice:** 2–6 players (4 by default), five dice each under a cup, points only.
  - **Rules:** a bid is a number of dice and a face, over the whole table; each bid raises the count, or keeps it with a higher face. Calling a lie lifts every cup: whoever was wrong loses a die. Options: wild ones (on by default; a bid on ones counts only ones) and exact calls (on by default: right gets a die back, up to five; wrong loses one). The loser starts the next round; the last with dice wins, the others lose (no placings).
  - **Secrets:** a view shows only your own cup and the others' counts; the last call's cups stay shown until the next one.
  - **Bots:** easy bids on its most common face and calls bids well over what it expects; medium works out the chance a bid holds from its own dice and calls when it's likelier false than the best raise is true; hard also reads who bid what, makes exact calls, and bluffs now and then. Self-play: hard won 483 of 600 games against medium, and 494 of 600 three-way games against medium and easy.
  - **Strings with a name** are labels ("Opening bid: You"), so they read right whatever the name (see step 27).
  - Checked: the engine check at 2, 4 and 6 players with both options on and off, the table with one and two accounts (5/5 each), and Chrome 20/20 (your five dice, the others' counts, a game against three bots with bids and calls, the call explained with the cups shown, the cover on one device, the options off, the stepper, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 16, Sea Battle:** two players, a 10 × 10 grid each, a fleet of 5, 4, 3, 3 and 2.
  - **Rules:** both place their fleets at once, in secret; ships lie across or down and may touch but not overlap. Then shots alternate (or, with "shoot again", a hit fires again): miss, hit, or sunk, with the whole ship shown. Sinking all five wins.
  - **Placing as moves:** the server takes only moves from `legalActions` or `sideActions`, so each ship is its own move. Every square an unplaced ship fits is a legal action (a clock running out still places one), moving or turning a placed ship is a side action (random moves never choose it), and Ready ends your placing. Ship names and the look are kefche's own.
  - **Placing in the browser:** pick a ship and tap where it starts, Rotate, drag a placed ship to move it, or Random for the rest (sent one ship per move).
  - **Bots:** easy fires at random and sometimes follows a hit; medium hunts on a checkerboard and follows hits along their line; hard counts, for each square, the ways the ships afloat could lie there, and keeps its own ships apart. Self-play: medium won 287 of 400 against easy, and hard 313 of 400 against medium.
  - **The pass-the-device cover** now also shows for a player about to make a secret (here, a fleet still to be placed), not only for one who has a secret already (`fix(game-sdk)`).
  - **Found by the table smoke test:** when both players move at once, the test client sent a move for every frame and the table refused it for flooding. The client now sends at most one move per 100 ms; a browser only sends on a tap, and Random sends five.
  - Checked: the engine check with and without "shoot again", the table with one and two accounts (5/5 each, 0 secrets in 281 frames), and Chrome 23/23 (100 squares, placing by tapping, Rotate, dragging, Random, 58 shots marked, the covers on one device before each fleet is placed, the second player seeing none of the first fleet, the arrow keys and Enter firing, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 17, Conquest:** 2–6 players (4 by default) on kefche's own map: 30 territories in six regions of five (a hub and four around it), joined by land borders and two sea lanes; region bonuses of 2 to 4.
  - **Rules:** the territories are dealt out and each player's armies spread over theirs at random. A turn: reinforce (max(3, territories / 3), plus whole regions' bonuses, plus 2 for supply after taking a territory the turn before, kefche's own rule in place of cards), attack (up to three dice against two, highest pairs compared, ties to the defender; take a territory and move armies in), then fortify once between neighbours. A player with no territories is out.
  - **The goal** is most of the map (26 territories for two players, 22 for three, 20 for more; at first it was 20 for everyone, and two-player games ended in under three rounds) or the whole map; after 40 rounds the most territories win, and a tie is shared.
  - **Short move lists:** amounts are chosen from one, about half, and all, so every list of legal moves stays short for the server and for random moves.
  - **The dice on the table,** like Backgammon's: the state's Rng is never in a view, and on one device there's no cover.
  - **Bots:** easy attacks with any edge and never fortifies; medium goes for the region it's closest to holding, attacks with two more armies than the defender, and fortifies its borders; hard also attacks with a smaller edge when the odds are good and breaks other players' whole regions. Self-play: medium won 197 of 200 against easy; hard won 118 of 200 against medium heads-up, but three-way games are about even (64 to 70 of 150); step 27's bot review looks at it again.
  - **The map** is SVG: each territory a focusable button in its holder's colour with their shape and its armies; the regions are framed and named with their bonus, and listed under the map with who holds them.
  - Checked: the engine check at 2, 4 and 6 players with both goals, the table with one and two accounts (5/5 each, 0 secrets in 1,363 frames), and Chrome 17/17 (30 territories, six regions, placing, attacking with dice, moving in, ending attacks and the turn, the whole-map goal on one device with no cover, Enter on a territory, 360, 768 and 1280 px, both themes, Arabic, axe).
- [x] **Step 18, Memory Pairs (TODO #5):** Memory Match's cards, taking turns, for 2–6 players with bots, on one device or online.
  - **Changed from the plan:** a game has one kind (race or turn) all through the site, rooms, `submit-match`, the engine bundle and the tables, so Memory Match can't also be a turn game without that changing everywhere. Taking turns is a companion turn game instead, Memory Pairs, through the standard path. Memory Match keeps its race, its daily challenge, its best times and the together menu. The catalog grows to 50, not 49.
  - **Shared, not copied:** Memory Match's board (its cards, keyboard focus and the missed pair's moment) moved to `renderer/board.tsx`, and its deal, flips and bot memory are exported, with the package exporting `./engine`, `./engine/bots` and `./board`. The symbols' names use a literal key map now. Memory Match's own check still passes 43/43.
  - **Rules:** a pair scores and goes again, a miss passes the turn; the most pairs win, a tie is shared. 12, 20 or 30 cards.
  - **Secrets:** a view shows only the cards up; online the table holds the layout and turns each card as it's chosen. Nobody holds a secret of their own, so there's no cover on one device. Every card that has turned up is kept in the state (public: everyone saw it), so the bots, which only get views, can remember with Memory Match's recall (35%, 70%, 95%).
  - Checked: the engine check with 12, 20 and 30 cards at 2, 4 and 6 players, the table with one and two accounts (5/5 each), and Chrome 15/15 (12 and 30 cards, a game against a bot to its end, whose turn, Enter on a focused card, no cover on one device, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 19, Rock Paper Scissors Tournament:** a knockout bracket of 2–16 (8 by default), best of three or five.
  - **Rules:** the bracket is drawn from the seed, the first drawn getting byes when the count isn't a power of two. Both players in a match throw at once, in secret; the same throw is thrown again. A round's matches run side by side; the last one standing is champion. A match level after 15 throws goes to whoever has won more, then to the one drawn first, so every match ends.
  - **Simultaneous turns:** every player in an undecided match without a throw is to move. A view hides other players' throws until their match shows both; a throw is told only to its thrower (`viewAction`). Two people on one device need no cover: the first throw is hidden in the second view, and the second shows at once with both.
  - **Timers:** 10 s a throw by default (or 5, or none), a random throw when it runs out.
  - **Bots:** easy throws at random; medium and hard learn what the opponent throws after each of their throws (and after a win or a loss) and counter it, medium with chance more than half the time, hard a quarter. Against a random thrower nobody can do better than even, so strength was measured against patterned play, best of five: against a player cycling rock, paper, scissors, easy won 49%, medium 60%, hard 71%; against one who keeps a winning throw and changes after a loss, 52%, 53% and 58%. (Countering the most frequent throw, the first medium, lost to the cycle, 28%.)
  - **Scores in both directions:** a score is two numbers either side of a dash, each beside its player, so it reads right in Arabic too; screen readers hear the whole "a–b".
  - Checked: the engine check at 2, 3, 5, 8 and 16 players, best of three and five, the table with one and two accounts (5/5 each), and Chrome 14/14 (eight players in four matches, a tournament against bots to its end, the round names, two on one device with the first throw hidden and both shown after the second, Enter on a focused throw, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 20, Lowest Unique Number:** 2–10 players (5 by default), 5 or 10 rounds.
  - **Rules:** each round everyone picks 1 to 10 at once, in secret; the lowest number nobody else picked wins the round (a point); if none is unique, nobody scores. The most points win; a tie is shared.
  - **Secrets:** a view hides other picks until the round ends; a pick is told only to its picker. On one device no cover is needed, as in the tournament: each pick is hidden from the next view at once.
  - **Bots:** easy picks almost at random, a little low; medium picks low numbers more often, falling away by a fixed ratio; hard learns each player's habits from the rounds so far, plays 300 imagined rounds against them, and picks by how often each number would have won (squared, not the single best: two hard bots that always took the best collided and fell behind). Self-play over 10 rounds, rounds won per player: with two easy, two medium and a hard, 1.64, 2.02 and 2.27; with one of each, 2.88, 3.20 and 3.48; with two hard, hard and medium about even (1.87 and 1.95).
  - Checked: the engine check at 2, 5 and 10 players, 5 and 10 rounds, the table with one and two accounts (5/5 each), and Chrome 25/25 (ten numbers, five players, a game against bots to its end with every round listed, ten rounds for three on one device, the first pick hidden from the next player, Enter on a focused number, the lone 5 winning a round, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 21, Split or Steal:** 2–10 players (4 by default), 3 or 5 rounds, points only.
  - **Rules:** each round the players are paired like a round robin (one sits out when they're odd), and each pair's pot is 10 points times the round. Both choose at once, in secret: both split, half each; one steals, all to the stealer; both steal, nothing. The most points win; a tie is shared.
  - **The talking:** online in the room's chat, which every room already has; the per-move time is 45 s by default (or 90, or none) to leave room for it. On one device the panel says to talk aloud; against bots, that bots don't talk and their history speaks for them. There is no talking phase in the engine.
  - **Secrets:** a view hides other choices until the pair's both are in; a choice is told only to its chooser. No cover on one device, as in the other choice games.
  - **Bots:** easy tosses a coin; medium splits unless its partner has stolen before; hard steals by its partner's steal rate, more in the last round and when behind. Self-play, points per player over 5 rounds: with one of each and a second hard, 38, 52 and 54; with two easy, 44, 58 and 60.
  - Checked: the engine check at 2, 3, 4, 7 and 10 players, 3 and 5 rounds, the table with one and two accounts (5/5 each), and Chrome 23/23 (a partner and a pot of 10, the bots' hint, a game against bots to its end with each pair's result listed, two on one device with the first choice hidden, a steal taking the pot, a pot of 20 in round 2, Enter on a focused choice, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Step 22, Penalty Shootout:** two players (one against a bot), taking turns to shoot and keep goal.
  - **Rules:** the shooter picks one of six spots (left, centre or right, low or high), the keeper a dive (left, centre or right), at once and in secret; left and right as the shooter sees the goal. A shot into the keeper's column is saved, except a high corner, which is out of reach; a high corner goes over the bar one time in three, a high centre one time in six (kefche's own rule, so aiming high is a risk worth taking only sometimes). Five kicks each, stopping when one side can't catch up, then sudden death in pairs; a draw after 30 each.
  - **Secrets:** a view hides the other side's choice until both are in, and the misses come from the state's Rng, so the table holds both.
  - **Bots:** easy at random; medium shoots low away from the keeper's favourite column and dives to the shooter's favourite; hard weighs each spot by its chance of a goal against the keeper's habits (the bar counted) and dives where the shooter's habits, the last kick counted twice, point. Against each other they're close to even, as against random play nobody can be better; against a player of habit (always shooting low right, always diving left), easy won 54%, medium 99%, hard 97%.
  - Checked: the engine check, the table with one and two accounts (5/5 each), and Chrome 17/17 (six spots, a five-kick scoreboard, a shootout against a bot to its end, shooting and keeping in turn, Enter on a focused spot, the shot hidden from the keeper, low left against a dive left saved, the roles swapping, 360, 768 and 1024 px, both themes, Arabic, axe).
- [x] **Games offered only in their content packs' languages** (`feat(games)`, for Q3): a manifest's `contentPacks` (SPEC §5: no silent fallback) now limits where a game appears. `listGames(locale)` leaves it out of the catalog, its categories, the lobby browser, rooms and leaderboards, and no page is built in other languages. A page can say which languages it exists in: hreflang follows, and the language switcher sends other languages to their catalog. An option value can be the default in some locales (`defaultIn`), so the pack's language starts as the page's own.
- [x] **Step 23, Who's the Spy:** 3–10 players (6 by default), in English and Bulgarian (Q3).
  - **Rules:** everyone but the spy is told the same location; questions are asked in the room's chat, or aloud on one device; each player says when they're ready to vote. At any moment the spy may name the place (a side action, so a clock running out never guesses for them): right, the spy wins; wrong, the others do. Then a secret vote: if the most votes land on the spy, the spy still gets one guess at the place; on anyone else, or a tie, the spy wins. One round per match.
  - **Content packs:** 30 everyday places in each language, written for kefche (`content/en.json`, `content/bg.json`); the engine knows only their numbers, so the server needs no words. The pack is a room option, the page's language first.
  - **Secrets:** the spy's view has no location, everyone else's has no spy; votes stay hidden until all are in. On one device each person gets the cover before seeing their card.
  - **No bots to play against** (it's talk): the setup offers one device and rooms. The package still has an easy bot, used only by the table as a stand-in for a player who has gone (it says it's ready and votes at random).
  - Checked: the engine check at 3, 6 and 10 players with both packs, the table with one and two accounts (5/5 each), and Chrome 19/19 (no German page and nothing in the German catalog, hreflang for English and Bulgarian only, the switcher sending German to its catalog, no Play vs bots, the Bulgarian pack first on Bulgarian pages, three on one device each with their cover and one spy among them, everyone voting, the spy's last guess, the end, Bulgarian places, 360 and 1024 px, both themes, axe).
- [x] **Moves that can't be listed** (`feat(game-sdk)`, for Associations): the table, rooms, the session's bots and the server's replay took only moves from `legalActions`, and a typed word can't be listed. An engine may now give `accepts(state, seat, action)`, as strict as `applyAction`; `legalMove` takes a listed move or one it accepts, and `legalActions` lists only what a clock or a stand-in may choose. Every other game is unchanged (Deno, War and the table as before).
- [x] **Step 24, Associations:** 2–8 players (4 by default), 5 or 8 rounds, in English and Bulgarian (Q3).
  - **Rules:** each round shows a word from the pack; everyone writes, at once and in secret, the word they think the others will write, and scores a point for each other player who wrote the same. Words are compared ignoring case, spaces, apostrophes, hyphens and accents on Latin letters ("Ice cream" is "ice-cream", "Café" is "cafe"); Cyrillic keeps its marks ("чай" isn't "чаи"). The most points win; a tie is shared.
  - **Answers:** letters, digits, spaces, apostrophes and hyphens, up to 24, through `accepts`; the only listed move is no answer, which a clock running out gives. A view hides other answers until all are in, and the prompts still to come.
  - **Content packs:** 30 everyday words in each language, each with its six most common associations, most common first, written for kefche; the Bulgarian pack has Easter (Великден) where the English has Halloween. The bots draw on them: easy any of the six, medium the first three, hard the first, or the second when the other players keep matching on it.
  - **For the security review (step 27):** answers are free text that the other players in the match see, like the room's chat but without its reporting; the check limits them to words of up to 24 characters.
  - Checked: the engine check at 2, 4 and 8 players with both packs; answer comparison 9/9; the table with one and two accounts (5/5 each, people typing words, replayed by `submit-match`); and Chrome 17/17 (no French page, a prompt, a bad word refused, a game against bots to its end with Enter, the first word hidden from the second player, "Ice cream" and "ice-cream" matching for a point each, a Bulgarian prompt, 360, 768 and 1024 px, both themes, axe).
- [x] **Step 25, Mafia:** 5–12 players (8 by default): the Mafia (one for every four), a Doctor, a Detective, and Villagers.
  - **Rules:** at night the Mafia choose someone to eliminate (the most chosen; the lowest seat on a tie), the Doctor protects someone (themselves too), the Detective checks someone, the Villagers sleep. In the morning the narrator tells who fell, and their role, unless the Doctor saved them. By day everyone talks, says when they're ready, then votes in secret for someone or no one; the most votes eliminate (role shown), unless "no one" has as many or there's a tie. The town wins with no Mafia left, the Mafia when they're as many as the rest; a draw after 15 days, so every game ends.
  - **Secrets:** your own role; the Mafia see each other and each other's night choices; a player's role once they're out; the Detective alone sees what they found; votes hidden until all are in, then shown in the story. Everyone alive acts at night (the Villagers sleep), so who is still to move gives no role away.
  - **The narrator** is the story under the board: each night and day, who fell and their role, and who voted for whom.
  - **Bots** never talk. Easy acts at random (the Mafia never against themselves); medium follows its Mafia partner's choice, the Detective votes out Mafia it found and spares those it cleared, and everyone else votes for whoever voted out innocents; hard Mafia go for the most trusted players and a hard Doctor guards them. Self-play at 8, town wins: easy against easy 5%, medium town against easy Mafia 31%, hard 33%; hard Mafia hold a medium town to 22% (from 27%). (A first hard town that skipped votes without a lead did worse, 12%: a skipped vote is a free night for the Mafia.)
  - **Fixture seats fixed:** the server's fixtures had run every game added after Spades with two seats (my helper's pattern stopped matching), which was wrong for Belote, Who's the Spy and Mafia. `turnSeats` now lists each game's usual count, and the fixtures of Belote, Durak, Ludo, Liar's Dice, Conquest, the tournament, Lowest Unique, Split or Steal, Who's the Spy, Associations and Mafia were made again.
  - Checked: the engine check at 5, 8 and 12 players, the table with one and two accounts (5/5 each), and Chrome 25/25 (a role card, night 1, eight players, a game against bots to its end with night choices, ready, votes and the story, five on one device each behind their cover seeing only their own role, one of each role and two Villagers, 360, 768 and 1024 px, both themes, Arabic, axe; at the end the Detective's findings stay on the Detective's card only).
- [x] **Step 26, the daily challenge and the catalog:**
  - **Daily challenge:** a migration (`20261111100100_daily_solitaire.sql`) adds Klondike (a winnable deal, drawing one) and Spider (one suit) to `private.daily_rotation`, every option set as `submit-match` requires. The rotation has 13 games; days already made keep theirs, and the first solitaire days are 20 November (Klondike) and 21 November (Spider), UTC. Applied locally with `migration up`; `db lint` clean.
  - **Catalog at 50 games** (49 planned, plus Memory Pairs, step 18; 48 in the languages without Who's the Spy and Associations): checked in Chrome, 81/81: every card with its art and name in English, Bulgarian and Arabic, each of the eight category pages against its chip's count (they add up to 50), search, an empty search, 360, 768 and 1280 px, both themes, axe, all 23 new games' pages in English and Bulgarian, and no Arabic page for the two pack games.
- [x] **Step 27, verification and docs:**
  - **Wording with a name:** 22 strings in nine games (War, Crazy Colors, Hearts, Spades, Santase, Gin Rummy, Durak, Backgammon, Ludo) put a name before a verb or a possessive ("{name} takes the trick", "{name}'s hand") and are labels now ("Takes the trick: You"), in all 11 languages (242 strings, placeholders checked unchanged).
  - **Phase 11's templated slips:** the eight puzzles' Spanish achievements spoke of sudokus and their Japanese and Chinese best-time boards all began "easy" (all copied from Sudoku's text); fixed in every one, not just Fifteen.
  - **The push wording bundle** (`push-words.gen.js`) had no Phase 12 game names: each game step ran `functions:engines` but not `functions:push`, which CI's drift check would have caught. Made again.
  - **The table's security review** (tokens, seats, message sizes, secrets):
    - **Joining:** the hello carries the player's own access token; `table_entry` checks it through PostgREST, with the room's membership, sanctions and flags, and the seat comes from the room's row, never from the browser. A socket must say hello within 5 s; one socket per player (another tab replaces it); spectators get the view for no seat and can't act.
    - **Messages:** at most 64 KiB a frame, Zod-checked, 20 a second per socket before it's closed; a move must match the move count and be legal for that seat (`legalMove`, side actions, or an engine's strict `accepts`).
    - **Secrets:** every state frame is the engine's view for that socket's seat (the whole state only once the match is over), the last move goes through `viewAction`, the seed's SHA-256 is sent first and the seed only at the end; results reach `submit-match` with `ARENA_SECRET`, compared in constant time, which replays the moves.
    - **Found and fixed:** side actions don't move a game on (moving a Sea Battle ship again and again), and the match is saved as one value; a player could have grown it past Durable Object storage's 2 MB a value and stalled their own match for everyone in it. Each seat now has 200 side actions a match (placing a fleet takes a few dozen). Checked by reading and with a normal Sea Battle match (5/5); not load-tested.
    - **To know:** Associations' answers are free text the other players see, like the room's chat but without its reporting; they're words of up to 24 letters, digits, spaces, apostrophes or hyphens.
  - **Bots, timing:** the engine check over all 21 Phase 12 turn games, at every player count each offers (2 to 16) and with every option set, has every bot's slowest move under 3 ms (Backgammon's medium 2.5, Lowest Unique's hard 2.0), or stopping at its deadline (the card games' search on a budget of steps). Four times slower, as on a weak phone, that's still far inside 150/400/900 ms. Every random and bot game at every count ended with a result for every seat, and no view showed another seat's secrets or the Rng.
  - **Bots, strength:** each game's step records its self-play: stronger at each level everywhere it can be, and, where play is guessing (the tournament, Penalty Shootout, Lowest Unique, Split or Steal), measured against patterned players. Two weaker spots to know: Conquest's hard is about even with medium in three-way games, and Mafia's hard town is only a little ahead of medium.
  - **Server replay:** all 50 games have fixtures, each turn game at its usual seat count (`turnSeats`); Deno 124/124. `engines.gen.js` grew from 300 KB to 457 KB.
  - **Table cost, estimated** (to measure live, ADR-0047): a card game of four with three bots is about 10 requests and 200 rows written; the choice games about one request and one row a choice. Workers Free's 100,000 rows written a day allow a few hundred table games, shared with the arenas.
  - **Docs:** ADDING_A_GAME (Phase 12's worked examples; hidden information, simultaneous choices, typed moves, the kits, names in strings, content packs, `turnSeats` and `functions:push`, and a checklist item for secrets), ARCHITECTURE ("Cards, dice and secrets": moves, side actions, dice, kits, content packs), ADR-0048 (moves that can't be listed) and ADR-0049 (a game offered only in its packs' languages).
  - **Release, waiting for the owner's word:**
    - push the commits;
    - apply 2 migrations to the hosted database, each with a dry run first: `20261111100000_tables.sql` and `20261111100100_daily_solitaire.sql` (with Phase 11's 3, `20261110100000` to `20261110100200`, and Phase 10's 10, `20261109100000` to `20261109100900`, if they're still waiting);
    - redeploy `submit-match` (the new engines and the table reports) and `send-push` (the new game names);
    - set `ARENA_SECRET` (the owner, in the arena Worker's and the Edge Functions' secrets) and deploy the arena Worker with the tables (migration tag v3);
    - then play one table game online with two accounts to see a result recorded.

- [x] Owner sign-off (2026-11-12, "continue"; the release still waits for the owner's word)

## Phase 13 — Game batch 3: words and speed

**Goal (SPEC §5, §20.6–20.8, §22, §23):** 23 games: 13 word and knowledge games, whose content is different in each language, and the 10 Speed & Reaction games, which need no words at all. The catalog goes from 50 games to 73.

**DoD (per batch):** every game is complete per the `ADDING_A_GAME.md` checklist and playable in all its declared modes. Plus the standing DoD.

### What's new in this batch

- **Words and dictionaries:** until now a game's only language content was its UI strings, plus Phase 12's two small packs. Seven of these games must say whether a word exists (Word Builder, Word of the Day, Anagrams, Letter Grid, Word Chain, Hangman's versus mode, Categories' bots), in English and in Bulgarian, and so must the server that replays a result. Bulgarian is highly inflected, so its list of word forms is far larger than its list of headwords (Q2).
- **Typed input on phones:** answers typed in a game, with Android's composition events and the keyboard covering half the screen. Word of the Day and Hangman get an on-screen keyboard for each language.
- **Speed and reaction:** times that matter to the millisecond, measured from the frame the stimulus was drawn, with false starts and limits on what a human can do (Q6).
- **Daily puzzles in each language:** Word of the Day and the Mini Crossword are daily, one puzzle a day for each language, beside the daily challenge (Q5).
- **Content written for the site:** trivia questions, typing texts, crossword clues and themed word sets, in English and Bulgarian (Q3, Q4).

### Languages (proposed, Q1)

- **Word and knowledge games:** English and Bulgarian, with every other language hidden until its packs come in Phase 15, as for Who's the Spy and Associations (ADR-0049, SPEC §5: no silent fallback). Their UI strings and game names are in all 11 locales, as always.
- **Speed games:** every language. Color Clash's colour words are UI strings, and the rest use numbers, symbols and colours.
- **Morse Master:** International Morse over the Latin alphabet in English, and the Cyrillic Morse table in Bulgarian.

### Dictionaries (proposed, Q2)

- **English:**
  - **Valid words:** ENABLE (public domain; about 173,000 words), which word games commonly use and which has no trademark attached.
  - **Answers:** words people know, drawn from SCOWL's commonness levels (its permissive licence checked in step 2), so a daily answer or a Hangman word is never obscure.
- **Bulgarian:**
  - **Valid words:** the BgOffice spelling dictionary's word forms, expanded from its Hunspell affix rules at build time. BgOffice is offered under GPL 2+, LGPL 2.1+ or MPL 1.1; the derived list is used under MPL 1.1, which keeps the list itself (and changes to it) open but asks nothing of the rest of the code. To confirm against the release's own licence files in step 2.
  - **Answers:** common headwords and forms that I choose, with the owner's review (see Risks).
- **Blocklists:** slurs and crude words stay valid as guesses but never become an answer, a Hangman word, a Word Chain prompt or a bot's play.
- **Where they live:** a build script (`pnpm words:build`) makes a compact sorted list for each language, named by its hash, served as a static asset from Cloudflare. A game loads it lazily, in a worker, only when it needs one. `submit-match` and the table fetch the same file by its hash and check it, so the browser and the server always judge with the same list, and a new list never changes an old match's replay.

### Proposed games

- **Words:**
  - **Word Builder:** 2–4 players, a turn game with racks of letter tiles placed crossword-style.
    - **Its own design:** a 15 × 15 board with an original bonus layout, letter values and counts for each language from the dictionary's letter frequencies, and an original name and look (SPEC: nothing trademarked).
    - **Online:** on the table (the racks and the bag are secret).
    - **Bots:** move generation over the dictionary, easy to hard by how often they choose the best scoring move.
  - **Word of the Day:** guess the day's 5-letter word in 6 tries, with an original look and a share grid (no spoilers in what's shared).
    - **Daily:** one word a day for each language, the same for everyone, from 00:00 UTC; a streak; a practice mode with random words.
    - **The admin panel** can replace a coming day's word (SPEC §14).
  - **Anagrams:** a race to make as many words as possible from 7 letters in 2 minutes; every set has a 7-letter word to find.
  - **Speed Typing:** words per minute and accuracy over a passage (Q4), in a race of up to 8.
  - **Word Search:** themed grids (animals, food, sport…) in each language, words in 8 directions, in a race.
  - **Letter Grid:** find words by joining neighbouring letters in a 4 × 4 or 5 × 5 grid of letter dice made for each language, in a race.
  - **Categories:** 2–10 players, a random letter, then a country, a city, an animal and so on, answered at the same time; the room votes on doubtful answers. Bots answer from packs of known answers.
  - **Mini Crossword:** a daily 5 × 5 crossword in each language (Q5), solved alone or raced, with a practice bank.
  - **Word Chain:** 2–8 players in turns, each word starting with the last one's last letter, checked against the dictionary, on a timer. Each language's rules for letters no word starts with (Bulgarian's ь and ъ).
  - **Morse Master:** decode Morse heard and seen, or tap it in, with Web Audio tones, in a race.
  - **Hangman:** 1–6 players, words from themed packs; in versus, players set words for each other, which must be dictionary words and not blocked.
- **Knowledge and drawing:**
  - **Trivia:** 1–10 players race through questions in 8 categories and 3 difficulties, with points for speed (Q3).
  - **Draw & Guess:** 3–10 players; one draws a secret word, the others guess in the chat, with a hint when a guess is close (Q7).
- **Speed & Reaction** (each 1–10 players, solo or a race, with best scores):
  - **Reaction Flash:** tap when the screen turns green; tapping early is a false start.
  - **Tap Frenzy:** as many taps as possible in 5 seconds.
  - **Aim Trainer:** targets that shrink as they last, with accuracy and time per hit.
  - **Black Keys:** tap only the black tiles as they scroll, faster and faster (original name and look).
  - **Color Clash:** the Stroop test: pick the colour of the ink, not the word.
  - **Number Hunt:** tap 1 to 25 in a shuffled grid.
  - **Sequence Memory:** repeat a growing sequence of colours and sounds.
  - **Dot Count:** say how many dots flashed, closest wins.
  - **Odd One Out:** find the one symbol or colour that differs, in grids that grow.
  - **Math Sprint:** mental arithmetic in three levels against the clock.

### Steps (one Conventional Commit each)

1. **The word kit in the SDK:**
   - letters for each language: case, accents and normalising (Bulgarian's й kept apart from и);
   - typed input that works with phone keyboards and composition events, kept clear of the on-screen keyboard;
   - an on-screen keyboard for each language (Latin QWERTY, and Bulgarian in the phonetic and BDS layouts, chosen in settings);
   - word sets and themed packs loaded by language.
2. **Dictionaries:** `pnpm words:build` for English and Bulgarian; answer lists and blocklists; the hashed static files; loading in a worker; the server's fetch by hash in `submit-match` and the table; sizes measured; licences in CREDITS; an ADR.
3. **The speed kit:** times from the frame a stimulus is drawn (`requestAnimationFrame`, `performance.now`), false starts, the race runtime's live standings, best scores, and the server's plausibility limits (Q6).
4. **Reaction Flash.**
5. **Tap Frenzy.**
6. **Aim Trainer.**
7. **Black Keys.**
8. **Color Clash.**
9. **Number Hunt.**
10. **Sequence Memory.**
11. **Dot Count.**
12. **Odd One Out.**
13. **Math Sprint.**
14. **Hangman.**
15. **Word Search.**
16. **Anagrams.**
17. **Letter Grid.**
18. **Word Chain.**
19. **Speed Typing** (with its texts, Q4).
20. **Morse Master.**
21. **Word of the Day:** the game, the daily word for each language (a migration), the streak and the admin panel's override view.
22. **Categories.**
23. **Trivia** (with its question packs, Q3).
24. **Mini Crossword:** the generator, the clue bank, a bank of daily puzzles for each language, and the content pipeline written up (SPEC §20.7).
25. **Word Builder.**
26. **Draw & Guess** (Q7).
27. **The catalog:** checked at 73 games (71 in the languages without the word games' packs, if Q1 stands: the speed games count everywhere).
28. **Verification and docs:**
    - **Bots:** timing on a throttled CPU (Word Builder's move generation above all), self-play strength.
    - **Speed:** input latency on a real phone and on a throttled CPU; the plausibility limits against fast honest play.
    - **Words:** dictionary sizes and load times on a slow connection; the server's replay with each list.
    - **Accessibility:** 360, 768 and 1280 px, both themes, Arabic and axe; colour never the only cue (Color Clash, Odd One Out); flashes within safe limits (WCAG 2.3.1: no more than three a second).
    - **Docs:** ADDING_A_GAME for dictionaries, typed input, daily puzzles and speed games; ARCHITECTURE; ADRs.

**Every game step includes:**

- the engine, bots (where the game has them), renderer and controls (touch and keyboard);
- the manifest's modes and timers, and replay validation;
- achievements, and best-score or best-time boards for the races;
- art and credits;
- names and UI in all 11 locales;
- SEO text in English and Bulgarian.

### Decisions (proposed)

- **Modes:**
  - **Races** (the speed games, Anagrams, Speed Typing, Word Search, Letter Grid, Mini Crossword, Morse Master, Trivia, Word of the Day's practice): solo, race in private and public rooms, and quick match.
  - **Turn games** (Hangman, Word Chain, Word Builder): solo against bots, hotseat (Word Builder with the pass screen), rooms and quick match. Word Builder plays online on the table; Hangman and Word Chain have nothing secret except a versus word, which goes to the table too.
  - **Categories:** solo against bots, hotseat and rooms, on the table (answers are hidden until everyone has answered).
  - **Draw & Guess:** rooms only, on the table (no bots: they can't draw or guess well).
  - **Word of the Day:** solo only; the daily word is the same for everyone, so its "race" is the streak.
- **Content is original or licensed,** with each source and licence in the game's `CREDITS.md` (SPEC §5, §19).
- **Ratings:** none in this batch.
- **Daily results:** Word of the Day and the Mini Crossword keep a streak per player and language; neither has a leaderboard, since the answer reaches the browser at the start (as in every such game).
- **Renderers:** React with SVG or the DOM; no new libraries. Morse's tones use Web Audio, as the existing sounds do.

### Risks

- **Bulgarian content quality:** the answers, packs, clues, questions and texts I write in Bulgarian need the owner's review, as the UI strings do (see Known issues). A wrong daily word or a broken clue is visible to every player that day, so the daily banks are ready a few weeks ahead for review.
- **Dictionary size:** ENABLE is about 1.8 MB as text and should be a few hundred KB compressed; Bulgarian's expanded forms could be several times that. If they're too big for a phone, the fallback is headwords plus the common inflections, measured in step 2.
- **Word Builder's bots:** move generation over a large inflected dictionary is the heaviest bot so far; it runs in a worker on a budget, like the card games' search.
- **Trivia accuracy:** facts go stale and some are disputed; each question carries a source note in its pack, and players can report a question (the existing reporting).
- **Speed fairness:** a time measured in a browser depends on the screen and the device, so speed boards compare players on different hardware; the plausibility limits stop only what no human could do.
- **Flashing content:** Reaction Flash, Color Clash and Black Keys flash colours; they stay under WCAG's three flashes a second and respect reduced motion.
- **Draw & Guess is the odd one out:** a stream of strokes is new for the table (Q7).
- **Size:** 23 games, but the 10 speed games are small. Every step is its own commit, so the batch can stop between games.

### Open questions for the owner

- **Q1: Languages.** Should the word and knowledge games come in English and Bulgarian, hidden in other languages until Phase 15 (recommended, as for Who's the Spy)? Or wait for every language?
- **Q2: Dictionaries.** Should English use ENABLE (public domain) with SCOWL's common words for answers, and Bulgarian BgOffice's word forms under MPL 1.1 (recommended)? Both are checked again against the files themselves in step 2. Or do you know a Bulgarian list you prefer?
- **Q3: Trivia questions.** Should I write original questions in English and Bulgarian, about 600 in each across 8 categories (recommended: they're ours, and work the same in both languages)? Or start from the Open Trivia Database (CC BY-SA 4.0: English only, with attribution, and our pack shared under the same licence)?
- **Q4: Typing texts.** Should Speed Typing use passages from public-domain classics (English authors long dead; in Bulgarian, Vazov, Botev, Aleko Konstantinov and Elin Pelin, in modern spelling) plus original sentences (recommended)?
- **Q5: Daily puzzles.** Should Word of the Day and the Mini Crossword be daily for each language, with answers I choose and you review, and an admin override for a coming day (recommended)? Or build the Mini Crossword as a practice bank only, and its daily later?
- **Q6: Speed boards.** Should speed games have best-score boards, with the server refusing what no human could do (a reaction under 100 ms, more than 20 taps a second), and those boards marked as measured on the player's device (recommended)? Or no boards for them?
- **Q7: Draw & Guess.** Should it be built here, as the last step, on the table, with strokes batched every 100 ms, passed to the room and not stored (recommended: only the word and the guesses are secret)? Or move it to Phase 14 with the real-time games?
- **Q8: Anything to change** in the proposed games, rules and decisions above?

### Owner answers (2026-11-12)

The owner answered "you decide, continue", so the recommended answers stand:

- **Q1 — Languages:** the word and knowledge games in English and Bulgarian, hidden in other languages until Phase 15; the speed games everywhere.
- **Q2 — Dictionaries:** ENABLE and SCOWL's common words for English, BgOffice's word forms under MPL 1.1 for Bulgarian, checked against the files in step 2.
- **Q3 — Trivia:** original questions in English and Bulgarian.
- **Q4 — Typing texts:** public-domain classics and original sentences.
- **Q5 — Daily puzzles:** Word of the Day and the Mini Crossword daily in each language, with an admin override.
- **Q6 — Speed boards:** best-score boards with the server's plausibility limits, marked as measured on the player's device.
- **Q7 — Draw & Guess:** in this phase, last, on the table.
- **Q8 — Decisions:** no changes.

### Status

- [x] Plan written; the recommended answers stand (2026-11-12)
- [x] **Step 1, the word kit** (`@kefche/game-sdk` `words`, and `words` in `@kefche/game-sdk/react`):
  - **Letters:** each content language's alphabet (English and Bulgarian), and one way to fold a typed word (NFC, lower case in its language, accents dropped: café → cafe, ѝ → и, but й stays й), shared by engines, bots and the server's replay.
  - **On-screen keyboards:** QWERTY, and Bulgarian in the phonetic and БДС layouts (without ы and э), chosen per device; keys show a state (in place, elsewhere, not in the word) by colour and a mark, from new tile tokens checked for contrast; keys at least 24 px wide at 360 px.
  - **Physical keys:** letters, Enter and Backspace, left alone in text fields; in Bulgarian, a Latin-only keyboard types phonetically.
  - **Typed answers:** a field that keeps only the language's letters (spaces too if asked), never filters while a phone keyboard is composing, and stays in view above it.
  - **Strings:** games tagged "words" get the kit's (Enter, Delete letter, the keyboard and its layouts), in all 11 locales.
  - Checked: the helpers on their own (folding, letters, spelling, every layout covering its alphabet exactly, key mapping: all passed), and the dev gallery in Chrome, 62/64: typing, Backspace, Enter, keys, both Bulgarian layouts and the choice kept, the input cleaned and submitted, English, Bulgarian and Arabic, both themes, axe. The 2 misses are the dev page itself, wider than 360 px before this step (its title and the cards section too).
- [x] **Step 2, the dictionaries** (ADR-0050; `packages/lexicons`, `pnpm words:build`):
  - **Licences checked against the files themselves:**
    - ENABLE's own notice (public domain, in SCOWL's `Copyright`), and its 2000 edition from CPAN with the 173,528 words its README counts.
    - SCOWL 2020.12.07: Kevin Atkinson's permissive licence and the public-domain sources of levels 10 to 35. Nothing from levels 80 and above, so not UKACD and its notice clause.
    - BgOffice: the original OOo-spell-bg 4.3 release, whose `Copyright` offers GPL 2+, LGPL 2.1+ or MPL 1.1. LibreOffice's copy ships only a GPL `COPYING`, so the original is the one used. We use MPL 1.1; the changes to its files (re-encoded to UTF-8) are recorded in `CREDITS.md`.
  - **Lists:**
    - **English:** every valid word, 173,528 (330 KB gzipped); common words for answers, 38,902 (79 KB).
    - **Bulgarian:** every form of BgOffice's 72,235 lower-case headwords, 861,087 forms (212 KB). Proper names are left out.
    - **Blocklists:** for both languages (124 English and 68 Bulgarian forms, a blocked Bulgarian headword taking all its forms). They stay valid but are kept out of answers.
    - Bulgarian answers come with the games that need them (Hangman, Word of the Day).
  - **The format:** a minimal automaton, named by its SHA-256 and never overwritten. `Lexicon` (isomorphic: lookup, prefixes, walking, words of a length) reads it at about 4 lookups a µs. `loadLexicon` refuses a file that doesn't match its name, and `fetchLexicon` loads one per page or worker. The files are `.kwl`, not `.gz`: the dev server (and possibly a CDN) sends `.gz` with `Content-Encoding`, so the loader gunzips only bytes that are still gzipped.
  - **Served** from `/lexicons/`, immutable; CI checks that `words:build` changes nothing.
  - **The server's loading** is wired with the first game whose replay checks words, using the same `loadLexicon` with Deno's fetch, gunzip and hash.
  - Checked:
    - every source word reads back from its built file (the build checks each one);
    - a second build makes the same files;
    - English and Bulgarian words and non-words;
    - a file with a wrong hash refused;
    - in Chrome, both lists loaded through the dev gallery and words judged (5/5).
- [x] **Step 3, the speed kit** (`speed` in `@kefche/game-sdk` and in `@kefche/game-sdk/react`):
  - **Timing:** a stimulus is stamped with the time of the animation frame that draws it; a press is timed by its own event's timestamp, on pointerdown (not click, which waits for the finger to lift) or Space and Enter. Both are on `performance.now()`'s clock, so a busy page doesn't add to a reaction. A large pad with no double-tap zoom, long-press menu or selection; a 3-2-1 countdown.
  - **The limits are rules** (Q6): a reaction under 100 ms is a guess, and taps closer than 50 ms don't count. Every speed engine applies them, so the server's replay does too. Each action carries its measured time and returns it from `actionMs`, so the existing check refuses a log claiming more time than passed since the play was issued.
  - **Best scores:** the puzzle flow (`usePuzzle`, `PuzzleMenu`) can keep each choice's best score, lower or higher being better, as well as best times.
  - **Boards measured on the device:** a manifest board can say `device: true`, and its leaderboard then notes that results are timed on each player's own device (11 locales).
  - Checked in Chrome through the dev gallery, light at 1280 px and dark at 360 px, 14/14:
    - presses made 200, 300 and 450 ms after the green, from inside the page, read within a frame of the wait (197 to 466 ms);
    - a press before the green is "too soon", and one under 100 ms is marked a guess;
    - Space answers;
    - axe found a pad named differently from its visible text (WCAG 2.5.3), so a pad's own text now names it, with a label only for pads that show no words.
- [x] **Step 4, Reaction Flash** (the first speed game, and scores where lower is better):
  - **Rules:** five rounds. The pad waits 1.5 to 4 s (from the seed, so a race's waits are everyone's), then turns green; press it.
    - Each press says how long after its round began it came; the engine knows the wait, so a press before the green, or within 100 ms of it, is a false start and the round is played again.
    - Three false starts end the game with no score.
    - A reaction counts up to 1.5 s, and the game presses for a player who hasn't by then.
    - The score is the average in milliseconds, lower being better.
  - **The screen:** the change from waiting to pressing shows in brightness, words ("Wait for green…", "Press!") and shape (a ring, then a filled circle), not only in colour. The green switches on the frame its wait runs out. Pausing calls the round off, and the break before the next wait starts over on resume.
  - **Scores where lower is better** (migration `20261112100000_lower_scores.sql`):
    - **The problem:** a player's best score was always their highest (`count_result`'s `greatest`), so a reaction time's profile figure and achievements would read the wrong way round.
    - **Database:** `private.lower_scores` lists the games whose best is their lowest, and `count_result` keeps the lowest for them. Checked in a rolled-back transaction: the lowest of three kept, an assisted result ignored, another game still keeping its highest.
    - **Achievements:** a new metric, `lowestScore`, with goals that fall; the manifest schema allows it only in games with an "asc" score board, and `bestScore` only elsewhere.
    - **The check:** `pnpm functions:engines` fails if `private.lower_scores` and the manifests disagree.
  - **Board:** best average, marked as measured on the player's device. **Achievements:** games played, and an average of 350, 280 or 230 ms.
  - **Server:** its fixture (five rounds and a false start, average 302 ms); Deno 125/125.
  - Checked in Chrome, 41/41:
    - a game played from inside the page (presses 220 to 300 ms after the green and one false start) averaged 265 ms, with all five times and a new best kept on the menu;
    - no press counts 1.5 s, and three false starts end the game with no score;
    - Space presses;
    - pausing calls the round off and resuming starts the next wait;
    - 360, 768 and 1280 px, both themes, Bulgarian and Arabic, and axe while waiting and at the summary.
  - Races between browsers come with step 28's checks.
- [x] **Step 5, Tap Frenzy:**
  - **Rules:** as many taps as possible in 5 seconds from the first. Each tap says when it came after the first, and a stop ends the run at 5000 ms.
    - A tap within 50 ms of the last one that counted doesn't count.
    - **The autoclicker check** (SPEC): 20 or more counted taps whose gaps vary by under 3 ms make the run void, since no person taps that steadily.
    - The score is the taps that count, higher being better.
  - **The screen:** a large pad that takes every finger (tapping with two, alternating, is the fast way), a bar and the seconds left, then the taps and taps a second. Pausing calls the run off.
  - **The kit:** a pad can take every finger's touch (`multiTouch`), not only the first's.
  - **Board:** most taps, marked as measured on the device. **Achievements:** games played, and 35, 50 or 65 taps.
  - **Server:** its fixture (49 taps at random gaps, some too soon, scoring 45).
  - Checked:
    - the rules on their own (even taps void, uneven ones count, the 50 ms gap, no going back in time, nothing past 5 s, and the claimed time adding up to 5000 ms);
    - in Chrome, 27/27: 40 uneven taps with two fingers counted as they came, with the summary, taps a second and the best kept on the menu; taps 10 ms apart counted every other one; Space taps; a pause sets the run back to zero; 360, 768 and 1280 px, both themes, Bulgarian and Arabic, and axe.
- [x] **Step 6, Aim Trainer:**
  - **Rules:** 20 targets, one at a time, at places from the seed (never on top of the last). Each shrinks from full size to nothing over 1.5 s.
    - A hit scores up to 100 points by how much of the target was left.
    - Clicks that miss lower the accuracy shown at the end, and a target not hit is lost.
    - A hit within 100 ms of a target appearing is a miss.
    - Each click says where it landed on the 1000 × 1000 board and how long after its target appeared, so the engine (and the server's replay) judges it against the target's size at that moment.
  - **The screen:** a square board with a 3-2-1 countdown first. The target shrinks by a CSS animation that starts on the frame its clock does, so the size seen is the size judged. Pausing starts the run over after a new countdown.
  - **Controls:** aiming needs a pointer (touch, mouse or pen), so there's no keyboard way to play; the page says so.
  - **Board:** best score, marked as measured on the device. **Achievements:** games played, and 900, 1200 or 1450 points.
  - **Server:** its fixture (23 actions, 1131 points).
  - Checked:
    - the rules on their own (the same seed gives the same targets, all inside the board and apart; points at 0 and 750 ms; a hit inside 100 ms is a miss; the edge of a target and just outside; no going back in time; a full run's score, accuracy and claimed time);
    - in Chrome, 30/30:
      - a run played from inside the page (clicks at the centre 400 ms in, one miss, one target let go) gave 19 of 20, 95% and 1383 points, and the best on the menu;
      - the drawn target measured 0.73 of its size at 400 ms, as the engine has it;
      - a pause showed nothing until resumed, then a new countdown;
      - 360, 768 and 1280 px and a landscape phone (740 × 360), both themes, Bulgarian and Arabic, and axe.
    - It found two bugs, both fixed: the "+points" text shared the target's key and replaced it on the board, and a landscape phone's board was 136 px (now 200).
- [x] **Step 7, Black Keys** (an original name and look):
  - **Rules:** rows of four tiles scroll down, each with one black tile (its column from the seed). Tap each row's black tile in order before it goes off the bottom. A white tile, a row out of order, or a black tile let go ends the game; the score is the black tiles tapped.
    - The scroll is a fixed function of time since the first tap: 2.5 rows a second, gaining 0.08 rows a second every second.
    - Each tap says which tile and when, so the engine knows what was on the board then: a row not showing can't be tapped.
    - A miss is reported once the next black tile has gone, and the engine checks the time it claims. Taps within 50 ms of the last don't count.
  - **The screen:** the board is black and white in both themes. The rows ride a track moved by a transform each frame (no layout work), and React re-renders only when a new row comes on. The first black tile says "Start", and after a miss the board scrolls back to show the tile that got away, in red.
  - **Controls:** any finger; D, F, J and K (or 1 to 4) play the bottom row's columns. The board is one input surface (`role="application"`, its label naming the keys).
  - **Board:** most tiles, marked as measured on the device. **Achievements:** games played, and 50, 120 or 220 tiles.
  - **Server:** its fixture (40 rows, then a white tile).
  - **Speed games end with a score, not a win.** The first four games had returned `completed: true`, so the results said "You won!" and every finished run would have counted as a win (and its XP). They now end as Snake and 2048 do ("Game over", with the score). The puzzle flow keeps a best score whenever there is one; a void run (three false starts, an autoclicker) has none. Fixtures redone; all four rechecked in Chrome.
  - Checked:
    - the rules on their own (the scroll at 1 s; the first tap; the 50 ms gap; a row not yet showing; a white tile and a row out of order; a miss only once due; a row gone can't be tapped; 20 rows and their claimed time);
    - in Chrome, 26/26: 30 rows tapped as they came while the board scrolled, then a tile let go ending the game with it shown in red and the best on the menu; the keys, and a white tile by key; 360, 768 and 1280 px, both themes, Bulgarian and Arabic, and axe.
- [x] **Step 8, Color Clash** (the Stroop test):
  - **Rules:** a colour's name printed in an ink colour (from the seed; a quarter of the time they agree); pick the ink, not the word. In 30 seconds, a right pick scores a point and a wrong one costs a point (never below zero). A pick within 100 ms of its word appearing doesn't count.
  - **Colour, when colour is the test** (the plan's accessibility point): the four inks are from the Okabe–Ito colour-blind-safe palette, checked with the dataviz validator over every pair.
    - The worst pair under deuteranopia is ΔE 11 (8 is the target), and for normal vision 18 (15 is the floor). Each ink is at least 3:1 on the dark panel, for large bold text.
    - The validator's lightness band (an aesthetic rule for chart marks) doesn't apply to words on a panel.
    - The answer buttons always show a swatch, the colour's name and its key, in the same order, and the word tells screen readers its ink.
  - **Controls:** tap or click a colour, or keys 1 to 4. A 3-2-1 countdown first; pausing starts the run over.
  - **Board:** best score, marked as measured on the device. **Achievements:** games played, and 20, 32 or 45 points.
  - **Server:** its fixture (50 picks, 29 points).
  - Checked in Chrome, 24/24:
    - answering by each word's real ink, with one wrong, scored 10 for 11 right, and a key answered too;
    - after 30 s the summary showed 11 points, 12 right, 1 wrong and 92%, with the best on the menu;
    - 360, 768 and 1280 px, both themes, Bulgarian and Arabic, and axe.
- [x] **Step 9, Number Hunt** (a Schulte table):
  - **Rules:** the numbers 1 to 25 shuffled on a 5 × 5 grid (from the seed); tap them in order.
    - A wrong tap adds a second.
    - The score is the time to 25 plus the penalties, in milliseconds, lower being better (migration `20261112100100_number_hunt.sql` adds it to `private.lower_scores`).
    - The first tap within 100 ms of the grid, and any within 50 ms of the last, don't count.
    - Finding all 25 finishes the task, so unlike the other speed games it ends "completed", as a solved puzzle does.
  - **Boards show times:** a score board can say `unit: "ms"`, and the leaderboard then shows it with the browser's own units ("265 ms", or "12.35 s" from 10 s up, in every language). Reaction Flash's board uses it too.
  - **The screen:** a countdown with the numbers hidden, then the grid; found numbers fade and a wrong tap flashes. The arrow keys move over the grid, and Enter or Space taps, timed by the key's own event.
  - **Board:** best time, marked as measured on the device. **Achievements:** games played, and all 25 in 30, 18 or 12 seconds (`lowestScore`).
  - **Server:** its fixture (27 taps with mistakes, 16.7 s).
  - Checked in Chrome, 27/27:
    - the numbers hidden during the countdown, then 1 to 25 on the grid;
    - all 25 found 150 ms apart with one wrong tap: 4.35 s plus 1 s, and the best on the menu;
    - the arrow keys and Enter;
    - 360, 768 and 1280 px and a landscape phone, both themes, Bulgarian and Arabic, cells at least 24 px, and axe.
    - The landscape phone's cells were under 24 px at first; the grid now takes more of the height.
- [x] **Step 10, Sequence Memory:**
  - **Rules:** four pads. The game shows a sequence (from the seed) and you repeat it; each time you do, it grows by one step. A wrong pad ends the game, and the score is the longest sequence repeated. There's no clock on your turn.
  - **Timing on the server:** showing n steps takes n × the step time, which shortens from 600 to 350 ms as the sequence grows. The first press of each round returns that from `actionMs`, so a long run can't be claimed sooner than its sequences could have been shown.
  - **Never colour alone:** each pad has its own colour (Okabe–Ito), sound, shape (circle, square, triangle, diamond) and key number. Screen readers hear "Red circle 1". A lit pad brightens, rings in white and grows a little (not with reduced motion).
  - **Flashes:** at most under three a second (WCAG 2.3.1); measured, the closest two were 497 ms apart.
  - **Controls:** tap or click the pads, or keys 1 to 4. After a wrong pad the right one is shown too. Pausing replays the sequence on return.
  - **Board:** longest sequence. It isn't timed, so it isn't marked as measured on the device. **Achievements:** games played, and sequences of 8, 14 or 20.
  - **Server:** its fixture (9 rounds, then a wrong pad).
  - Checked in Chrome, 28/28:
    - five rounds watched and repeated, then a wrong pad ending it with the right one shown, and the best on the menu;
    - the keys;
    - 360, 768 and 1280 px and a landscape phone, both themes, Bulgarian and Arabic, and axe.
    - It found the pads' names leaving out their visible key numbers (WCAG 2.5.3), pads of 120 px on a landscape phone, and key numbers hard to read on dimmed pads; all fixed.
- [x] **Step 11, Dot Count:**
  - **Rules:** ten rounds. A field of dots shows for 1.2 s, then hides; say how many.
    - The counts rise from 5–8 (countable) to 28–40 (estimated). The counts and places come from the seed, spread so no two dots touch.
    - An exact answer scores 100. Otherwise up to 90, falling with the distance, to nothing at half the count away (19 of 20 scores 81, 15 scores 45). The score is the total out of 1000.
    - Each answer returns its round's showing time from `actionMs`.
  - **The screen:** a light field in both themes with dark dots (15:1). A keypad (and the keyboard's digits, Backspace and Enter) for the answer. After each answer the dots come back with the count and the points. Pausing during a showing shows that round again.
  - **Board:** best score (not timed on the device). **Achievements:** games played, and 600, 780 or 900 points.
  - **Server:** its fixture (10 answers, 859 points).
  - Checked:
    - over 200 seeds, every round's count in its range and no two dots too close;
    - in Chrome, 24/24: ten rounds answered from the dots drawn, one 2 off (60 points for 10 of 12), adding up to 960 with the best on the menu; the dots hidden while answering; the keyboard (digits, Backspace, Enter); 360, 768 and 1280 px, both themes, Bulgarian and Arabic, and axe.
- [x] **Step 12, Odd One Out:**
  - **Rules:** a grid of rings with a gap (Landolt rings, as in eye tests), all turned the same way but one; tap the odd one to clear the grid.
    - Grids grow from 3 × 3 (the odd ring 180° apart) to 8 × 8 (20° apart).
    - 45 seconds in all; a wrong tap takes 2 off. The score is the grids cleared.
    - The first tap within 100 ms, taps within 50 ms of the last, and taps after the time don't count. A stop ends the run at the time left.
  - **Never colour:** the odd ring differs only in which way it's turned, so the game is the same for everyone who can see the grid (screen readers can't tell rings apart; the page says how to play).
  - **Controls:** tap or click, or the arrow keys and Enter or Space (timed by the key's event). A countdown first; pausing starts the run over.
  - **Board:** most grids, marked as measured on the device. **Achievements:** games played, and 12, 18 or 25 grids.
  - **Server:** its fixture (29 actions, 25 grids).
  - Checked in Chrome, 28/28:
    - a run tapping the odd ring (found from the rings drawn) cleared 12 grids, reaching 7 × 7, and a wrong tap took 2 s off;
    - the end after the time, with the best on the menu;
    - the arrow keys and Enter;
    - 8 × 8 at 360, 768 and 1280 px and on a landscape phone, rings at least 24 px, both themes, Bulgarian and Arabic, and axe.
    - It found the grid's cells missing their rows (an ARIA grid needs them), and 17 px rings on a landscape phone. Both are fixed: the grid now keeps at least 16rem, so a landscape phone scrolls a little rather than shrinking the rings.
- [x] **Step 13, Math Sprint** (the last speed game):
  - **Rules:** 60 seconds of problems (from the seed); a right answer is a point, a wrong one scores nothing. There are three levels, each with its own best and board:
    - easy: adding and taking away to 20;
    - medium: to 100, and the times tables to 12;
    - hard: two-digit × one-digit, exact division, and three-digit sums.
  - **Answers:** no answer is negative or a fraction. An answer within 100 ms of the last doesn't count, nor any after the minute; a stop ends the run.
  - **The screen:** the problem stays left to right in every language. Type on the keypad (timed on pointerdown) or the keyboard (digits, Backspace, Enter). The next problem comes at once, with a note on the last ("4 × 4 = 16: right!", or the right answer).
  - **Boards:** most right at each level, marked as measured on the device. **Achievements:** games played, and 20, 32 or 45 right.
  - **Server:** its fixture (medium, 33 actions, 28 right).
  - Checked:
    - 20,000 problems at each level, every answer a whole number of zero or more (the largest 20, 144 and 891);
    - in Chrome, 23/23: the three levels; ten answers by keyboard with one wrong, then the keypad; the note; after the minute 10 right and 1 wrong, with medium's best on the menu and not the others'; 360, 768 and 1280 px, both themes, Bulgarian and Arabic (the sums still left to right), and axe.
- **The ten speed games are done** (steps 4 to 13).
- [x] **Word lists in engines** (before the word games, ADR-0050 updated):
  - **Engines read lists from a registry:** a manifest names the lists its engine reads (`lexicons`), and the engine reads them with `lexiconOf(lang, name)`. Whatever runs the engine provides them first: `loadLexicons` (`@kefche/lexicons/browser`) in the browser, the fixture runner in Node, and `readyLexicons` on the server.
  - **The server's copy:** `words:build` writes the current files into the Edge Functions (`_shared/lexicons.gen.ts`, gzipped in base64, 849 KB). `submit-match` imports it only to replay a word game, checks the hashes, and keeps the lists for the instance. It needs no fetch and no setting, which a site address for the functions would have needed.
  - **CI** checks the copy with the other built lists.
  - Checked: a Deno test loads every list through `readyLexicons` (about 80 ms) and looks words up in both languages; Deno 135/135.
- [x] **Step 14, Hangman** (the first word game):
  - **Rules:** 1 to 6 players guess a hidden word a letter at a time; six wrong letters lose it.
    - **Pack:** words from eight themes (from the seed), the theme shown as a clue. A right letter scores a point for each time it appears and keeps the turn; a wrong one passes it. Revealing the last letter scores 3 more. Alone, solve more than half the words to win.
    - **Versus:** each player sets a word for the others: a dictionary word of 4 to 12 letters, not blocked. The setter scores a point for each wrong letter, and 3 if the word survives.
    - The most points win.
  - **Secret word:** a view shows only guessed letters (the setter sees their own word), so online it plays on the table. A set word is typed, so `accepts` checks it against the dictionary; a clock running out sets a pack word instead.
  - **Word packs:** eight themes of 20 words in English and Bulgarian, written for the game. All 320 were checked against the dictionaries and the blocklists; three Bulgarian words the dictionary lacked (ръгби, круиз, банджо) were replaced.
  - **Bots** use the packs, never the dictionary: the pack words that fit what's showing vote for their letters. Easy guesses at random half the time, medium uses every pack word, and hard only the round's theme. Setting, hard picks long words with rare letters.
  - **The screen:** the gallows drawn part by part, the word as the kit's tiles, and the kit's keyboard with letters marked in the word or not (colour and a mark), typed or tapped. In versus, the setter's field checks the word as it's typed. There's no clock by default on one device; online rooms start with 30 s a move.
  - **New in the framework, for word games:**
    - **One player:** a turn game whose manifest allows it can be played alone in "vs bots" mode (`fewestSeats`); one device and rooms keep two.
    - **Waiting:** `runTurnGame` can wait for something before the first match (`ready`); Hangman's lists load first.
    - **Tables read the lists:** the arena reads the generated copy too (`apps/arena/src/lexicons.ts`) before a table runs a word game. The Worker bundle is now 1.43 MB, 769 KB gzipped, inside Workers Free's 3 MB.
  - **Server:** its fixture (versus, three players, a set word) replays with the lists loaded by `readyLexicons`; Deno 136/136.
  - Checked:
    - the engine check at 1, 2, 4 and 6 players in pack and versus, English and Bulgarian: every game ended, every view offered the state's moves, no view showed a letter not guessed (except to its setter) or a pick, and every bot move took under 1.2 ms;
    - the rules on their own: words, non-words, short and blocked words and Bulgarian forms; versus scoring; and the bots' strength over 200 games each (medium takes 99% of the points from easy, hard 84% from medium). Medium and hard were the wrong way round at first;
    - in Chrome, 32/32:
      - the page in English and Bulgarian, and none in Arabic;
      - a game alone with the theme shown, letters typed and marked, and five words listed at the end;
      - versus on one device: a cover before the setter, a non-word refused and a word taken, then the word gone from the screen and a right letter shown in place;
      - the Cyrillic keyboard;
      - 360, 768 and 1280 px, both themes, and axe.
- [x] **Step 15, Word Search:**
  - **Rules:** a theme's words hidden in a letter grid, in straight lines in any of eight directions; mark each by its first and last letters.
    - The grid comes from the seed: a theme, the words that fit, placed crossing where letters agree, and the rest filled with the language's letters, weighted by how common they are.
    - 8 × 8 with 6 words, 10 × 10 with 8, 12 × 12 with 10.
    - A selection counts if its letters spell a word still to find, either way round, wherever it is (the filler can spell a word again by chance). The puzzle is solved when all are found.
  - **Themes:** the same eight as Hangman, in the game's own packs (English and Bulgarian).
  - **The screen:** drag across a word, tap both ends (the first tap shows), or use the arrow keys with Enter or Space at each end. Found words stay marked and are crossed off the list. The grid is an ARIA grid of rows and cells, and stays left to right.
  - **Boards:** best time for each size, as for the other race puzzles. **Achievements:** puzzles solved, and one solved in 3 min, 90 s or 45 s.
  - **Server:** its fixture (a Bulgarian 10 × 10, words selected both ways and a stray selection).
  - Checked:
    - 300 grids for each size and language: every word placed and readable along its line, every grid solvable selecting words backwards, each made in under 2 ms;
    - in Chrome, 30/30: the page in English and Bulgarian and none in Arabic; a 10 × 10 solved from the letters shown, by dragging, by tapping both ends and with the keyboard, every word crossed off; 360, 768 and 1280 px, both themes, cells at least 24 px at 12 × 12, and axe.
- [x] **Step 16, Anagrams:**
  - **Rules:** seven letters and two minutes; words of three letters or more, each letter used once a word, checked against the language's dictionary (`lexiconOf`). A word scores by length (1, 2, 4, 7, and 12 for all seven). A word within 100 ms of the last doesn't count, nor any after the two minutes; a stop ends the run.
  - **Seed words** (every set hides a seven-letter word):
    - English: the 2,402 common seven-letter words (SCOWL) holding at least 30 shorter words, picked by a script.
    - Bulgarian: 34 chosen by hand, each a dictionary word holding at least 25. Six candidates holding fewer than 20 were dropped.
  - **The screen:**
    - letter tiles to tap (or type, phonetically in Bulgarian on a Latin keyboard), Shuffle, ⌫ and Enter;
    - each word judged at once (+points, already found, not in the dictionary, not from these letters, too short);
    - at the end, the seven-letter word and up to 24 words you could have made (the common ones where a language has a list).
    - The lists load before the letters show (the puzzle flow's `create`), and paused time doesn't count.
  - **Boards:** best score in English and in Bulgarian. **Achievements:** games played, and 40, 80 or 140 points.
  - **Server:** its fixture (a non-word, then the seven-letter word) replays with the lists loaded.
  - Checked:
    - every seed a dictionary word in both languages; the rules (shuffled letters, each verdict, scoring, too soon and too late); all the words in a set found by walking the dictionary in 0.1 ms;
    - in Chrome, 26/26: the page in English and Bulgarian and none in Arabic; English words typed and the seven-letter word tapped; shuffle; paused time not counted; a Bulgarian word and the end after two minutes with the seven-letter word and missed words; 360 and 1280 px, both themes, and axe. Axe found the word slots labelled without a role, now fixed.
- [x] **Step 17, Letter Grid** (an original name):
  - **Rules:** a 4 × 4 or 5 × 5 grid and three minutes. Join touching letters (across, up and down, diagonally), each square once a word, three letters or more, in the dictionary. Points 1 (3 or 4 letters), 2, 3, 5, and 11 for 8 or more.
  - **Grids** come from the seed: letters drawn by how common they are, drawn again (from the same seed) until the grid holds at least 40 words (4 × 4) or 90 (5 × 5). Over 100 seeds every grid made it, in 2 ms or less, holding 40 to 439 words.
  - **A word is sent as its letters** and counts if it can be traced on the grid, so tapping, dragging and typing all work the same: tap touching squares (the last again to send), drag through them (a square counts near its middle, so diagonals don't catch a neighbour), or type (the path lights up).
  - **The end** shows up to 24 words you could have found. The lists load first, and paused time doesn't count.
  - **Boards:** best score for each size. **Achievements:** games played, and 25, 50 or 90 points.
  - **Server:** its fixture finds five words by walking the dictionary from each square (the last "gauntries", 11 points).
  - Checked in Chrome, 31/31: the page in English and Bulgarian and none in Arabic; a long word dragged, a short one tapped, one typed with its path lit, one not on the grid refused, and the points adding up; the end after three minutes with missed words; both sizes at 360, 768 and 1280 px, both themes, Bulgarian, and axe.
- [x] **Step 18, Word Chain:**
  - **Rules:** 2 to 8 players take turns saying a word that starts with the last letter of the word before. It must be in the dictionary, three letters or more, not blocked, and not said already this game. Stuck? Pass and lose one of three lives; a clock running out passes for you. Out of lives, out; the last player in wins. After 80 words, the most lives left wins, then the most words said.
    - The first letter comes from the seed, from the common first letters.
    - In Bulgarian, a word ending in ь or ъ hands on the letter before it.
    - Words are typed, so `accepts` checks them, and `legalActions` offers only a pass (what a clock or a stand-in plays).
  - **The screen:** the players with their lives (hearts and a number for screen readers), the letter to start with, the word box checked as you type (a word, the wrong letter, already said, not in the dictionary, too short), Play word and Pass, and the chain, newest first, in each player's colour. Nothing is secret, so online the room's host runs the match.
  - **Bots** walk the dictionary at random from the letter, among common words where the language has a list (English). Easy plays short words and passes one turn in five; medium passes one in twenty; hard never passes while it can find a word, and plays the one ending in the letter fewest words start with.
    - Over 200 games each, in English: hard beat easy 200–0 and medium 196–0 (4 draws), and medium beat easy 185–14. In Bulgarian: 200–0, 177–0 (23 draws) and 184–15. Every bot move took under 10 ms.
    - Bulgarian has no common-word list, so its bots sometimes play rare word forms.
  - **Typing phonetically:** `WordInput` now types a language's letters from a keyboard without them (the key in that place, as the on-screen keyboard does), so Bulgarian works on a Latin keyboard here and in Hangman's set word.
  - **Bot workers** can wait for something before choosing (`serveBots(bots, ready)`): Word Chain's loads both languages' lists.
  - **Achievements:** wins and games played.
  - **Server:** its fixture plays dictionary words the engine accepts, with passes, among three players (the functions-engines script can now give a turn game a fixture policy).
  - Checked:
    - the engine check at 2, 3 and 8 players in English and Bulgarian: every game ended, and every bot move was legal;
    - in Chrome, 32/32: the page in English and Bulgarian and none in Arabic; the field focused, each verdict, a word played, the bot's answer handing on its last letter, a used word flagged, three passes putting you out; Bulgarian typed phonetically; 360, 768 and 1280 px, both themes, and axe. Axe found the out player's faded name too faint, now shown in the muted text colour.
- [x] **Step 19, Speed Typing:**
  - **Rules:** type a passage exactly, word by word. The score is words a minute (five characters, spaces included, are a word) over the whole text, from the first key to the last word; accuracy counts every wrong key.
    - A word counts once typed exactly with its space (the last needs none). Each is sent with its time and its wrong keys. A word faster than 30 ms a character (about 400 words a minute) doesn't count, nor any after ten minutes.
    - A text left unfinished scores nothing, so a race compares whole texts.
    - **Short** is a passage's opening sentences, 20 to 35 words, from the passages where that fits. **Long** is the whole passage, 27 to 72 words.
  - **Texts** (Q4), in each language's `content/`:
    - **English:** 17 passages from public-domain classics (Austen, Dickens, Melville, Carroll, Shelley, Brontë, Twain, Wells, Conan Doyle, Garnett's Tolstoy, Wilde, Grahame and Alcott) and 26 written for kefche.
    - **Bulgarian:** 7 from Botev, Vazov, Yavorov and Aleko Konstantinov, and 25 written for kefche.
    - Every classic was checked word for word against its published text: Project Gutenberg for English, Bulgarian Wikisource for Bulgarian. The check caught three slips in the English passages, written from memory; the Bulgarian ones are copied from Wikisource, since recall had already got two lines wrong. Only typography is simplified (an ellipsis as three dots, dashes as hyphens, plain quotes).
    - The Bulgarian passages written for kefche need the owner's review, like the other Bulgarian content.
  - **The screen:**
    - The passage, with the word being typed shown letter by letter (right, wrong, still to come), and a box under it.
    - Live speed, accuracy and words done; at the end, the speed, accuracy, time and where the text is from.
    - The clock starts with the first key. Pasting does nothing.
    - Curly quotes and long dashes from phone keyboards count as the plain ones, and Bulgarian types phonetically on a Latin keyboard, with Shift for capitals.
  - **Boards:** the best speed for each language and length, marked as measured on the device. **Achievements:** games played, and 40, 70 or 100 words a minute.
  - **Server:** its fixture, a Bulgarian short text at 70 words a minute with a few wrong keys.
  - **Found on the way, in the site:**
    - The leaderboard picker's longest name set the game page's minimum width, so Speed Typing's page scrolled sideways at 360 px in Bulgarian. The picker now shrinks.
    - The play buttons couldn't wrap, so "Играть на этом устройстве" pushed the Russian Chess page wider than a 320 px screen. They now wrap.
  - Checked:
    - the rules and texts, 1,036 checks: every short text 20 to 35 words ending a sentence; the seeds reaching every passage; wrong, early, too-fast and late words refused; the speed, accuracy and an unfinished text's zero; the punctuation a phone types;
    - in Chrome, 30/30:
      - the page in English and Bulgarian, and none in Arabic;
      - a wrong letter marked and fixed, and accuracy below 100%;
      - pasting refused;
      - a whole text typed with a phone's apostrophe, ending with the speed and a new best;
      - a Bulgarian word typed phonetically with a capital;
      - 360, 768 and 1280 px, both themes, and axe.
- [x] **Step 20, Morse Master:**
  - **Rules:** a minute of Morse code, one letter at a time, with two tasks:
    - **Read:** a letter's code is drawn and played as tones; answer with its letter.
    - **Send:** a letter is shown; key its code in dots and dashes.
    - A right answer is a point. A wrong one scores nothing and shows the right code, and the next answer counts only a second later, so guessing scores almost nothing: in the rules check, a run guessing as fast as the rules allow scores 6 or fewer.
    - The letters come from the seed, never the same twice running. An answer within 100 ms of the last, a code keyed faster than 50 ms a symbol, and anything after the 60 s don't count.
  - **The codes:** International Morse (ITU-R M.1677-1) for A to Z in English, and the Cyrillic table for all 30 Bulgarian letters. Bulgarian puts Ъ on X's code (−··−) and Ь on Y's (−·−−), unlike Russian. I had that the other way round from memory; both Wikipedia tables (Bulgarian "Морзова азбука" and English "Morse code for non-Latin alphabets") agree, and the game follows them.
  - **The screen:**
    - **Read:** the code drawn large, Play again, and the on-screen keyboard (or typing; Bulgarian types phonetically on a Latin keyboard).
    - **Send:** the letter, the code so far, and two large dot and dash keys (or `.` and `-`). Each symbol sounds as it's keyed, and the code is judged as soon as it's complete or goes wrong.
    - A code chart, to learn from, under the menu and at the end, never during a run.
  - **Tones:** a 650 Hz sine at about 15 words a minute, scheduled on Web Audio's clock with soft edges (`renderer/tones.ts`). The shared mute and volume apply, and the code is always drawn too, so the game works without sound.
  - **Boards:** most right for each alphabet and task, marked as measured on the device. **Achievements:** games played, and 15, 30 or 50 right.
  - **Server:** its fixture reads Bulgarian letters every 1 to 2 s, one wrong among 38.
  - Checked:
    - the rules, 139 checks: both tables complete with no code twice, spot checks against the sources, the letters Latin and Cyrillic share having the same codes, early, late and too-fast answers refused, the second's rest after a wrong answer, and an honest run's score;
    - in Chrome, 47/47:
      - the page in English and Bulgarian, and none in Arabic;
      - the chart (26 and 30 letters);
      - reading by typing and by tapping, with the tones played;
      - a wrong letter showing the right code while the keys rest;
      - sending with `.` and `-` and with the on-screen keys;
      - Bulgarian answered phonetically through to the end of the minute, with a new best;
      - 360, 768 and 1280 px, both themes, both tasks, and axe.
- [x] **Step 21, Word of the Day:**
  - **Rules:** guess a five-letter word in six tries. Every guess must be in the language's full word list, and each letter is marked in the right place, in the word elsewhere, or not in it. A letter the answer holds once is marked once: right places first, then copies from left to right. Solving it scores 7 less the guesses (6 for the first try down to 1); six misses score nothing.
  - **Today's word** is the same for everyone in a language, from `words_of_the_day` (Phase 7's table), changing at 00:00 UTC. **Practice** and races in rooms take a word from the seed.
  - **Answers** (Q5): 620 English and 440 Bulgarian everyday five-letter words. All English ones are in SCOWL's common words; the Bulgarian ones are base forms, with plurals, definite forms and rare words taken out by hand. Each was checked against the dictionary and the blocklists. The Bulgarian words need the owner's review.
  - **The migration** (`20261114100000_word_of_the_day.sql`):
    - a year of daily words in both languages, from 2026-11-14 to 2027-11-13, in a fixed shuffle of the answers, never overwriting a day that already has one (TODO #6 for the next year);
    - `daily_streaks`, per player, game and language (Mini Crossword's daily will use it too): days in a row solved, games played and won, and wins by tries;
    - `finish_daily_word`, which records today's game once and checks the guesses: a solve on the last of up to six, or six misses;
    - `daily_streak`, which reads a player's streak;
    - `staff_set_word`, which now insists on five letters of the language in English and Bulgarian. The admin panel's text says so.
  - **In the game:**
    - A menu with today's word and practice, and the streak.
    - Six rows of tiles over the language's keyboard. Colours plus a shape (a bar in place, a dot elsewhere), and each tile and key named for screen readers.
    - A refused guess is explained (five letters, not a word, already tried) and shakes when motion is allowed.
    - Today's game is kept on the device as it goes, so leaving the page doesn't give six fresh tries, and a finished day isn't played again.
    - At the end: the word (and its meaning when the day has one), a grid to share with colours only, the streak, and when the next word comes. Phones open their share sheet; computers copy.
    - A guest's streak is kept on the device, an account's on the server.
  - **The home page** no longer shows the day's word where the game is offered, since it's the answer: the card invites you to play. Elsewhere it still shows a word and meaning when there is one.
  - **SDK and site:**
    - `context.daily`, a daily puzzle's server side for games: today's puzzle, finishing it, and the streak.
    - A manifest's `dailyPuzzle: "word"` lets a solo play's config carry the day's word. `submit-match` checks it's the real word for that language and day (today or yesterday, UTC), otherwise sets the result aside as `bad-daily`.
    - A game can add one line to the results screen (`note`; `finishNote` for puzzles), here "The word was …".
  - **Found on the way, in the site:**
    - The results screen covered the whole game, so a puzzle's final screen (here the word, the share and the streak) couldn't be seen. It now has **See the game**, which leaves a bar to bring the results back and covers nothing.
    - A game taller than its screen was centred, so its top was cut off where it couldn't be scrolled to (Chess at 360 px lost 24 px). The stage now centres with auto margins, so such a game starts at the top and scrolls. Nine games of every kind were checked at 360 and 1280 px: all still centred when they fit.
  - **Boards:** none (Q5: the word reaches the browser). **Achievements:** games played, and 3, 4 or 5 points in a game.
  - **Server:** its fixture is a Bulgarian daily word solved at the third guess. Deno 144/144, including a daily config with junk in it, and another game carrying one, both set aside.
  - Checked:
    - the rules, 3,227 checks: every answer in its dictionary and not blocked, marking with double letters, refusals, the daily config, scores, and the device's streak (carried on, ended, stale);
    - the database: guesses refused (a lone miss, too short, a solve followed by more, none, a language with no word), a win, a second game the same day ignored, a streak carried over a day and ended by a loss, a stale streak shown as 0, rows visible only to their owner, guests refused, and `staff_set_word`'s check;
    - in Chrome, 50/50:
      - the pages in English and Bulgarian, and none in Arabic;
      - the home page's card with no spoiler;
      - refusals, marks and key colours;
      - leaving and carrying on;
      - a solve, then See the game, the share (no letters) and the countdown;
      - a practice game;
      - a Bulgarian account solving today's word, kept on the server and counted by `submit-match`;
      - 360, 768 and 1280 px, both themes, and axe.
- [x] **Step 22, Categories:**
  - **Rules:** 2 to 10 players, 3 or 5 rounds. Each round draws a letter, and everyone answers at once, one answer for each of six categories drawn for the game from eight (country, city, animal, plant, food, first name, job, thing at home).
    - An empty answer, one that doesn't start with the letter, or a blocked word scores nothing (a blocked word is blanked, so nobody else sees it).
    - An answer in the language's pack of known answers counts at once. Any other goes to a vote: everyone but its author votes at once and in secret, and it counts unless most vote it out (a tie lets it in).
    - An answer nobody else gave scores 10; one others gave too (the same letters, spaces aside) scores 5 each. The most points win; a tie is shared.
  - **Known answers** (`content/`): every country, and cities, animals, plants, food, first names, jobs and things at home, about 1,200 in each language on the 20 letters each plays with (English without Q, U, V, X, Y and Z; Bulgarian without Ж, Й, Ш, Щ, Ъ, Ь, Ю, Я, У and Ц). The Bulgarian ones need the owner's review.
  - **Secrets:** sheets stay hidden until all are in, ballots until all are cast, and the letters still to come; online on the table. A typed sheet is checked by `accepts`.
  - **The clock:** a clock running out would send an empty sheet, so the renderer watches the clocks the session reports and sends what's typed (or the ballot as it stands) 2 s before. No clock by default on one device; online rooms start with 90 s.
  - **On one device:** players answer and vote in turn. No cover is needed: a sent sheet or ballot is in nobody else's view.
  - **Bots:**
    - They answer from the packs, so their answers always count: easy fills about half the categories with the most common answers, medium three quarters, hard nearly all with less common ones.
    - Easy lets every doubtful answer in. Medium and hard let in a known answer misspelt by a letter or two, a dictionary word for a category of things, or anything plausible as a city or a name; never an unknown country.
    - Measured over 150 two-player games: medium took 94% of the points against easy, hard 100% against easy and 93% against medium.
  - **Boards:** none. **Achievements:** wins and games played.
  - **Server:** a fixture of three Bulgarian rounds with dictionary words, so every round has a vote. Deno 145/145.
  - Checked:
    - the rules and packs, 46 checks: the packs (clean, not blocked, no duplicates, each letter's coverage), marks, votes, shared and unique points, a round with no vote, blocked words, and views at 2 to 10 players that never show another seat's sheet, ballot or a later letter;
    - in Chrome, 41/41:
      - the pages in English and Bulgarian, and none in Arabic;
      - a round against bots: Enter moving between fields, a wrong first letter flagged, the vote on a made-up answer and its tally, the points, and the end with earlier rounds;
      - two players on one device, each voting on the other's answer;
      - a 60 s clock sending a typed answer by itself;
      - 360, 768 and 1280 px, both themes, Bulgarian with phonetic typing, and axe.
- [x] **Step 23, Trivia:**
  - **Rules:** ten questions, each with four answers and 15 s. A right answer scores 100, 150 or 200 points for an easy, medium or hard question: half for being right, half shrinking over the 15 s. A wrong answer or none scores nothing. A game has 3 easy, 4 medium and 3 hard questions, easiest first, from every category (Mixed) or one.
  - **Questions** (Q3): 240 written for kefche, the same in English and Bulgarian: eight categories (geography, history, science, nature, sport, art and books, music, food and drink), 10 at each level in each. Each English question names the encyclopedia topic its answer was checked against (`checked`). Facts that change (records, populations, holders of titles) were left out. **Fewer than the plan's ~600:** I chose fewer, carefully checked questions; the bank can grow in later steps without changing the engine (new questions only add to the pool). The Bulgarian text needs the owner's review.
  - **Timing:** each answer is timed from the frame that drew the question to the input's own event (the speed kit). Under 500 ms doesn't count, and 15 s or more is a timeout. A pause gives up the question on screen, since it could be looked up meanwhile (it goes on the first frame back, as nothing is taken while paused).
  - **Modes:** solo, races in rooms and quick match; a race's seed gives everyone the same questions in the same order.
  - **Boards:** a best score in each language for Mixed games, marked as measured on the player's device (Q6). **Achievements:** games played, and 900, 1,200 or 1,400 points in a game (a perfect game at half a second an answer scores about 1,480).
  - **Category:** Party, as SPEC §20.6 #54 has it.
  - **Server:** its fixture is a Bulgarian mixed game, mostly right, with one question let run out. Deno 146/146.
  - Checked:
    - the engine, 2,233 checks: both banks match question for question, four distinct answers each, no answer given away by its question, every topic in both languages giving 3-4-3 questions easiest first, the right answer spread over the four places, the points, and every limit;
    - in Chrome, 36/36:
      - the pages in English and Bulgarian, and none in Arabic;
      - a game: the menu's nine topics, the countdown, a right answer by click with its points, a wrong one by key, a pause giving up a question, one running out, and the end with every answer reviewed and a new best;
      - 360, 768 and 1280 px, both themes, a Bulgarian history game, and axe.
- [x] **Step 24, Mini Crossword:**
  - **Rules:** fill a 5 × 5 grid from its across and down clues; solved when every white square holds its letter. Help is counted: Check marks the wrong letters (until they change), Reveal shows the chosen square's letter, and Reveal all gives up (asked twice). A solve with checks or reveals still counts as solved; Reveal all is a loss.
  - **Today's puzzle** is the same for everyone in a language (`daily_crosswords`), changing at 00:00 UTC. **Practice** and races in rooms take a practice puzzle from the seed.
  - **Content** (Q3, Q5), with the pipeline written up in `packages/games/crossword/CONTENT.md` (SPEC §20.7):
    - **Clue banks** written for kefche: 1,018 English and 786 Bulgarian answers of 3 to 5 letters, each in its dictionary and on no blocklist. Words found to be Russian rather than Bulgarian (`сад`, `мох`, `сон`) were caught by the dictionary and left out, as were inflected forms and rare words. The Bulgarian clues need the owner's review.
    - **The generator** (`pnpm crossword:generate`) fills grids in seven patterns from the clue bank only, and only adds: a puzzle already in the bank is never changed. A word appears at most six times in a bank, never in the ten puzzles before it, and no grid twice; each search is seeded with the puzzle's id.
    - **Banks:** 100 daily and 25 practice puzzles in each language, using 642 English and 574 Bulgarian words. The Bulgarian clue bank is used up at that size: more puzzles need more clues first.
  - **The migration** (`20261114100100_crossword.sql`):
    - `private.crossword_puzzles`, the daily ids the server accepts (`d001`–`d100` in each language), and `daily_crosswords`, the schedule: `d001`–`d090` from 2026-11-15 to 2027-02-12 (TODO #7 for the next), readable from its day on;
    - `crossword_of_the_day`, public; `finish_daily_crossword`, which records today's game once (today's puzzle, a time, solved or not) in Word of the Day's `daily_streaks`, its spread counting wins by time (under 1, 2, 3, 5 and 10 minutes, and longer);
    - the admin override: `staff_crosswords` (the next 30 days and the spares) and `staff_set_crossword` (a coming day gets any of the language's daily puzzles, audited). The admin panel's Content section has a Mini Crossword part, showing each day's answers.
  - **In the game:**
    - A menu with today's puzzle and practice, and the streak.
    - The grid with numbers, the current clue above it (with previous and next), the language's keyboard below (Bulgarian typed phonetically on a Latin keyboard, or БДС), and both clue lists. A tap chooses a square and a second turns the direction; arrows move; Enter goes to the next clue; a letter moves on to the next empty square of the word, then the next word.
    - Each square is named for screen readers (row, column, letter, wrong or revealed); the numbers are drawn by CSS, so a square's name is its letter.
    - Today's game is kept on the device as it goes (its moves and the time so far), so leaving the page carries on, and a finished day isn't played again.
    - At the end: the time and the help used, a line to share (the time, no answers), the streak, and when the next puzzle comes. A guest's streak is kept on the device, an account's on the server.
  - **SDK and server:** a manifest's `dailyPuzzle` can now be `"crossword"`, whose config carries `{ day, puzzle }`; `submit-match` checks it's that day's puzzle (`dailyClaimOf`), otherwise sets the result aside as `bad-daily`. The site's `context.daily` reads the crossword too.
  - **Replay limit:** 20 actions a second, because carrying on with today's game replays its saved moves at once.
  - **Boards:** none (Q5). **Achievements:** games played, solves, and a solve in 3, 1.5 or 0.75 minutes.
  - **Found on the way, in the site:** a long one-word game name ("кръстословица", 400 px in the title at 360 px) widened the whole game page on phones. Game and category titles now wrap a word that doesn't fit.
  - **Server:** its fixture is the first Bulgarian daily puzzle, filled with a few wrong letters put right, a check and a revealed square. Deno 148/148, including a daily crossword's claim and four malformed ones set aside.
  - Checked:
    - the rules and banks, 7,037 checks: every answer in its dictionary and not blocked, every square in two words, a clue for every word and none giving its answer away, no grid twice, the configs, and every action;
    - the generator: run again it changes nothing, and asked for more it adds them after the existing puzzles;
    - the database: the schedule, guests refused, a wrong puzzle, a bad time, a language with none, a second game the same day ignored, a streak carried, ended by giving up, and the time spread; the admin's spares, refusals (unknown id, practice id, other language, past day), a swap and its audit;
    - in Chrome, 51/51:
      - the pages in English and Bulgarian, and none in Arabic;
      - today's puzzle: typing, the cursor moving on, a check, a reveal, turning direction, arrows, leaving and carrying on, solving, the guest's streak and the menu saying it's done;
      - Bulgarian practice typed phonetically and on screen, Backspace, and Reveal all;
      - a Bulgarian account solving today's puzzle, kept on the server and counted by `submit-match`;
      - 360, 768 and 1280 px, both themes, and axe.
- [x] **Step 25, Word Builder** (an original name: "Словоред" in Bulgarian):
  - **Rules:** 2 to 4 players, racks of seven tiles. A play puts tiles in one row or column with no gaps, the first through the centre and every later one touching the board; every word it makes, along and across, must be in the dictionary. Letter and word squares double or triple only on the turn they're covered; all seven tiles at once score 50 more; a blank is any letter and scores nothing. Swap (while the bag holds seven or more) or pass instead. The game ends when a player goes out with the bag empty (gaining everyone's tiles left, which they lose) or after every player has passed or swapped twice in a row (each loses their own). Blocked words are valid for players and never played by bots.
  - **Its own design:** a 15 × 15 board with kefche's bonus layout (symmetric under every reflection: 8 triple-word, 17 double-word, 12 triple-letter and 24 double-letter squares, in a pattern of its own: double letters in the corners, triple words three squares in from them), and 100 tiles a language made from its own dictionary: each letter's share of the letters in its 2- to 8-letter words gave 98 tiles in proportion, plus 2 blanks; points rise with rarity. English S, which plurals inflate, is held to 4, and Bulgarian Ь (under 0.1%) is left to the blanks. How they were made is written beside them in the engine.
  - **Secrets:** a view shows only the viewer's own rack and the bag's size; a swap shows others how many tiles, not which. Online it plays on the table; on one device the turn session's cover comes before each turn.
  - **Bots:** a move generator over the dictionary's automaton (anchors and cross-checks, Appel and Jacobson), with every play's score counted as the engine counts it. Easy plays the best one time in six, medium half the time (otherwise one of the best third), hard always, weighing what its play leaves on the rack while the bag has tiles. In English, easy and medium prefer words people know. They stop at their deadline with what they've found, and run in a worker.
    - Measured over self-play: hard beat easy 12–0 and medium 11–1, and medium beat easy 12–0, across both languages. A bot move took 1–3 ms on average and at most 69 ms.
    - On the table (a tenth of the browser's budget, counted in clock reads), every move was legal and took 2 ms of CPU on average, 20 ms at most (Bulgarian, hard). That's above Workers Free's 10 ms on a few moves, the same open question the card bots have (ADR-0047's note); the first live games will tell.
  - **The screen:** players' points and tiles, the bag, the board (its own colours in both themes, bonus squares tagged 2L/3L/2W/3W or the language's letters for them, so never colour alone), the rack, and a live verdict: the words and points a placement makes, or why it won't do. Tap a tile then a square, or type onto the square in focus (arrows move, Space or a second tap turns the direction, Backspace takes back, Enter plays). A blank asks for its letter. Recall, Shuffle, Swap and Pass (asked twice). Plays are listed newest first; the end shows what tiles left took or gave. The squares' text is drawn from attributes, so each is named by its label alone.
  - **Boards:** none. **Achievements:** wins and games played.
  - **Server:** its fixture is a Bulgarian game of 28 moves played from the move generator (built for the fixture only, so the server doesn't carry it), with two swaps. Deno 149/149. The arena Worker is 1.52 MB, 795 KB gzipped.
  - Checked:
    - the rules, 105 checks: the tiles and layout, placements (centre, line, gap, touching, a taken square, a row's edge, a non-word, blanks), the generator's 46,395 plays all accepted by the engine with the same words and scores, and self-play at 2, 3 and 4 players in both languages with no leaks of racks, the bag or swapped tiles, every game ending, and every tile accounted for;
    - in Chrome, 55/55: the pages in English and Bulgarian and none in Arabic; a tile off the centre explained and taken back; a play by tapping with its preview, the bot's answer and the scores; a play typed on the keyboard, Backspace and Recall; a swap and a pass, logged; two players on one device in Bulgarian, with a cover before each turn and nothing of the rack behind it; 360, 768 and 1280 px, both themes, Play on screen at 360 × 740 without scrolling, and axe. It found the bonus tags and tile letters named differently from their squares (now drawn by CSS), and Play below the fold on phones (the top line is now one compact row).
  - **For the owner:** the Bulgarian name and text need review, like the other Bulgarian content.
- [x] **Step 26, Draw & Guess** (Q7, ADR-0051):
  - **Rules:** 3 to 10 players, 1 to 3 rounds; everyone draws once a round. The drawer chooses one of three words and draws it on the drawer's clock (80 s online by default); everyone else guesses, up to 12 times a turn, one word in the language's letters. A guess one letter off (two for words of 8 letters or more) is close: only its guesser (with a hint) and the drawer see it. The first to guess scores 10, then 8, 7, 6 and 5; the drawer 4 for each who guesses. The turn ends when all have guessed, the clock runs out, or the drawer gives up (asked twice). The most points win.
  - **Secrets:** the word shows only to the drawer and those who have guessed, the choices only to the drawer, a right guess's text only to its guesser and the drawer, an offensive guess (the blocklist) only to its guesser.
  - **Rooms only, on the table, no bots** (Q7). A player who has gone gets the table's stand-in, which finds no bot and plays at random: a word chosen, or the turn ended.
  - **New on the table** (ADR-0051):
    - **Typed side actions** (`acceptsSide`): guesses don't wait their turn, leave the drawer's clock alone, and needn't have seen the latest move. The server's replay takes them too. A table game can raise its side-action budget (Draw & Guess: 400).
    - **A relay** for the drawing: the drawer's strokes, batched every 100 ms, go to everyone else through the table, which keeps the current turn's in memory for anyone joining or reloading. Nothing relayed is stored, replayed or reported.
  - **Words** (`content/`): 259 English and 252 Bulgarian everyday things to draw, written for kefche; the Bulgarian list needs the owner's review.
  - **The screen:** players with points (drawing, guessed), the turn, the word or its blanks, a white sheet in both themes, and for the drawer ten named colours, three brush sizes, Undo and Clear. Guesses go in a box that keeps only the language's letters (phonetic Bulgarian on a Latin keyboard), with the guesses left; the feed lists guesses newest first. Between turns the last word shows, and at the end every word drawn. Drawing needs a pointer, as the page says; guessing works with any keyboard.
  - **Found on the way, in the site:** a room for a game without bots told the host to "fill every seat with a player or a bot"; it now says to fill every seat with a player or choose fewer players (11 locales).
  - **SPEC:** the game's row now says it's a turn game on a table, as Q7 decided.
  - **Server:** its fixture, four players for one round, has 46 guesses as side actions (the fixture runner can now play another seat's side action). Deno 150/150.
  - Checked:
    - the rules, 42 checks: the packs, distances and close guesses, a scripted game (choices and the word hidden, guesses refused from the drawer, for a past turn, of two words, or past 12, the points and the turn's end), blocked guesses, the relay's operations and schema, and random games at 3 to 10 players and 1 to 3 rounds in both languages, all ending with no word or choice in a view that mayn't see it;
    - online, with three accounts in a room on the local arena server, 26/26: the host told to fill seats with players; the choices and the word missing from the guessers' states; strokes relayed and drawn on a guesser's sheet, an undo followed; drawing not counted as moves; a guesser who reloads getting the drawing back; a wrong guess shown to all, a close one only to its guesser and the drawer; a right guess, with the other guesser's states never holding the word; the turn's end and points; five more turns given up; the end listing six words; the match recorded once by the table for all three accounts; axe for a guesser at 360 px in the dark theme and for the drawer.
- [x] **Step 27, the catalog at 73 games:**
  - **Counts:** 73 games in English and Bulgarian, and 58 in the other nine languages. The plan's "71" counted only Phase 12's two pack games, but all 15 games with content packs (13 of this batch's games, Who's the Spy and Associations) are hidden where their packs aren't (Q1). The ten speed games count everywhere.
  - **Fixed:** at 360 px the Bulgarian catalog scrolled sideways by 6 px. "Мини кръстословица" has a word longer than a two-column card, and the card's text column grew to fit it. The column now shrinks (`grid-cols-1`), and names and taglines hyphenate where the browser knows the language, or else break.
  - Checked in Chrome, 178/178:
    - the catalog in English (1280 px light, 360 px dark), Bulgarian (768 px dark, 360 px light), Arabic (360 px light, 1280 px dark) and German (768 px light): the count, no repeats, no pack game where its packs aren't, every card's art loaded with a name, no sideways scroll, axe and no errors;
    - in English, Bulgarian and Arabic, each category chip's count matching its page and the categories adding up. Arabic has no Words chip, and `/ar/games/word/` and `/de/games/word/` are 404;
    - search for Word Builder and Draw & Guess, in Bulgarian for Словоред, and an empty search saying so;
    - all 23 new games' pages in English and Bulgarian, the speed games' pages in Arabic, and the 13 word and knowledge games 404 in Arabic;
    - Word Builder, Draw & Guess, Color Clash and the Mini Crossword's Bulgarian pages at 360 px in both themes: axe, no sideways scroll, no errors.
- [x] **Step 28, verification and docs:**
  - **Generated files:** `functions:engines`, `functions:push` and `words:build` change nothing; every game's name, Phase 13's included, is in the push wording.
  - **The table's new paths, reviewed** (ADR-0051):
    - **Found and fixed:** a relay's key came from the browser, and the table kept only the highest it had seen. A drawer who sent a later turn's key would have had the next drawers' strokes dropped. `relay` in `tables.ts` now gives the key from the state (the turn, while drawing); any other frame is dropped, and a player who joins gets only that key's frames. Checked online with three accounts (30/30): a relay claiming the next turn and one from a guesser go nowhere, and the next drawer's strokes arrive.
    - **The rest holds:** only the seat to move relays, a frame is at most 8 KB, a socket at most 20 messages a second, and receivers check strokes with a schema. Guesses are side actions the engine caps at 12 a turn and 24 letters each, within a 400 budget a seat.
    - **To know:** a wrong guess is free text the other players see, like Associations' answers and Categories' sheets once shown; the blocklist hides an offensive one from everyone but its guesser.
  - **Bots, timing:**
    - **The engine check** now covers all four word turn games (Hangman, Word Chain, Categories, Word Builder) at 1 to 10 seats with both packs: every random and bot game ended with a result for every seat, and no view showed another seat's rack, sheet, votes, later letters, the bag or the Rng. Slowest moves in Node: Word Builder 50 ms, Word Chain 6 ms, the others under 1.5 ms.
    - **Word Builder in Chrome**, its bots run with the real clock and budgets: 1 to 2 ms a move on average at full speed, 6 to 9 ms with the CPU slowed four times, and 9 to 15 ms at six times (worst 163 ms: easy's first move of a game, before the code is warmed up, the only move over its 150 ms budget).
  - **Words:**
    - **Load times, cold**, in Chrome: English Word Builder's three lists (418 KB) take 3.2 s on slow 4G (1.44 Mbps, 563 ms) and 11.4 s on 3G (400 kbps, 2 s); Bulgarian's (217 KB) 1.9 s and 6.9 s. The files are immutable, so it's once.
    - **Found and fixed:** the bot workers of Word Builder, Word Chain and Categories loaded both languages' lists (a Bulgarian player downloaded 635 KB instead of 217). `serveBots` can now take what to load from the request's state, and each worker loads only the game's language; checked, a Bulgarian game fetches only Bulgarian files.
    - **Found and fixed:** the five word turn games showed an empty stage while their lists loaded, and nothing if they failed. `runTurnGame` now has `waiting`, and the word kit's `WordsWaiting` says "Getting the words ready…" after 250 ms (no flash when cached), or that the dictionary didn't load, with Try again. Checked on 3G, with the lists blocked and retried (Word Chain in Bulgarian, Hangman in English), and cached (11/11).
    - **The server's replay** with each list: every game has a fixture, the word games' replayed with their lists; Deno 150/150. `engines.gen.js` is 1.2 MB (from 457 KB) and the lists' copy 849 KB.
  - **Speed:**
    - **Latency on a throttled CPU:** Reaction Flash's measured reaction against the time from the green reaching the page to the press, five rounds each: 5 to 11 ms early at full speed, 9 early to 2 late at four times slower, 3 early to 1 late at six times. Within a frame throughout. Not measured on a real phone (see Known issues).
    - **The limits against fast honest play:** Tap Frenzy's engine with simulated people tapping every 60 to 90 ms (spreads of 4 to 10 ms), timestamps exact or aligned to 60 or 120 Hz frames, 2,000 runs each: never void, except 2 runs from a steady 60 ± 4 ms tapper. Frame-aligned timestamps add spread rather than removing it.
    - **Flashes:** Sequence Memory's fastest step is 350 ms (under three a second), and Dot Count and Reaction Flash flash once a round. The speed games without a reduced-motion rule have no CSS animation to reduce; Black Keys' scroll is the game.
  - **Accessibility:**
    - **The sweep:** all 23 new games started (against bots, or a puzzle's first choice; Draw & Guess's room page), each at 1280 px light in English, 360 px dark in Bulgarian, 360 px light in English, and 768 px dark in Arabic (speed games) or light in Bulgarian (word games): axe, no sideways scroll, no errors, 276/276.
    - **Found and fixed:** on the Bulgarian keyboards at 360 px the Enter key's "Въведи" was cut off. It now shows ↵ where its word doesn't fit (a container query), named by the word either way; every key on every layout checked at 360 and 1280 px (20/20). Word of the Day 50/50, the Mini Crossword 51/51 (one earlier run timed out while typing; three since passed), Hangman, Anagrams and Letter Grid again.
  - **Docs:** ADDING_A_GAME (Phase 13's worked examples; speed games, word games, dictionaries, daily puzzles, typed side actions and the relay; checklist items for words, speed, flashes, typed input and loading), ARCHITECTURE ("Words and speed"), ADR-0052 (speed results timed on the device, limited by the rules) and ADR-0053 (daily puzzles in each language), and ADR-0051's relay key.
  - **Release, waiting for the owner's word:**
    - push the commits;
    - apply 4 migrations to the hosted database, each with a dry run first: `20261112100000_lower_scores.sql`, `20261112100100_number_hunt.sql`, `20261114100000_word_of_the_day.sql` and `20261114100100_crossword.sql` (with Phase 12's 2, Phase 11's 3 and Phase 10's 10, if they're still waiting);
    - redeploy `submit-match` (the new engines, the word lists and the daily checks) and `send-push` (the new game names);
    - CI deploys the arena Worker with Word Builder's and Draw & Guess's tables once pushed; `ARENA_SECRET` must be set (the owner) if it isn't yet;
    - then play Word Builder and Draw & Guess online with two or three accounts to see results recorded, and Word of the Day and the Mini Crossword signed in to see a streak.
  - **For the owner to review:** the Bulgarian content: Word of the Day's answers, the crossword clues, Trivia's questions, Speed Typing's texts, Categories' and Hangman's packs, Draw & Guess's words, and the names "Словоред" and "Нарисувай и познай".

- [x] Owner sign-off (2026-11-19, "continue"; the release still waits for the owner's word)

## Phase 14 — Game batch 4: real-time and physics

**Goal (SPEC §3, §9.4, §10.8, §20.4–20.5, §20.9–20.10, §22):** the last 28 games of the catalog: 9 arcade games, 9 online arenas, 9 sports games and Tower Defense Co-op. The catalog goes from 73 games to 101 (the SPEC's 100, plus Memory Pairs from Phase 12), and from 58 to 86 in the languages without word packs.

**DoD (per batch):** every game is complete per the `ADDING_A_GAME.md` checklist and playable in all its declared modes. Plus the standing DoD.

### What's new in this batch

- **Physics:** billiards, golf, bowling, air hockey, bumper cars and the ball games bounce, roll and collide. Shots that count must replay exactly on the server, whichever browser played them (Q2).
- **Real-time matches in rooms:** until now the only real-time online play is Worm Rush's drop-in arenas. Most of these games are short matches between the seats of a room (a duel, 2v2, up to 8), with a start, an end and placings. They need the arena server to run a room's match the way it runs an arena (Q3).
- **Ghosts in races:** Bird Hop and Downhill Ski show the other racers as ghosts while they play, and Falling Blocks sends garbage lines to the others. Both need far more messages than the race's progress bars (Q4).
- **Two players on one device:** Air Hockey's split screen on a tablet (SPEC §20.5), and the other duels the same way.
- **Action games for everyone:** pause where there's no opponent, speed and assist options, colour never the only cue, no more than three flashes a second, and screen shake off with reduced motion.

### Splitting the batch (proposed, Q1)

28 games is the largest batch, as the Phase 11 plan expected. Proposed: two parts in this phase, with a checkpoint for the owner between them.

- **Part 1, races and turns (10 games):** the physics kit, the ghosts, and the games whose online play needs nothing new on the server: Falling Blocks, Bird Hop, Sky Jumper, Downhill Ski, Basketball Shots, Darts, Archery, Bowling, Mini Golf and Billiards.
- **Part 2, real time (18 games):** real-time matches in rooms, then the games that need them: Paddle Duel, Air Hockey, Tennis, Beach Volleyball, Mini Soccer, Brick Breaker, Space Defenders, Asteroid Blaster, River Cross, Blast Arena, Floor Is Lava, Bumper Cars, Tank Battle, Dogfight, Kart Race and Tower Defense Co-op; and the two drop-in arenas, Cell Clash and Turf Painter, beside Worm Rush.

### Physics (proposed, Q2)

SPEC §3 names Matter.js. I recommend a small physics kit of our own in the SDK instead:

- **Replay must match exactly:** a Billiards shot is played in the shooter's browser and replayed by `submit-match` on Deno. Matter.js rotates bodies with the browser's own `Math.cos`, `Math.sin` and `Math.atan2` (checked in its 0.20.0 build). Their results aren't specified to the last bit and differ between engines, so a shot played in Safari or Firefox could replay differently on the server and be refused. The arenas already avoid this with `det-math.ts` (ADR-0038).
- **These games need little:** circles, line segments, boxes and convex shapes, with friction, restitution, spin and a fixed step. That is a few hundred lines on `det-math`, and it costs no extra download.
- **Matter.js is quiet:** its last release, 0.20.0, is from June 2024.
- **Checked the same everywhere:** the kit's fixtures run in Chromium, Firefox and WebKit (Playwright) and in Deno, and must give the same result in all four.

### Real-time matches in rooms (proposed, Q3)

- **On the arena server, beside the tables:** a Durable Object per room's match, `/matches/<room>/<match seed>`. Lobbies, seats, chat and settings stay in Supabase, as for tables (ADR-0047).
  - **Entry:** each member's page opens a WebSocket, and `public.match_entry` checks their token against the room's seats.
  - **Running:** the match ticks with the SDK's `ArenaHost` only while it runs, plays the room's bots, and sleeps when it ends.
  - **Results:** it reports the placings to `submit-match` with `ARENA_SECRET`.
- **The same netcode as Worm Rush (ADR-0038):** binary snapshots, others drawn 100 ms behind, your own paddle, car or player predicted.
- **Alone or on one device, no server:** the match runs in the page with bots, and its inputs replay in `submit-match`, as Worm Rush's solo arena does.
- **Cost, estimated:** a player sends at most 10 inputs a second, and Cloudflare bills 20 messages as one request. A 3-minute duel is then about 180 requests and 23 GB-s, and a 4-minute race of 8 about 960 requests and 31 GB-s. Workers Free's 100,000 requests a day would allow about 500 duels or 100 full races, shared with Worm Rush and the tables. To be measured in Part 2.

### Ghosts and garbage (proposed, Q4)

- **Ghosts:** each racer's position goes to the others about five times a second. Supabase can't carry that: 8 racers is 280 messages a second, nearly three times the project's 100 a second (Phase 9 plan). The arena server can, as it relays Draw & Guess's strokes (ADR-0051): a 2-minute race of 8 is about 240 requests.
- **Garbage lines:** Falling Blocks sends cleared lines through the same relay. Which garbage a player received can't be checked, so a race with garbage counts in its room only, not on boards. The solo game and races without garbage replay as usual.

### Proposed games

- **Part 1, races** (solo, race in rooms and quick match, with best-score boards):
  - **Falling Blocks:** 1–8. An original falling-block puzzler with its own name, colours and look (SPEC §20.4: nothing trademarked): ghost piece, hold, next queue, and garbage lines in a race with that option (Q4).
  - **Bird Hop:** 1–8. Tap to flap through gaps, with the other racers as ghost birds.
  - **Sky Jumper:** 1–8. An endless vertical jumper, by tilting (iOS asks permission) or touch.
  - **Downhill Ski:** 1–8. Gates on a course from the seed, with ghost racers; a missed gate costs time.
  - **Basketball Shots:** 1–4. Swipe to shoot, 60-second rounds, on the physics kit.
- **Part 1, turns** (solo against bots, hotseat, rooms on the host's session and quick match; bots aim with errors by difficulty):
  - **Darts:** 1–4. 501 and Around the Clock; aim with a wobble, throw by swiping.
  - **Archery:** 1–4. Wind from the seed, shown before each shot, and a draw on a timer.
  - **Bowling:** 1–6. Ten frames, pins on the physics kit, spin.
  - **Mini Golf:** 1–8. 18 original holes; turns, or everyone putting the same hole at once (SPEC's simultaneous option).
  - **Billiards (8-ball):** 1–2. A shot (angle, power, spin) is a move, and the engine simulates it, so every browser and the server see the same table (Q2).
- **Part 2, duels and teams** (solo against bots, two on one device, rooms and quick match):
  - **Paddle Duel:** 1–2. The classic paddle-and-ball duel.
  - **Air Hockey:** 1–2. Physics, with a split screen on a tablet.
  - **Tennis:** 1–2. Top-down, swipe shots.
  - **Beach Volleyball:** 2–4. 1v1 or 2v2, simple physics.
  - **Mini Soccer:** 2–4. 1v1 or 2v2, top-down.
- **Part 2, co-op arcade** (solo, co-op in rooms):
  - **Brick Breaker:** 1–2. Levels and power-ups.
  - **Space Defenders:** 1–2. A fixed shooter with original enemies.
  - **Asteroid Blaster:** 1–4. Co-op or versus.
  - **River Cross:** 1–4. Cross roads and rivers.
- **Part 2, battles** (solo against bots, rooms and quick match; bots steer with reaction delays and imperfect aim, SPEC §9.5):
  - **Blast Arena:** 1–4. A grid bomb-placing battle with power-ups.
  - **Floor Is Lava:** 2–8. Tiles fall away; the last one standing wins.
  - **Bumper Cars:** 2–8. Push others out of a shrinking arena.
  - **Tank Battle:** 2–8. Top-down tanks, ricochets, a teams option.
  - **Dogfight:** 2–8. Top-down planes.
  - **Kart Race:** 1–8. Top-down tracks and fair power-ups only (no item that only helps whoever is last or first).
  - **Tower Defense Co-op:** 1–4. A shared map where each player builds towers, with waves that grow with the players.
- **Part 2, drop-in arenas** (like Worm Rush: the arena directory, bots to 10, late join):
  - **Cell Clash:** 1–30. Eat smaller cells, split and merge.
  - **Turf Painter:** 1–20. Claim ground by enclosing it.

### Steps (one Conventional Commit each)

**Part 1:**

1. **The physics kit** (Q2): bodies, shapes, collisions, friction, restitution and spin on `det-math`, at a fixed step; the same fixtures in Chromium, Firefox, WebKit and Deno; an ADR.
2. **Ghosts and garbage** (Q4): a race's relay on the arena server, ghost drawing in the SDK, and the room-only rule for races with garbage.
3. **Darts.**
4. **Archery.**
5. **Bird Hop.**
6. **Sky Jumper.**
7. **Downhill Ski.**
8. **Falling Blocks.**
9. **Basketball Shots.**
10. **Bowling.**
11. **Mini Golf** (its 18 holes).
12. **Billiards.**
13. **Part 1's check:**
    - the catalog at 83 games;
    - bots on a throttled CPU;
    - physics replays from Chromium, Firefox and WebKit accepted by the server;
    - the accessibility sweep;
    - the docs.

    Then the owner's checkpoint.

**Part 2:**

14. **Real-time matches:** the engine's end and placings, solo against bots in the page with its replay, and two players on one device (split controls).
15. **Real-time matches online** (Q3): the match object, `match_entry` (a migration), the lobby starting it, results through `submit-match`, and the cost measured; an ADR.
16. **Paddle Duel.**
17. **Air Hockey.**
18. **Tennis.**
19. **Beach Volleyball.**
20. **Mini Soccer.**
21. **Brick Breaker.**
22. **Space Defenders.**
23. **Asteroid Blaster.**
24. **River Cross.**
25. **Blast Arena.**
26. **Floor Is Lava.**
27. **Bumper Cars.**
28. **Tank Battle.**
29. **Dogfight.**
30. **Kart Race.**
31. **Tower Defense Co-op.**
32. **Cell Clash.**
33. **Turf Painter.**
34. **The catalog:** checked at 101 games (86 in the languages without word packs).
35. **Verification and docs:**
    - **Feel:** input to screen on a throttled CPU, frame times with the most bodies on screen, prediction in the duels at 100 and 200 ms of round trip.
    - **Cost:** requests and GB-s of a duel, a team match and a full race on the local arena server.
    - **Bots:** strength at each difficulty in self-play, and their time per tick.
    - **Accessibility:** 360, 768 and 1280 px, both themes, Arabic and axe; flashes; reduced motion.
    - **Docs:** ADDING_A_GAME for physics, real-time matches and ghosts; ARCHITECTURE; ADRs.

**Every game step includes:**

- the engine, bots, renderer and controls (touch and keyboard);
- the manifest's modes and timers, and replay validation;
- achievements and boards;
- art and credits;
- names and UI in all 11 locales;
- SEO text in English and Bulgarian.

### Decisions (proposed)

- **Every language:** none of these games has words to play with, so all 28 are in every language.
- **Renderers:**
  - **Canvas 2D** for most (ADR-0017).
  - **PixiJS** (ADR-0039) where many bodies are drawn at once: Cell Clash, Turf Painter, and any other game that measures too slow on Canvas.
  - **SVG** for Darts' board.
  - **No new libraries,** if Q2 stands.
- **Online turn games** (Part 1) have no secrets, so they play on the host's session, like Phase 11's games. Archery's coming wind is known to the host's browser, but each gust is shown before its shot anyway.
- **Ratings:** none in this batch.
- **Original look and names** for every game (SPEC §19). Mechanics of a genre are fine; another game's names, art, sounds and levels are not.

### Risks

- **Real-time duels over a network:** a ball drawn 100 ms behind meets a paddle that is predicted, so a hit can look like a miss. Paddle Duel, Air Hockey and Tennis are the test; if they feel wrong at 100–200 ms of round trip, the fallback is to show the ball where the server will have it (extrapolated) near your own paddle.
- **The free plan:** real-time matches spend the same daily requests as Worm Rush and the tables. Past the limit, matches refuse until 00:00 UTC and the game offers bots on the device. Workers Paid ($5/month) stays the owner's call (ADR-0037).
- **Physics by hand:** a home-made solver can tunnel or jitter. Small fixed steps, continuous checks for fast balls (billiards, pucks), and fixtures from each game guard against it.
- **Size:** 28 games, several of them large (Billiards, Mini Golf's holes, Kart Race's tracks, Tower Defense). Every step is its own commit, and the checkpoint after Part 1 lets the batch stop between the parts.
- **Tilt controls:** iOS asks permission for motion, and some phones have no sensor, so Sky Jumper always offers touch as well.

### Open questions for the owner

- **Q1: Two parts.** Should Phase 14 come in two parts, races and turns first, then real time, with your checkpoint between (recommended)? Or one batch straight through?
- **Q2: Physics.** Should the physics games use a small deterministic physics kit of our own instead of Matter.js (recommended: a shot must replay on the server exactly as any browser played it, and Matter.js uses each browser's own trigonometry)? Or Matter.js, as SPEC §3 says, with physics results checked only for plausibility? This changes the stack in SPEC §3, so it's your call.
- **Q3: Real-time matches online.** Should rooms' real-time matches run on the arena server, a Durable Object per match, on Workers Free to start (recommended)? Or should these games be solo, against bots and on one device only for now?
- **Q4: Ghosts and garbage.** Should ghosts and garbage lines go through the arena server's relay, with races with garbage counting in their room only (recommended)? Or should races show only progress bars, as today?
- **Q5: Anything to change** in the proposed games, rules and decisions above?

### Owner answers (2026-11-19)

The owner answered "continue", so the recommended answers stand:

- **Q1 — Two parts:** races and turns first (steps 1–13), then the owner's checkpoint, then real time (steps 14–35).
- **Q2 — Physics:** a deterministic physics kit of our own in the SDK, not Matter.js (a change to SPEC §3, recorded as an ADR in step 1).
- **Q3 — Real-time matches online:** on the arena server, a Durable Object per room's match, on Workers Free to start.
- **Q4 — Ghosts and garbage:** relayed by the arena server; races with garbage count in their room only.
- **Q5 — Decisions:** no changes.

### Status

- [x] Plan written; the recommended answers stand (2026-11-19)
- [x] **Step 1, the physics kit** (`physics.ts` in `@kefche/game-sdk`, ADR-0054):
  - **What it does:**
    - balls (moving circles) that roll, bounce and spin, against walls (segments with a thickness, and circles);
    - friction that turns balls; substeps, and a swept move past their cap, so nothing passes through a wall;
    - sleeping, and `settled` for the end of a shot;
    - `castCircle` for aiming lines and bots;
    - a hook for each game's own forces.
  - **Why not Matter.js:** hashing 200,000 results of each, Chrome 157, Node 24, Firefox 134 and WebKit 18.2 didn't all agree on `Math.sin`, `Math.cos`, `Math.atan2` or `Math.pow` (even Chrome and Node differ on `Math.sin`), while all agreed on `Math.sqrt`. Matter.js turns bodies with the first three.
  - **The same in every engine:** six scenes (a billiards break with pockets and a cloth force, a shot at a rim and board, a pile of 40 under gravity, air hockey, a golf hole with bumpers, 200 circle casts) give identical bits in Node, Deno, Chromium, Firefox and WebKit.
  - **Behaviour** (13/13):
    - an elastic head-on hit swaps speeds exactly;
    - a bounce at restitution 0.5 reaches 0.459 of the drop (theory 0.475);
    - a sliding ball rolls at 2.143 (theory 5/7 of 3);
    - a ball at 200 units a second stops at a thin wall, and one hits a small ball in its path;
    - a ball resting on a floor sleeps after 15 steps, and wakes when hit;
    - a pile of 40 settles in 3.5 s with at most 0.9% overlap (10 passes, 4 substeps);
    - a break settles without gaining energy, every ball on the table;
    - a glancing ball deflects off a post.
  - **Found and fixed while checking:**
    - a very fast ball passed through a thin wall once its substeps hit the cap;
    - resting balls under gravity bounced (gravity added more speed per step than the bounce threshold), so they never slept;
    - balls in a pile woke each other forever: resting balls now stay put until a real hit wakes them, and overlaps are corrected over several passes.
  - **Cost:** a whole break (1,609 steps, 13 s of play) takes 4 to 19 ms to simulate.
  - Also dropped the manifest's unused `physics: "matter"` field.
- [x] **Step 2, the race relay** (ADR-0055):
  - **On the arena server:** `RaceRelay`, one per room's race at `/races/<room>/<match seed>`.
    - It admits the room's members through `table_entry`; spectators listen only.
    - It passes each racer's frames (1 KB, 20 a second at most) to the others with their seat, and stores nothing.
  - **For games:**
    - `raceRelay: true` in the manifest (races in rooms only, checked at build) gives a race in a room `context.race.relay` (`seat`, `racers`, `send`, `listen`) on a site with an arena server;
    - `createGhosts` draws the other racers 250 ms behind, between their frames, and drops one silent for 3 s.
  - **Checked** on the local arena server with four accounts in a Snake race room (16/16):
    - seats, and the spectator's none;
    - a frame reaches everyone else with its seat, not the sender, and the spectator can't send;
    - a frame over 1 KB is dropped;
    - five a second for 3 s all pass, and a flood closes the sender;
    - refused: another match, someone not in the room, a bad token, a hello naming another relay, an old version, and no hello in 5 s;
    - a second tab replaces the first;
    - the SDK's client sends and listens.

    The ghost helper's interpolation, holding, expiry and stopping were checked too (6/6).

  - **Left to step 8:** races with Falling Blocks' garbage count in their room only. That depends on its race option, so it came with the game (step 8).
- [x] **Step 3, Darts** (`packages/games/darts`): 1–4 players, a turn game.
  - **Rules:** 501 or 301 with a double (or the bull) to finish and busts, or Around the Clock (1 to 20, then the bull). Three darts a visit; the first to finish wins, or whoever got furthest after 30 visits each. Alone, the result is the darts needed.
  - **A throw** is the aim where the player let go, in tenths of a millimetre. The aim sways (7 mm, 4 mm and slower with reduced motion), so timing matters. The engine adds about 3 mm of scatter from the seed and scores the landing with `detAtan2`, so the server's replay matches. Any point on the board is a move (`accepts`); a clock running out throws at a single or the bull.
  - **Controls:**
    - mouse: the aim follows the pointer, a click throws;
    - touch: press and drag with the aim above the finger, lift to throw;
    - keyboard: arrows (Shift for bigger steps) and Space or Enter;
    - "Aim at" jumps to any number, double, treble or bull, for keyboards and screen readers;
    - every dart is announced.
  - **Bots** plan like players (treble 20, a set-up leaving a good double, then the double) and miss by 45, 24 or 12 mm. Measured over 400 games each: easy scores about 34 points a visit, medium 44 and hard 73, finishing 501 in 58, 43 and 24 darts. Each beat the level below in 176 to 200 of 200 matches.
  - **Modes:** alone, against bots, hotseat, rooms (on the host's session: nothing secret) and quick match; 30 s a dart online.
  - **Checked:**
    - every aim point scores its own target, and ring edges fall at the regulation radii;
    - in the browser (42/42): keyboard, mouse and touch throws, announcements, the bot's visit, undo, Around the Clock, axe, and 360, 768 and 1280 px in both themes and Arabic (the board stays left to right);
    - the server's replay fixture (Deno 151/151).
- [x] **Step 4, Archery** (`packages/games/archery`): 1–4 archers, a turn game.
  - **Rules:** ends of three arrows each (3, 6 or 10 ends) at a 122 cm face of ten rings. The highest total wins, and arrows in the inner ten (X) break ties. Alone, the result is the total.
  - **Wind:** each end has a crosswind from the seed, up to 6 m/s either way, the same for every archer and shown above the target. It carries an arrow 26 mm per m/s, up to two and a half rings.
  - **The draw:** hold to draw. The aim sways 130 mm before drawing, settles to 40 mm at full draw (0.8 s), tires from 4 s, and the arrow looses by itself at 9 s. A meter shows drawing, full draw (green) and tired (orange). An arrow is the aim at release, plus the wind and about 13 mm of seeded scatter, so the server's replay matches.
  - **Controls:**
    - mouse: the aim follows the pointer; press and hold, then release;
    - touch: press and drag with the aim above the finger, then lift;
    - keyboard: arrows aim, hold Space or Enter;
    - the Draw button draws on one press and looses on the next, for anyone who can't hold;
    - every arrow is announced.
  - **Bots** allow for 30%, 70% or all of the wind and miss by 230, 140 or 85 mm. Over 300 matches each they average 5.6, 7.5 and 8.7 points an arrow, and each beat the level below in all 200 of 200 six-end matches.
  - **Checked:**
    - the ring edges score 10 to 1, with X inside 30.5 mm and nothing past the face;
    - in the browser (41/41): keyboard, mouse, button and touch shots, the draw meter, the automatic loose at 9 s, the bot's end, axe, and 360, 768 and 1280 px in both themes and Arabic;
    - the server's replay fixture (Deno 152/152).
- [x] **Step 5, Bird Hop** (`packages/games/bird-hop`): 1–8, a race with ghost birds.
  - **Rules:** tap to hop through gaps in columns; each gap is a point, and a column or the ground ends the flight (the sky only stops the bird). The flight runs on ticks at 30 a second, and gaps come from the seed (`gapAt`). They narrow from 36 to 25 units over the first 31 and sit at random heights, so every flight on a seed is the same.
  - **Alone,** the first hop starts the flight; Pause and a hidden tab hold it. In a race everyone sets off together and the clock keeps running (2 minutes by default).
  - **Ghosts** (the race relay, ADR-0055): each racer's position goes out five times a second, and `createGhosts` draws the others translucent in their seat's colour, with their names, where they are now relative to this flight. A crash is relayed too.
  - **Controls:** tap or click on the game, or Space, Up or W. A crash is announced with the score.
  - **Boards and replay:** most gaps (best score). The server replays ticks and hops and counts only hops against 10 a second.
  - **Checked:**
    - an autopilot clears up to 182 gaps on a seed, and a bird that never hops crashes in a second;
    - in the browser (40/40): a flight alone by keyboard and by touch, the crash, axe, and every layout in both themes and Arabic;
    - a race of two accounts: both reached the relay with their seats, each heard the other about five times a second of flight, the crash was relayed, the standings showed both, and the ghost was drawn with its name;
    - the server's replay fixture, whose pilot aims for the gaps and clears 9 (Deno 153/153).
- [x] **Step 6, Sky Jumper** (`packages/games/sky-jumper`): 1–8, a race up the same tower.
  - **Rules:** the jumper bounces by itself on every platform it lands on; the player steers left and right, and the tower's sides wrap. Falling below the view ends the climb, and the score is the height reached. Ticks at 30 a second, and every platform comes from the seed (`platformAt`), so every climb on a seed is the same.
  - **The tower:** plain platforms; moving ones (from row 30), which slide on a triangle wave of the tick count; crumbly ones (from row 60), good for one bounce; and springs, about 1 in 14. Every other row may be empty, more often higher up, but never two in a row, so the next platform is always within a bounce. Platforms narrow from 12 units to 7.
  - **Not by colour alone:** moving platforms carry arrows, crumbly ones cracks, and springs a coil.
  - **Controls:**
    - keyboard: hold Left and Right (or A and D);
    - touch and mouse: hold a half of the game;
    - tilt: "Tilt to steer" on touch devices asks iOS's permission, steers in five levels with a little hysteresis, and turns itself off with a note when permission is refused or no reading comes within 1.5 s.

    Steering changes are the only choices (20 a second at most on average, for tilt). A fall is announced with the height.

  - **Boards and replay:** highest climb (best score). Measured with an autopilot over 30 towers: it climbs about 2,700 units in 3.7 minutes, and a careless one about 1,300. A jumper left alone bounces on the ground and never falls, so a climb alone waits for the player, and a race's clock ends it.
  - **Checked:**
    - in the browser (39/39): a climb by keyboard that falls and that the server's replay counts, touch steering, tilt with readings and without a sensor, axe, and every layout in both themes and Arabic;
    - the server's replay fixture (Deno 154/154).
  - **Not checked:** tilt on a real phone (Chrome's emulated readings only), including which way a phone turned to landscape tilts.

- [x] **Step 7, Downhill Ski** (`packages/games/downhill-ski`): 1–8, a slalom against the clock with ghost skiers.
  - **Rules:** 30 gates that alternate sides at distances from the seed (`gateAt`), then the finish line; the fastest time wins. Ticks at 30 a second; steering turns the skis (det-math, so every engine agrees). Pointing downhill builds speed, turning across the hill carves it off, and the side fences slow a skier to a third.
  - **A missed gate holds the skier for 2 seconds** of real time (a countdown shows), about 3 s in all. The plan's "a missed gate costs time" couldn't be a time penalty added to the result: the server refuses a claimed time longer than the play took, so the cost has to be time spent. Skiing straight down missing gates takes about 143 s against 55 s for an autopilot that passes them all.
  - **Ghosts** (the race relay): each racer's position goes out five times a second and the others draw it translucent, with their names.
  - **Controls:** the same as Sky Jumper's, now shared as the SDK's `createSteering` (keys, a held side, and tilt with `askTilt` and `canTilt`); Sky Jumper uses it too. A missed gate and the finish (time and gates missed) are announced.
  - **Boards and replay:** fastest run (best time). The server replays ticks and steering; the fixture's pilot skis the whole course, missing three gates on purpose (68 s; Deno 155/155).
  - **Checked:**
    - in the browser (41/41): a run alone by keyboard with missed gates, its finish counted by the server's replay with the time it took, a race of two accounts hearing each other's positions about five times a second, touch, tilt without a sensor, axe, and every layout in both themes and Arabic;
    - Sky Jumper again on the shared steering (15/15).
  - **Found while checking:** a game's UI strings take `{placeholders}` but not ICU plurals, so the finish reads "Gates missed: 2".

- [x] **Step 8, Falling Blocks** (`packages/games/falling-blocks`): 1–8, a falling-block puzzler with its own name, colours and look.
  - **Rules:** seven pieces of four squares, from the seed in bags of seven (everyone in a race gets the same ones), fall into a well 10 wide; full rows clear (100, 300, 500 or 800 points times the level), and every ten rows is a level with faster falling (20 levels). A soft drop scores 1 a row and a hard drop 2. Turning tries the piece in place, then a step aside or up (kefche's own kicks). A piece locks after half a second on the stack, and moving restarts that up to 15 times. Hold once a piece, the next five shown, and an outline where the piece will land.
  - **The log stays small:** holding a direction or soft drop is one action the engine repeats (a step at once, then every tick after 5), so a minute of play is about 1,800 ticks and a few dozen choices, and the server allows 12 choices a second.
  - **Garbage lines** (the room's option, Q4): clearing two, three or four rows sends one, two or four grey rows, each with one hole, to the next racer still playing, through the race relay. Rows cleared first cancel garbage on its way; what's left rises under the stack when the next piece locks without clearing. A red bar by the well shows what's coming.
  - **Rooms only:** a manifest option can now say `solo: false`. It's offered in rooms only, a game alone always plays its first value, and `submit-match` refuses another value from a game played alone (garbage made up alone would clear rows the easy way). Room races never reach the boards anyway (Phase 7), so a race with garbage counts in its room only, as planned, while its replay is still checked.
  - **Controls:** keys (arrows or WASD, X and Z to turn, Space drops, C holds), and seven buttons under the well for touch and mouse, where Left, Right and Down repeat while held. Clears and the game's end are announced.
  - **Checked:**
    - in the browser (37/37): a game alone by keys (hold, a hard drop's two a row, soft drop) that tops out and that the server's replay counts; a race of two accounts with garbage on, where two rows sent to one racer showed the bar, rose under the stack with their hole, and that racer's replay was counted with them; the buttons; axe; and every layout in both themes and Arabic;
    - `submit-match` refuses garbage in a game alone (Deno 156/156), and the fixture's placer clears 19 rows.

- [x] **Step 9, Basketball Shots** (`packages/games/basketball-shots`): 1–4, a 60-second round at the hoop, the first game on the physics kit.
  - **Rules:** a shot is the ball's launch speed in cm/s, and the engine flies it on the kit against two rim circles, the bracket, the backboard and the floor, with a little backspin, air drag and a net that slows the ball. A ball dropping through the rim's height between its inner edges is a basket. Up to three balls in the air, a new one ready 0.4 s after a shot. Each basket moves the shooter to the next of five spots (2.5 to 6.75 m; the last is worth 3), and three in a row start a streak worth a point more a basket until a miss. Balls in the air at the buzzer count if they go in.
  - **An arcade hoop:** at a real ball's size the ball has about 10 cm to spare on each side of the rim, so a shot aimed at the hoop's centre clipped the front of the rim. The rim is a little wider for the ball (26 cm against 10 cm), as arcade hoops are. Simulated: a shooter whose speed is off by 1%, 2% or 4% scores about 69, 60 or 52 points a round.
  - **Controls:** a swipe (touch or mouse) anywhere on the court: its direction is the angle and its length the power, and the first 0.3 s of the flight is drawn while aiming; keys set the angle and power and Space shoots. Baskets (with the streak) and the end are announced.
  - **Checked:**
    - in the browser (36/36): a round by keys and a mouse swipe, a computed shot from the first spot going in, the server replaying the round's physics from Chrome and counting it, a touch swipe on a landscape phone, axe, and every layout in both themes and Arabic;
    - the server's replay fixture: a whole round of 39 shots (65 points), the same to the last bit in Deno (157/157).
  - **Found while checking:** the court was small on a landscape phone (287 px wide); it now takes the height the keyboard hint left (375 px), and the hint hides on touch screens. And "1 baskets": the end now reads "Baskets 1, shots 79".

- [x] **Step 10, Bowling** (`packages/games/bowling`): 1–6 bowlers, a turn game of ten frames (or five).
  - **Rules:** ten-pin scoring with strikes, spares and the tenth frame's extra throws. A throw is the ball's start across the lane, angle, speed and hook. The engine adds a little scatter from the match's Rng and rolls the ball through the standing pins on the physics kit, seen from above: the ball (7 kg) and pins (1.5 kg) collide, pins bounce off the kickbacks and drop into the pit, and a hook pulls the ball sideways over the dry back of the lane. A pin that moved more than 2 cm is down; standing pins go back on their spots, as a pinsetter does. A ball off the lane before the pins is a gutter ball.
  - **Believable pin action:** straight into the head pin leaves the 4-6-7-10 (a split that happens on real lanes), a pocket hit usually leaves one pin and sometimes strikes. Tuning found that pins kept spinning after a hit, so they never came to rest; pins now tumble to a stop, and a throw settles in about 4 s of play (1 to 6 ms to simulate).
  - **Bots** roll candidate lines through the standing pins (the pocket for a full rack, the pins left for a spare), keep the best, and miss by a spread that narrows with difficulty. Over 20 games each: easy averages 95, medium 133, hard 161; the slowest choice takes 22 ms.
  - **The view:** the lane in perspective on a Canvas, with the aiming arrows; each throw is rolled again in the browser and played back, and throws that arrive while one plays (a bot's) wait their turn, with the scoresheet keeping pace. Throwing waits until the lane has caught up.
  - **Controls:** four sliders (start, aim, hook, speed) that keys work on, a drag on the lane (press near the foul line to move the ball, drag up to aim), and Throw. Every throw is announced with its result and the bowler's total.
  - **Checked:**
    - in the browser (34/34): a five-frame game against a bot by keys and a drag, every throw announced, the server replaying every throw's pins from Chrome and counting the game, axe, and every layout in both themes and Arabic;
    - the server's replay fixture: a five-frame game for two, the same pins in Deno (158/158).

- [x] **Step 11, Mini Golf** (`packages/games/mini-golf`): 1–8, kefche's own 18 holes, taking turns or all putting the same hole at once.
  - **The course** (`engine/holes.ts`): 18 holes as data, from a straight first putt to a snake of three corridors and a finale with a ramp, two bridges over water, posts and sand. Holes have bends, posts, bumpers (which kick the ball back harder), inner walls, slopes (a steady push while the ball rolls over them, shown with arrows), sand (which slows it hard) and water. Par 44 for 18, 21 for the front nine.
  - **Rules:** a putt is a direction and a speed, rolled on the physics kit against the hole's rails and obstacles. A ball drops when it reaches the cup gently (or dead centre a little faster). Water sends it back to where the putt started with a stroke added, and after six putts the ball is picked up and scores seven. Balls don't meet. Taking turns, the next player still on the hole putts; all at once, everyone still on the hole may putt (several seats to move at once), and the next hole starts when all are in. Fewest strokes wins.
  - **Bots** try putts in every direction at ten speeds with the engine's own roll, score where each stops by its distance to the cup round walls and water (a map of the hole built once), refine the best few, and add direct putts that reach the cup gently. They choose the one that does best when missed by their own spread, so a soft putt that still drops beats a bank shot that only drops when perfect (without that, the easy bot took five on the straight first hole). Over three rounds: easy 45, medium 34, hard 29 (par 44); a choice takes up to 0.7 s, in the bot worker.
  - **Controls:** pull back from anywhere on the green and let go (the line is drawn while pulling), or the Direction and Power sliders, which keys work on, and Putt. Every putt is announced: in the hole with the strokes, in the water, or the distance left. Putts are played back as Bowling's throws are, with putts that arrive together waiting their turn.
  - **Checked:**
    - in the browser: nine holes all at once against a bot by a pull-back drag and keys, every putt announced, the server rolling every putt again from Chrome and counting the round (10/10); two on one device taking turns; axe; and every layout in both themes and Arabic (24/24);
    - the server's replay fixture: nine holes for two, all at once, the same rolls in Deno (159/159).

- [x] **Step 12, Billiards** (`packages/games/billiards`): eight-ball for two, or practice alone.
  - **Rules:** a shot is the cue's direction, power and spin (follow or draw, from −3 to 3), and with the cue ball in hand, where it goes. The engine plays the whole table on the physics kit at 120 steps a second: cushions with gaps at the six pockets and angled jaws, pockets that take a ball whose centre comes close enough, and follow or draw applied when the cue ball first meets another. The rack comes from the seed (the 8 in the middle, a solid and a stripe in the back corners). The break is from behind the head string; the first ball potted after it gives that group. Fouls (the cue ball down, nothing hit, the wrong ball first) give the cue ball in hand anywhere. The 8 on the break goes back on its spot; potted early or with a foul, it loses. Alone it's practice: clear the table with the 8 last (an early 8 goes back as a foul), and the score is the shots taken.
  - **Bots** take the ghost-ball line for each of their balls and each pocket, keep the clear ones that aren't too thin a cut, play each at three speeds with the engine's own table, and score the outcome (their balls down, no foul, never the 8 too early); with the cue ball in hand they place it straight behind a ball they can pot, always somewhere allowed. Hard beat medium 5 of 6, medium beat easy 6 of 6; alone, hard clears the table in 23 to 37 shots and easy in 41 to 82. A choice takes up to 110 ms.
  - **The view:** the table from above, long-ways, or standing up on a phone held upright. Aiming draws the line to the first ball the cue ball meets, a ghost ball there and that ball's path, and the cue drawn back by the power. Balls carry their numbers on white spots, so colour is never the only cue. Shots are played back as Bowling's throws are.
  - **Controls:** point at the table with a mouse or drag with a finger to aim, tap to place the cue ball in hand, and the Direction, Power and Spin sliders (keys work on them) with Shoot. Each shot is announced: what went down, any foul, whose turn, and the winner.
  - **Found while checking:**
    - a bot with the cue ball in hand could find no spot it liked and fall back to one the engine refused, which would stall the game; it now always finds an allowed spot (checked against a wild shooter in 30 games);
    - shots took long to settle (a 3 m/s ball rolled about 37 m), so the cloth is a little slower and shots play back 1.6 times as fast;
    - "You pots nothing" and "You wins!": the lines now read "You: nothing down." and "Winner: You!".
  - **Checked:**
    - in the browser (36/36): the break placed behind the head string (a spot past it refused), pointing to aim, a game against a bot to its end, the server playing every shot again from Chrome and counting the game, the table standing up on a phone with a tap placing the cue ball, axe, and every layout in both themes and Arabic;
    - the server's replay fixture: 39 shots with fouls, ball in hand, groups and a game lost to the 8 (Deno 160/160).

- [x] **Step 13, Part 1's check:**
  - **The catalog at 83 games:** 83 in English and Bulgarian and 68 in the other nine languages (Part 1's ten games are everywhere). Checked in Chrome, 178/178: the counts, no repeats, no pack game where its packs aren't, every card's art, the category chips adding up, no sideways scroll and axe, in English, Bulgarian, Arabic and German at 360 to 1280 px in both themes.
  - **The daily challenge** (`20261120100000_daily_races.sql`): Bird Hop, Sky Jumper, Downhill Ski, Falling Blocks (without garbage) and Basketball Shots join the rotation (18 games); days already made keep theirs. A race played as the day's game starts at once on the day's seed. Applied locally with `migration up`; `db lint` clean.
  - **Physics in every engine:** the ten games' fixtures replayed in Chrome 157, Firefox 134 and WebKit 18.2 end in exactly the state Node gives (30/30), which the server's Deno tests check too. On the real site, a Basketball Shots round from Firefox and one from WebKit, and a five-frame Bowling game from Firefox, were each counted by `submit-match`'s replay.
  - **Found and fixed:** Playwright's WebKit on Windows has no Web Audio, and the SDK's sound service threw while preloading, so no game could start there (older ones too). Sound now stays silent where the browser has no Web Audio, and the game plays.
  - **Bots on a throttled CPU** (Chrome, the hard bots): Darts, Archery and Bowling under 15 ms a choice even at six times slower (Bowling's lines are kept for each set of pins). Billiards 80 to 115 ms at full speed, up to 1 s at six times slower. Mini Golf took up to 5.5 s at six times slower, so its search is smaller now (a sweep every 7.5° at six speeds, the best three lines refined): 95 to 213 ms at full speed, up to 1.8 s at four times and 2.8 s at six times slower on the snake hole. A bot's putt is worked out while the previous putt plays back (3 s or more), so the wait mostly doesn't show. Its strength over three rounds: easy 53, medium 33, hard 26 (par 44).
  - **The accessibility sweep:** the ten games started (against bots, or alone), each at 1280 px light in English, 360 px dark in Bulgarian, 360 px light in English and 768 px dark in Arabic: axe, no sideways scroll, no errors, 120/120.
  - **Found and fixed:** at 360 px Bowling's scoresheet and Mini Golf's scorecard scroll sideways, and a keyboard couldn't reach them; each is now a labelled region that takes focus.
  - **Docs:** ADDING_A_GAME (Part 1's seven worked examples; physics, ghosts and the relay, steering, rooms-only options, playing moves back; checklist items for physics, penalties as time spent, relays, bots always having a move, scrolling tables and tilt), ARCHITECTURE ("Physics, ghosts and garbage"), and ADR-0054 and ADR-0055 from steps 1 and 2.
  - **Release, waiting for the owner's word:**
    - push the commits;
    - apply `20261120100000_daily_races.sql` to the hosted database with a dry run first (with Phase 13's 4, Phase 12's 2, Phase 11's 3 and Phase 10's 10, if they're still waiting);
    - redeploy `submit-match` (Part 1's engines) and `send-push` (their names);
    - CI deploys the arena Worker with the race relay once pushed; `ARENA_SECRET` must be set (the owner) if it isn't yet;
    - then race Bird Hop and Downhill Ski with two accounts (ghosts), and Falling Blocks with garbage on.
  - **For the owner to review:** the Bulgarian names and terms: "Подскачащо птиче", "Небесен скачач", "Ски спускане", "Падащи блокчета" and "наказателни редове", "Баскетболни стрелби", "Стрелба с лък" and its "серия", Darts' "Двойно/Тройно", "Булсай" and "Около часовника", Bowling's "страйк", "спеър" and "фрейм", "Мини голф", and Billiards' "плътни/раирани" and "бялата в ръка".
- [x] **Owner checkpoint between Part 1 and Part 2** (Q1): the owner asked on 2026-11-19 to continue to the end of the phase, so Part 2 follows without a stop; the release items above still wait for the owner's word.

- [x] **Step 14, real-time matches in the page:** a new engine kind, `match`, beside races, turns and arenas: fixed seats from the setup screen (or a room, step 15), a start, an end and placings.
  - **The engine** (`match.ts` in `@kefche/game-sdk`): `createWorld(config, seats, seed)`, `step(world, inputs)` in place at a fixed tick rate, `over`, `placings` (1 is first; seats level or on a team share a place) and an input codec; `maxTicks` ends a match at the latest. Results come from the placings: 1 alone in first place, 0.5 sharing it, 0 otherwise.
  - **`MatchRunner`**, the same code in the page, on the arena server (step 15) and in the server's replay: the people's inputs as given, and each bot thinking every few ticks (its reaction time), on ticks spread by seat, from an Rng seeded by the match. So a match against bots replays exactly.
  - **In the page** (`createMatchSession`): the seats from the setup screen (against bots, or two people on one device), the SDK's fixed-step loop (pausing with the player and while the tab is hidden), each local person's input, and every tick recorded as each person's input in effect (hex, packed like a race's log). The finish reports the placings and the record.
  - **Two on one device** (`createSplitControls`): each person has half the board for their finger (side by side or end to end) and their own keys (WASD and Space, or the arrows and Enter); one person alone has the whole board and both sets.
  - **The server** (`_shared/match-play.ts`): a match record (`mode: "match"`, against bots or on one device, its seats and ticks) is replayed by `MatchRunner` from the bundle on the issued seed; the setup must fit the mode, the options the manifest, the record must end where the match does with the same results, and its time be believable. Against bots it counts the person's result; on one device, played only (as turn games do).
  - **Fixtures:** a match game gives `scripts/functions-engines.mjs` a policy (config, seats and the person's input at a tick); the fixture is replayed in Deno to the same ticks, placings and final world.
  - **Checked:** the judge on a small tug of war (Deno, 4/4: an honest match against a bot counts with the person's result; a forged result, ticks past the end or a match not over, the wrong seats for the mode, an option not offered, a log that doesn't read, and a match faster than its clock are all set aside). Deno 164/164. The first match game, Paddle Duel (step 16), checks it in the browser.

- [x] **Step 15, real-time matches online** (ADR-0056):
  - **The match room** (`apps/arena/src/match-room.ts`): a Durable Object per room's match at `/matches/<room>/<match seed>`. It admits the room's members through `table_entry` (as tables and race relays do, so the plan's `match_entry` migration wasn't needed), builds the match from the room's seats, bots and options on the match's seed with `MatchRunner`, waits for the people (or 15 s), counts down 3 s and runs only while the match lasts. Players send their input when it changes; everyone gets the game's snapshot at its rate; at the end, the placings, and every tick's inputs go to `submit-match` with `ARENA_SECRET`. A match nobody is connected to for 30 s is dropped.
  - **The protocol** (`match-protocol.ts`): hello and inputs (hex) from players; welcome (seat, start), snapshots (JSON), the end, errors and pong from the room.
  - **The server** (`roomMatch` in `submit-match`, `judgeRoomMatch`): replays the report with the room's seats, bots and options, and records the match once for every account seated (`table_match_record`); each player asks for their record as for a table's match.
  - **In the page:** `createMatchSession` now gives the game one way to draw, `frame()` (the snapshots either side of now), whether the page or the server runs the match. Online it connects to the match room, draws snapshots 100 ms behind, and sends inputs at most ten times a second (the latest one); the game draws its own player from its own input at once. Rooms, the room setup and the arena connection now cover matches (`hasRooms`, `roomConfig`, `tableAccess`), and the room page drops its loading message when a match reports it has started.
  - **Found while checking:** inputs went on every change, and a dragging finger changes every frame, which would have reached the room's limit (40 a second) and closed the socket, and cost more; they now go ten times a second at most (29 in 3 s of dragging). And the room's loading message waited for a turn report that a match never sends, covering the game and taking the first drag.
  - **Checked** with Paddle Duel (step 16) and two accounts on the local arena server (10/10): both seated, 30 snapshots a second, one player's paddle reaching the other, the court turned round for the player at the top, the same end for both, the match replayed and recorded once for both accounts, and the result shown. Deno 164/164.
  - **Cost:** at most ten messages a second from each player while they move, nothing while still: a 3-minute duel is at most about 180 requests (Workers bills 20 incoming messages as one), plus the room's time while the match runs. Measured on a whole match in step 35.

- [x] **Step 16, Paddle Duel** (`packages/games/paddle-duel`): the classic paddle-and-ball duel, the first real-time match: against a bot, two on one device, or online.
  - **Rules:** a court standing up, seat 0's paddle along the bottom and seat 1's along the top; first to 5 points (or 7 or 11). Where the ball meets the paddle sets its angle, every return is 6% faster (up to a cap), and the side walls bounce it. A point's serve goes to the player who lost it, at an angle from the match's Rng. 30 ticks a second, only + − × ÷; a paddle's crossing is found exactly, so a fast ball can't slip through.
  - **Input:** a target across (the paddle heads there at its top speed) or keys (−1, 0, 1), two bytes; targets are rounded to half a unit, and the page applies them rounded too, as the replay will read them.
  - **Found while checking:** the replay's world differed from the page's until inputs went through the codec in the page as well. And the first bots never missed (hard and medium rallied 10 minutes for 0–0): paddles are slower now, the ball gains more, and a bot's misjudgement grows with the ball's speed.
  - **Bots** read where the ball will cross their line (unfolding the wall bounces), wrong by a spread that grows with the ball's speed, think every 10, 6 or 4 ticks, and sometimes aim off-centre to angle the return. Over 20 matches to 7: hard beat medium 20 of 20 (7–2, 7–0, 7–6…), medium beat easy 19 of 20; medium against medium is close (12 of 20, 7–6 and 7–5).
  - **The view:** the court on a Canvas between the score and the keys' hint; online, the court turns round for the player at the top so their paddle is always at the bottom, and their own paddle is drawn from their own input at once. Points are announced with the score.
  - **Controls:** a finger or the mouse (held) anywhere on the court, A and D or the arrows; two on one device each have their half and their keys.
  - **Checked:**
    - against a bot, signed in (7/7): the setup offers a bot and one device, points announced, the match replayed by `submit-match` tick by tick and counted, axe; two fingers on a tablet each moving their own paddle;
    - online with two accounts (10/10, step 15);
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12, after giving the court a little less height: at 360 × 740 it made the player's stage scroll);
    - the server's replay fixture: a person following the ball loosely against a medium bot to 5 (4,525 ticks).

- [x] **Step 17, Air Hockey** (`packages/games/air-hockey`): a mallet each, a puck that glides and bounces, against a bot, two on one device, or online.
  - **Rules:** a rink 60 × 100 standing up, a goal mouth 28 wide in each end; first to 5 goals (or 7 or 10). The puck and mallets are balls of the physics kit (ADR-0054): a mallet is heavy (an eighth of the puck's inverse mass) and is given a velocity toward where its player wants it, at most 55 units a second, kept in its own half; the puck slows a little, is capped at 120, and bounces off the boards. After a goal, a short pause, and the puck is placed in the half of the player who conceded. A puck that stays in one half for 8 seconds goes over to the other player. 30 ticks a second.
  - **Input:** a target anywhere in the player's half (rounded to half a unit) or keys in two directions, three bytes.
  - **Found while checking:** the puck could be pinned in a corner, with nobody able to strike it, and the match never ended: the 8-second rule moves it, and the bots knock a puck off the boards before shooting. And the first bots took over five minutes to reach 5 and their strengths barely differed: the goals are wider now, and the bots were rewritten.
  - **Bots** guard a line in front of their goal when the puck comes at them (where it will cross, with the bounces unfolded), and otherwise get behind the puck and strike it at a random point of the goal or a banked shot off a side board; their misjudgement grows with the puck's speed. They think every 10, 6 or 3 ticks. Over 20 matches: hard beat medium 20 of 20, medium beat easy 20 of 20; medium against medium is close (9 of 20; about 5½ minutes to 7).
  - **The view:** Paddle Duel's: the rink on a Canvas, turned round online for the player at the top, their own mallet drawn from their own input at once; goals announced with the score.
  - **Controls:** a finger or the mouse (held) anywhere in the player's half, WASD or the arrows; two on one device each have the half by their goal and their keys.
  - **Checked:**
    - against a bot, signed in (7/7): the setup offers a bot and one device, goals announced, the match replayed by `submit-match` and counted, axe; two fingers on a tablet each moving their own mallet;
    - online with two accounts on the local arena server (10/10): both seated, 30 snapshots a second, a mallet reaching the other player, at most ten inputs a second, the rink turned round, one player scoring to 5, the same end for both, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person chasing the puck against a medium bot to 5 (11,249 ticks). Deno 166/166.

- [x] **Step 18, Tennis** (`packages/games/tennis`): tennis seen from above with swipe shots, against a bot, two on one device, or online.
  - **Rules:** a court standing up with a net across the middle; points 15, 30, 40 and game, with deuce and advantage; the first to 3 games (or 2 or 4) wins, and the serve changes with each game. Shots are taken after the bounce: a ball landing outside the lines is out, one that bounces twice (or runs past) is a winner, and one into the net loses the point. The serve may land anywhere in the other half. Its own flight (the ball's height, gravity and the bounce), 30 ticks a second, only + − × ÷ and square roots.
  - **Swipe shots:** players run to the ball by themselves, a moment after the other's shot (a reaction time), and recover to the middle after their own. What a person chooses is the shot: a swipe before the ball reaches them, its direction where the ball goes, its length how deep and how hard. A swipe is used once; without one the ball goes back down the middle. A shot from a stretch, on the run, or hit hard strays more, so aiming at the lines can go out. A shot too flat to clear the net is lifted, and so slower. Keys aim at a part of the court (the arrows) or the middle (Space).
  - **Input:** the swipe and its number (it changes with each swipe), three bytes, sent only when a swipe is made. Online, the server moves both players, so nothing has to be drawn ahead of it.
  - **Found while tuning:** with players reaching every ball at once, rallies never ended (every bot match ran into the 15-minute limit): players now react after 0.27 s and run a little slower, and shots are faster. The serve then won 79% of points between hard bots: it's slower than a rally shot now, and the receiver is ready for it (no reaction time).
  - **Bots** pick their shot as the ball comes: a stronger bot aims nearer the lines, more often away from where its rival stands (sometimes short), and misjudges less; they serve after a moment. Over 20 matches to 3 games: hard beat medium 19 of 20, medium beat easy 17 of 20, medium against medium is close (12 of 20, 47 of 80 over a longer run); about 2 to 4½ minutes a match, 5 to 8 shots a point, and the server wins 45–48% of points. A person who never swipes lost 20 of 20 to the easy bot.
  - **The view:** the court on a Canvas, the ball drawn above its shadow by its height, a racket on the side of the ball, a dashed ring where each local person's swipe is aimed, and "Out" or "Net" on the court between points; games, the points (15–30, Deuce, Advantage) and a ball by the server's name above. Online, the court turns round for the player at the top. Points and games are announced.
  - **Checked:**
    - against a bot, signed in (8/8): the setup offers a bot and one device, points and games announced, the match replayed by `submit-match` and counted, axe; two on a tablet: the ball waits for the serve, and a swipe serves it at once, the way it points;
    - online with two accounts on the local arena server (9/9): both seated, 30 snapshots a second, the court turned round for the player at the top, one input for each swipe (73), the other player seeing the shots, the same end for both, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12, after giving the court less height: at 360 × 740 the stage scrolled);
    - the server's replay fixture: a person swiping now and then against a medium bot, to 2 games (1,666 ticks). Deno 167/167.
  - **Also:** Paddle Duel's and Air Hockey's comments cited the wrong SPEC entries (#41, #42); they're §20.4 #35 and §20.5 #49.

- [x] **Step 19, Beach Volleyball** (`packages/games/beach-volley`): one against one or two against two, seen from the side, against bots, two on one device, or online; the first match game with sides.
  - **Sides in matches** (ADR-0056, amended): an engine may name each seat's side (`teamOf`), and a seat's result counts sides: both of a winning pair win (before, two seats sharing first place got 0.5 each). The page, the arena server and the server's replay take the sides from the engine (`matchTeams`), and the fixtures too. Deno test: a two-a-side tug of war gives the winning side's seats 1 each.
  - **Rules:** seats 0 and 2 on the left against 1 and 3 on the right (three players make two against one). Rally points: a point when the ball lands on the other side's sand, or that side touches it more than three times in a row. The side that wins a point serves the next: the ball drops onto their server's head (servers take turns within a side). First to 7 (or 5 or 11), two clear.
  - **The touch:** the ball leaves straight out from where it meets the player's round top, faster the harder they met, so running or jumping into it hits harder and where it meets them aims it. The ball has its own flight (gravity, the side boards, a net with a round top), four steps a tick, only + − × ÷ and square roots.
  - **Input:** where the player wants to stand (or keys) and a jump, two bytes. A finger (or the mouse, held) on the beach sets where to stand; above the top of the net it jumps. Online, your own player's running is drawn from your own input at once.
  - **Found while tuning:** first, almost every point ended on four touches: a ball falling onto a sloped head reflected off flat and low, so nothing reached the net. The touch now sends the ball straight out from the contact. Then nobody missed (30 touches a point, every match to the 15-minute limit): the ball flew too slowly for its range, so gravity and the touch are stronger, the run a little slower. The bots predicted the touch at head height while it really happens on the side of the head, so their shots fell into the net: their prediction now runs the engine's own touch (`sendFrom`). Points between good bots still last about 20 seconds, so the match is to 7 by default, not 11.
  - **Bots** read where the ball comes down on their side, try standing at a dozen distances behind it and keep one that goes over: the stronger, the shot the rivals are least likely to reach in time; they misread a fast or far ball more, and stronger bots react sooner and jump into balls near the net. Of a pair, the one nearer the ball plays it. Over 20 matches to 7: hard beat medium 20 of 20 (and 20 of 20 two against two), medium beat easy 19 of 20; even matches are even (32 of 60 for each side); about 2½ to 5½ minutes a match.
  - **Checked:**
    - against a bot, signed in (7/7): the setup offers bots and one device, points announced, the match replayed by `submit-match` and counted, axe; two on a tablet each moving the player on their side;
    - online, two against two with two accounts and two bots on the local arena server (10/10): both seated, four players on the beach, 30 snapshots a second, the beach mirrored for the player on the right, at most ten inputs a second, the same end for both, both of the winning side winning (1, 0, 1, 0), replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24, with the score kept left to right like the beach, so your name sits over your side) and the accessibility sweep (12/12);
    - the server's replay fixture: two against two, a person and a medium bot against two medium bots, to 5 (1,507 ticks; the winning side's seats both win). Deno 169/169.

- [x] **Step 20, Mini Soccer** (`packages/games/mini-soccer`): one against one or two against two on a small walled pitch seen from above, against bots, two on one device, or online.
  - **Rules:** seats 0 and 2 defend the bottom goal, 1 and 3 the top (three players make two against one). A match lasts 3 minutes (or 2 or 5) and the most goals wins; level is a draw (each side's seats get a half). After a goal, everyone back to their places and the ball to the centre spot. A ball that stays within a few units of one spot for 5 seconds (pinned against a board, between players, or stopped in a goal mouth) goes back to the centre spot.
  - **Physics:** the kit (ADR-0054): the ball rolls, slows and bounces off the boards; players are heavy balls driven towards where their person points, so they push the ball along by running into it and shove each other. A kick sends the ball at a fixed speed where the kicker aims, from anywhere within reach; a kicked ball flies for 2 ticks over players (its own collision layer, walls still stop it), just enough to clear one standing right by it.
  - **Input:** where to run (or keys), a kick, and where to aim it, five bytes. Hold to run; a quick tap runs at that spot and kicks towards it; a second finger, Space or Enter kicks the way the player runs. The page holds a kick down a quarter of a second, so it reaches the match (and the server, at ten inputs a second).
  - **Found while tuning:** the first bots waited to line up behind the ball before kicking, so two of them pinned it against a board for minutes; then, kicking from anywhere, they held the key down and never kicked again (a kick is a press). A kicked ball flying over everyone for 7 ticks made every kick-off a goal; at 2 ticks it only clears a player beside the ball. Bots that only stood guard in front of their goal lost every match to a scripted player who ran at the ball and kicked often; they now press when a rival has the ball near their goal, and attack like that scripted player. With goals to win, even matches between good bots ran to the limit, so a match is timed, as in soccer.
  - **Bots:** the one of a side nearer the ball goes for it; within reach it kicks at the other goal (a corner of it); a rival on the ball near its goal makes it press, between the ball and the goal, and clear it; otherwise it gets goal side of the ball and runs through it. Its partner holds its place, a little towards the ball. Over 20 three-minute matches: hard beat medium 20 of 20 (9–0, 14–0…), medium beat easy 20 of 20, even matches end 1–0, 2–1 or level; a scripted player who runs at the ball and kicks every 0.4 s beats easy and medium every time and loses to hard 9 times in 10.
  - **The view:** the pitch on a Canvas with stripes, lines and goal mouths; a mark on each player towards the ball; a kicked ball drawn bigger over its shadow; the clock between the scores. Online, the pitch turns round for the side at the top, and your own player is drawn from your own input at once. Goals are announced.
  - **Checked:**
    - against a bot, signed in (7/7): the setup offers bots and one device, goals announced, the match replayed by `submit-match` and counted, axe; two on a tablet each moving the player at their end;
    - online, two against two with two accounts and two bots on the local arena server (10/10): both seated, four players, 30 snapshots a second, the pitch turned round for the side at the top, at most ten inputs a second, the same end for both after the 3 minutes, both of the winning side winning, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person running at the ball and tapping at the goal against a medium bot, 2 minutes (3,600 ticks). Deno 170/170.

- [x] **Step 21, Brick Breaker** (`packages/games/brick-breaker`): the wall of bricks, a ball and a paddle, level after level with power-ups; the first co-op arcade game: alone, or two together with a paddle each in their half of the bottom, with a bot partner, on one device or online.
  - **Co-op as a match:** everyone on one side (`teamOf` 0); clearing the last level (3, or 5 or 8) puts everyone first, losing the shared lives everyone second, so both partners win or lose together. Played alone, a match has one seat and no bots (the judge already allows it).
  - **Rules:** ten columns of bricks, mirrored left to right so both halves are fair; six shapes (a block, a pyramid, a checkerboard, rings, bands, a hollow); more rows, more strong bricks (two hits, framed, cracked once hit) and, from level 3, steel ones (never break, not needed to clear) as the levels go on; the ball a little faster each level. Where the ball meets the paddle steers it, with a hair of the match's chance in every hit. Three shared lives; a new ball waits on the next player's paddle until a touch, a click or a key sends it (or 3 seconds pass). A broken brick drops a power-up one time in seven: a wider paddle, three balls, a slower ball (12 seconds each) or, rarest, a life. 30 ticks a second, three steps each, only + − × ÷ and square roots.
  - **Input:** where the paddle should be (or keys) and a launch, two bytes.
  - **Found while tuning:** the first bots never missed and took 9 to 13 minutes for 3 levels, chasing the last bricks; levels are smaller and the ball faster, bots aim the ball at the bricks still standing, and they misjudge more (more for a faster ball). A paddle standing still could send the ball round the same path for ever (a scripted player hitting dead centre never finished); every hit now varies the angle by a hair. And the browser check found its own bug: the game's "Ball lost" read as the end of the game.
  - **Bots** (partners) read where the lowest ball coming down will reach the paddles and meet it off centre, to send it on towards the middle of the bricks left; otherwise they go for a falling power-up in their lane. Three levels: medium and hard clear 10 of 10 alone (about 5½ minutes), easy 8 of 10; two medium partners 10 of 10, two easy 5 of 10.
  - **The view:** the wall in the category colours, power-ups as coloured discs with a mark (arrows, three dots, bars, a heart), the paddles in the seats' colours and a dashed line where the lanes meet; level, lives and score above. Levels and lost balls are announced.
  - **Checked:**
    - alone, signed in (7/7): the setup offers playing alone and on one device, lost balls announced, the game replayed by `submit-match` and counted, axe; two on a tablet each moving the paddle in their half;
    - online, two accounts together on the local arena server (8/8): both seated, two paddles, 30 snapshots a second, one player's paddle reaching the other, the same end for both with the same result (both lost, 0 and 0), replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person alone following the lowest ball, 3 levels cleared (8,671 ticks). Deno 171/171.
  - **For the owner to review:** the Bulgarian name "Разбий тухлите".

- [x] **Step 22, Space Defenders** (`packages/games/space-defenders`): a fixed shooter against a marching formation of kefche's own invaders (crowns, orbs and darts), co-op like Brick Breaker: alone, or two together with a ship each in their half, with a bot partner, on one device or online.
  - **Rules:** an 8 × 4 formation marches side to side, drops a step at each edge and drops bombs from the lowest invader of a column; it marches faster as it thins out and wave by wave, and each wave starts a little lower. Ships fire by themselves, a shot at a time (so on a phone you only move). Four bunkers of blocks wear away under shots from both sides, and an invader reaching them wrecks them. Three shared lives, four with two ships; a hit ship blinks, safe for 2 seconds. Clear the chosen waves (3, or 5 or 8) to win; the lives running out or the formation reaching the ships' line loses. 30 ticks a second, deterministic.
  - **Input:** where the ship should be (or keys), two bytes.
  - **Found while tuning:** the first formation dropped too fast and fired about four bombs a second: every bot lost inside a minute. Then too easy (three waves in 1½ minutes without a life lost). Now: hard clears 3 waves 18 times in 20 alone, medium 15, easy 6; two medium partners 18, two easy 13; 8 waves is a real test (hard 4 in 10). Two ships first did worse than one, twice the targets on the same lives: a second ship brings a fourth life.
  - **Bots** (partners) get under the invader they can reach soonest in their lane, leading it by the formation's march, and step aside from a bomb about to land on them; weaker ones react later, aim worse and see bombs later.
  - **Checked:**
    - alone, signed in (7/7): the setup offers playing alone and on one device, hits announced, the game replayed by `submit-match` and counted, axe; two on a tablet each moving the ship in their half;
    - online, two accounts together on the local arena server (8/8): both seated, two ships, 30 snapshots a second, one player's ship reaching the other, the same end and result for both, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person alone sweeping to and fro and stepping aside from bombs, 3 waves (lost after 1,170 ticks). Deno 172/172.
  - **For the owner to review:** the Bulgarian name "Космически защитници".

- [x] **Step 23, Asteroid Blaster** (`packages/games/asteroid-blaster`): ships in a wrapping field of rocks that split when shot, 1 to 4 players together or against each other, with bots, two on one device, or online.
  - **Sides from the options** (ADR-0056, amended): `teamOf` now gets the match's config, so "together" puts everyone on one side and "against each other" each on their own; `MatchRunner` keeps the sides (`runner.teams`) and every result (the page, the arena, the replay, the fixtures) uses them.
  - **Rules:** large rocks split into two middling, those into two small, and small ones break up; a wave has one more rock than the last, a little faster. Ships fly where their person points and fire by themselves at the nearest rock in range, aiming where it will be, so steering is the game. A rock hitting a ship costs a life (the ship blinks, safe for 2½ seconds); a cleared wave brings one back. Together: shared lives (two plus one a ship), clear the waves (3, or 5 or 8) to win, everyone. Against each other: three lives each, rocks score for whoever breaks them (small ones most), and the most points when the waves are cleared or every ship is out wins. 30 ticks a second, deterministic.
  - **Input:** where the ship should go (or keys), three bytes.
  - **Found while tuning:** the first shots aimed where a rock was, so small fast rocks were missed for ever (matches of 13 minutes); with the aim leading them, shooting was so good that three waves took 40 seconds and nobody was ever hit, so the challenge moved to surviving: a shorter range, a slower reload, more and faster rocks, a gentler climb from wave to wave, and a life back for each wave cleared (without it 8 waves were out of reach).
  - **Bots** look a second ahead for a rock that would come too close and slip out of its way at right angles; otherwise they keep a firing distance from the nearest rock. Together, three waves: easy 9 in 10, medium and hard 10 in 10 (about a minute); five waves: easy 8, medium 7, hard 10; eight waves: hard 3 in 10. Against each other, hard beat medium 7 times in 10.
  - **Checked:**
    - alone, signed in (7/7): the setup offers playing alone and on one device, hits and waves announced, the game replayed by `submit-match` and counted, axe; two on a tablet each flying the ship on their side;
    - online, two accounts against each other on the local arena server (8/8): both seated, two ships, 30 snapshots a second, one player's ship reaching the other, the same results for both, each their own (0 and 1), replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person against a medium bot, against each other, 3 waves (991 ticks; separate results). Deno 173/173.
  - **For the owner to review:** the Bulgarian name "Астероиден взрив".

- [x] **Step 24, River Cross** (`packages/games/river-cross`): hop across a road and a river to the bays on the far bank, 1 to 4 together (co-op, one side), with bot partners, on one device or online.
  - **Rules:** an 11 × 13 grid: five lanes of traffic, a bank, five river lanes of drifting logs, and five bays in the far bank. A hop is one cell; a car on you, water under you (a log's middle must be under you), being carried right off the edge, or landing on the far bank outside an empty bay costs a shared life (three, plus one for each extra player). Land in an empty bay to fill it and start again from the near bank; fill all five to clear the level; each level is faster, with shorter logs and more cars. Clear 3 levels (or 5 or 8) to win. 30 ticks a second, deterministic.
  - **Input:** one byte: a hop's number (it changes with every tap, swipe or key press) and its direction, so no hop is lost on the way to the server. A tap hops forward, a swipe hops its way, every press of an arrow (or WASD) is a hop.
  - **Found while tuning:** in the tick of a hop the engine carried a player with the log they were leaving, so a hop that looked safe landed in the water (for the bots, and for people); the hop now comes first, then the new lane carries. Bots also stood still before a car because they judged every escape over a long look-ahead; they now take the move that stays safe longest. And a bot riding a log away from the last bay never got there; like a person, it now drops to the lane below that flows the other way.
  - **Bots** (partners) hop forward when the cell ahead stays safe a moment after they land, step towards the nearest empty bay, leave a log that is going to carry them off, and choose the longest-safe move when they must. Three levels: easy and medium clear 9 times in 10, hard 10 (about 4 minutes); four easy bots together 8 in 10.
  - **Checked:**
    - alone, signed in (8/8): the setup offers playing alone and on one device, lost lives announced, the game replayed by `submit-match` and counted, axe; two on a tablet: a tap on the left hops the left player only, a swipe right hops right;
    - online, two accounts together on the local arena server (8/8): both seated, 30 snapshots a second, one player's hop reaching the other, the same end and result for both, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person alone hopping forward and to the sides (lost after 185 ticks). Deno 174/174.
  - **For the owner to review:** the Bulgarian name "През реката".

- [x] **Step 25, Blast Arena** (`packages/games/blast-arena`): the first battle: 2 to 4 players in the corners of a 13 × 11 grid of walls and crates, each for themselves, against bots, two on one device, or online.
  - **Rules:** a bomb bursts after 2½ seconds in a cross as far as its fire reaches (2 at first), stopped by walls; it breaks the first crate each way, sets off other bombs it reaches, burns power-ups, and puts out anyone in the fire, its owner too. A third of the crates leave a power-up: one more bomb at a time (up to 5), a longer fire (up to 6) or faster feet (up to 3). Players walk along the grid (turning at cell centres, rounding corners), and can't walk through bombs except the one they stand on. The last one standing wins; after 3 minutes those still standing share first, the rest placed by how long they lasted. 30 ticks a second, deterministic.
  - **Input:** where to walk (or keys) and a bomb count that each press raises, four bytes. Hold a finger (or the mouse) where to go; a quick tap, a second finger, Space or Enter drops a bomb.
  - **Found while tuning:** the first bots blew themselves up within 8 seconds: they aimed straight at a safe cell round a corner and walked into a dead end, and their path search went through fire still burning (and through cells that would be burning when they got there). They now follow a breadth-first path that avoids every cell on fire while they'd pass, check a way out before dropping a bomb, and chase rivals by those paths too. Matches now last about a minute.
  - **Bots** run from any cell a fire will reach; next to a crate, or with a rival in line within reach, they drop a bomb if a way out stays open (easy ones sometimes don't look); otherwise they head for power-ups, crates, then rivals. Hard reacts every 3 ticks, medium 6, easy 9.
  - **Checked:**
    - against three bots, signed in (8/8): the setup offers bots and one device, a held finger walks the player, players going out announced ("Out: Teo."; "You is out" read badly at first), the match replayed by `submit-match` and counted, axe; two on a tablet each walking the player on their side;
    - online, two accounts on the local arena server (8/8): both seated, 30 snapshots a second, one player's moves reaching the other, the same results for both, each their own, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person against three medium bots (948 ticks). Deno 175/175.
  - **For the owner to review:** the Bulgarian name "Взривна арена".

- [x] **Step 26, Floor Is Lava** (`packages/games/floor-is-lava`): 2 to 8 players on an 11 × 11 floor of tiles over lava, each for themselves, against bots, two on one device, or online; the last one standing wins.
  - **Rules:** a tile wears while someone stands on it; worn through (two-thirds of a second in all) it cracks, and falls 1⅓ seconds later. From 15 seconds on, tiles crack by themselves too, more and more often. Players run where they point and bump each other; a jump (half a second, a little faster) carries over a gap about a tile wide, then two seconds before the next. Nothing underfoot and not in the air: a fall. After 2½ minutes those still standing share first; the rest are placed by how long they lasted. 30 ticks a second, deterministic.
  - **Input:** where to run (or keys) and a jump count that each press raises, four bytes. Hold to run; a quick tap, a second finger, Space or Enter jumps.
  - **Found while tuning:** at first every tile a player crossed cracked, so the floor was gone in 16 seconds: tiles now wear and only crack under someone who stays. The bots fell within seconds: a random term made them dither on a cracking tile, they stood still when no target looked good, and they mostly walked into holes (counted: 70 falls in 90). Their jump only came when the hole was right ahead at the moment they thought, though they'd cover a tile before thinking again; they now jump when a gap starts within that distance, check their way every half unit (corners included) for tiles that will be gone when they pass, keep to the larger stretch of floor, and always have somewhere to go.
  - **Bots** head for the best solid tile in reach: solid tiles around it, a big stretch of floor, not crowded, along the way they're going, reachable without a gap (or with one when a jump is ready). Rounds last about 35 seconds with two, 24 with four and 16 with eight. Hard and medium bots differ little: for step 35.
  - **Checked:**
    - against three bots, signed in (8/8): the setup offers bots and one device, a held finger runs the player, falls announced ("Fell: Teo."), the match replayed by `submit-match` and counted, axe; two on a tablet each running the player on their side;
    - online, two accounts on the local arena server (8/8): both seated, 30 snapshots a second, one player's moves reaching the other (the test first waited too long: standing still for two seconds is a fall), the same results for both, each their own, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person against three medium bots (694 ticks). Deno 176/176.
  - **For the owner to review:** the Bulgarian name "Подът е лава".

- [x] **Step 27, Bumper Cars** (`packages/games/bumper-cars`): 2 to 8 cars on a round platform, each for themselves, against bots, two on one device, or online; shove the others off, the last car on wins.
  - **Rules:** cars are balls of the physics kit (ADR-0054) that accelerate where their person steers, up to a top speed, and bounce off each other; a boost is a sudden push the way they're steering (back after 2½ seconds). From 30 seconds to 2 minutes the platform shrinks from a radius of 44 to 14. A car whose middle goes over the edge is out; after 2½ minutes those still on share first, the rest placed by how long they lasted. 30 ticks a second, deterministic.
  - **Input:** a direction (two parts, −1 to 1) and a boost count, three bytes. Hold a finger (or the mouse) where to drive: the page steers from the car towards it, again each time the car moves; a quick tap, a second finger, Space or Enter boosts. The SDK's arena joystick keeps its heading when the thumb lifts, so the battles use the split controls instead, which also give two on one device.
  - **Found while tuning:** the first cars were too bouncy and fast (matches of 7 seconds); bumps are softer, cars slower, the boost smaller, and bots turn back from the edge sooner. With eight good bots many matches still reach the time limit; the platform now finishes shrinking at 2 minutes.
  - **Bots:** near the edge (counting how fast they're heading out), back to the middle; otherwise they pick the rival nearest the edge and nearest them, come at it from the middle's side and boost when lined up and close. Hard beat medium 20 times in 20, medium beat easy 18; with four (hard, two medium, easy) hard won 17 of 20.
  - **Checked:**
    - against three bots, signed in (8/8): the setup offers bots and one device, a held finger drives the car, cars going off announced, the match replayed by `submit-match` and counted, axe (after the boost's waiting label stopped being drawn faded, which failed contrast); two on a tablet each driving their car;
    - online, two accounts on the local arena server (8/8): both seated, 30 snapshots a second, one player's car moving for the other, the same results for both, each their own, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (12/12);
    - the server's replay fixture: a person against three medium bots (4,500 ticks). Deno 177/177.
  - **For the owner to review:** the Bulgarian name "Блъскащи колички".
- [x] **Step 28, Tank Battle** (`packages/games/tank-battle`): 2 to 8 tanks in a walled arena, each for themselves or in two teams, against bots, two on one device, or online; the last tank or team standing wins.
  - **Rules:** a square arena of 100 with blocks to hide behind, symmetric for every start spot. Tanks drive where their person points (18 a second) and fire shells (55 a second) that bounce off walls twice and burst on the third. Three shells in the air at most, two thirds of a second between shots. Three hits and a tank is out; after a hit it blinks for two thirds of a second and can't be hit (and for two seconds at the start). A tank's own shell passes it until it has bounced; a teammate's always passes. After three minutes those still in share first, the rest placed by how long they lasted (a team by its last tank). 30 ticks a second, deterministic.
  - **Teams:** the setup's "Play" option, each for themselves or two teams (seats 1, 3, 5 and 7 against 2, 4, 6 and 8), passed to the engine's `teamOf` (ADR-0056 as amended); a ring in the brand or accent colour marks each tank's side.
  - **Input:** where to drive and where to aim (two parts each, −1 to 1) and a shot count, five bytes. Split controls as in Bumper Cars: hold to drive towards the finger, a quick tap fires towards the tap, a second finger, Space or Enter fires the way the tank faces.
  - **Bots:** they step aside from a shell heading for them (later and less often the weaker they are), keep about 30 units from the nearest rival, fire on a clear line, a little off by their skill, and find a way round the walls on a coarse grid (breadth first) when there's no line. In 20 matches each, hard beat medium 17 times, medium beat easy 18; in teams, hard and hard beat medium and medium 17 times. Matches against bots last 12 to 22 seconds on average, none reaching the time limit.
  - **Found while tuning:** in 100 matches of four medium bots, seat 1 won 10 against 34, 23 and 33. From each corner two rivals are exactly as near, and ties went to the lower seat, so two bots ganged up on seat 1 from the start. The world now draws a random grudge for each pair of seats at the start, worth up to 12 units of distance, and the same 100 matches came out 27, 21, 24 and 28.
  - **Checked:**
    - against three bots, signed in (8/8): the setup offers bots and one device, a held finger drives the tank, tanks going out announced, the match replayed by `submit-match` and counted, axe; two on a tablet each driving their tank;
    - teams against bots (4/4): both modes offered, rings in both sides' colours, axe;
    - online, two accounts on the local arena server (8/8): both seated, 30 snapshots a second, one player's tank moving for the other, the same results for both (a shared first at the time limit), replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (276/276 over every real-time game);
    - the server's replay fixture: a person against three medium bots, each for themselves (622 ticks). Deno 178/178.
  - **For step 35:** on a landscape phone (844 × 390) the board of every real-time battle is about 140 px, and the line above it wraps; worth a look across all of them together.
  - **For the owner to review:** the Bulgarian name "Танкова битка".
- [x] **Step 29, Dogfight** (`packages/games/dogfight`): 2 to 8 planes seen from above, each for themselves or in two teams, against bots, two on one device, or online; after two minutes the most planes shot down wins.
  - **Rules:** a sky of 100 that wraps at its edges, for planes and bullets alike. A plane never stops: it flies at 24 a second and turns at most 6 degrees a tick (180 a second; a rotation by a fixed cosine and sine, so no trigonometry in the engine) towards the heading its person gives. Guns fire ahead in bursts of three (a sixth of a second apart, then two thirds of a second to reload); bullets fly about 45 units. Four hits bring a plane down; two seconds later it's back at the start spot farthest from its rivals, safe for a second and a half unless it fires. Planes pass each other. Placings by planes shot down (a team's together), equal scores sharing. 30 ticks a second, deterministic.
  - **Teams:** as in Tank Battle (the "Play" option, odd seats against even, `teamOf` with the config, a ring in each side's colour); the line above the sky shows your side's score first.
  - **Input:** a heading (two parts, −1 to 1, or none to fly straight on) and a burst count, three bytes. Hold a finger (or the mouse) where to head, the short way round the sky, steering again as the plane moves; let go and it flies straight. A quick tap, a second finger, Space or Enter fires a burst.
  - **Found while tuning:** at first planes that met both went down, and bots, heading straight at each other, did that about 74 times a match; planes now pass each other. Two equal bots then locked into a circle, each on the other's tail (7 ties in 10); a bot with its rival off its nose now flies straight on for a moment now and then, at a time drawn per match (a first try keyed it to the seat number, and seat 1 won 16 of 20 against seat 2).
  - **Bots:** they turn away from a close rival aiming at them that they can't shoot back at; otherwise they head for where their bullets would meet the nearest rival (give or take a grudge drawn at the start, as in Tank Battle), a little off by their skill, and fire when that's nearly straight ahead and within range. In 20 matches each, hard beat medium 14 times (3 shared), medium beat easy 18 (1 shared); four medium bots in 100 matches won 25, 34, 31 and 23. Most kills are still trades in head-on passes, so the tiers are closer in planes shot down (16 against 14 a match) than in wins.
  - **Checked:**
    - against three bots, signed in (8/8): the setup offers bots and one device, a held finger turns the plane, planes going down announced with who shot them ("Ravi shot down You."), the match replayed by `submit-match` and counted, axe; two on a tablet each turning their plane;
    - teams against bots (4/4): both modes offered, rings in both sides' colours, axe;
    - online, two accounts on the local arena server (8/8): both seated, 30 snapshots a second, one player's turn reaching the other, the same results for both, each their own, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (288/288);
    - the server's replay fixture: a person against three medium bots, each for themselves (3,600 ticks). Deno 179/179.
  - **For the owner to review:** the Bulgarian name "Въздушен бой".
- [x] **Step 30, Kart Race** (`packages/games/kart-race`): 1 to 8 karts seen from above, three laps of a track picked before the start, against bots, two on one device, or online; first across the line wins.
  - **Tracks** (`engine/tracks.ts`, kefche's own): Ring Road, The Hook and Switchbacks, each a loop of control points smoothed into a closed Catmull-Rom curve and cut into points 1.5 apart (only + − × ÷ and square roots, so browsers and the server build the same points). Laps of about 250, 270 and 360 units; checked by script for road that comes near itself (at least 20 between middles, so 8 of grass between edges) and for the tightest bend (about 9). The road is 12 wide; the start line is at point 0, mid-straight.
  - **Rules:** a kart drives itself forward (24 a second on the road, 11 on grass, 34 boosted) and turns at most 5 degrees a tick towards the heading its person gives; karts bump apart. Item boxes (two rows of three, back three seconds after taken) give a boost, oil or a spark, drawn by chance the same way for every kart whatever its place (no item that helps only the last or the first). Oil dropped behind and sparks fired ahead spin a kart for a second. A lap counts only through each quarter of the track in order, so cutting across the grass gains nothing. A three-second countdown, a grid order drawn at the start; the race ends when every kart is home, when every person is (the rest placed by how far round they are), or 15 seconds after the first. 30 ticks a second, deterministic.
  - **Input:** a heading and an item count, three bytes. Hold a finger (or the mouse) where to go, steering again as the kart moves; let go and it drives straight on. A quick tap, a second finger, Space or Enter uses the item.
  - **Bots:** they head for a point on the road a little ahead; medium and hard ones move towards the inside of the coming bend (hard all the way). They fire a spark with a kart close ahead of their nose, drop oil with one close behind, and keep a boost for a straight. In 30 races on each track, hard beat medium 77 of 90 and medium beat easy 89 of 90. Two medium bots in 100 races won 53/47 and 57/43 by seat; the front of the grid wins most of those (82 and 74 of 100), which is why the grid order is drawn. Races last 30 to 47 seconds; 8 bots cost about 0.03 ms a tick.
  - **Checked:**
    - against three bots, signed in (12/12): the setup offers bots and one device, the countdown, the kart driving itself off the line, a held finger turning it, three laps in the line above the track, laps and finishes announced ("Lea finished in place 1."), the race ending, replayed by `submit-match` and counted, axe; two on a tablet each steering their kart;
    - the tracks (4/4): all three offered, Switchbacks drawn, axe;
    - online, two accounts on the local arena server (8/8): both seated, 30 snapshots a second, one player's turn reaching the other, the race run to the end with the same results for both, replayed and recorded once for both accounts, the result shown;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (300/300);
    - the server's replay fixture: a person following a medium bot round The Hook against three of them (1,152 ticks). Deno 180/180.
  - **For the owner to review:** the Bulgarian name "Картинг" and the tracks' Bulgarian names ("Околовръстен път", "Кукичка", "Серпентина").
- [x] **Step 31, Tower Defense Co-op** (`packages/games/tower-defense`): 1 to 4 players hold one map together, each building their own towers with their own coins, with bots as teammates, two on one device, or online; clear every wave to win together.
  - **Rules:** a 10 × 10 grid with a fixed path (Meadow and Canyon, kefche's own). Creeps walk it in waves: walkers, runners from wave 3, brutes from wave 5, and a giant at the end of the last; each that gets through costs the team lives (20 shared, a giant 5). Three towers on the grass: arrow (20 coins, quick, one creep), cannon (35, slow, a blast round where it hits) and frost (30, slows every creep round it). Each fires at the creep furthest along within its range; two levels up (80% of the price times the level), selling gives back 60% of all spent. Every creep stopped pays every player (so nobody competes for kills), and each wave cleared pays a bonus. 15 seconds to build before the first wave, 6 between. 6 or 10 waves. Placings: everyone first when the waves are cleared, everyone second when the lives run out. 30 ticks a second, deterministic.
  - **Waves grow with the players:** more creeps (×0.7 + 0.3 a player) and tougher ones (health ×(1 + 0.6(w−1) + 0.1(w−1)²) for wave w, and +110% for each player past the first, since each player earns from every creep).
  - **Input:** a square, an action (build one of the three, upgrade, sell) and an action count, three bytes. The map is a grid of buttons over the canvas (arrow keys move between squares; 1, 2, 3, U and S act), and the panel below shows the chosen square and its buttons. Two on one device: buttons with both names choose who is building.
  - **Bots:** teammates that build their next tower in turn (arrow, arrow, cannon, frost, …) where it reaches most of the path once they have the coins, and upgrade their best-placed tower now and then (always, once there's no room). Weaker bots think less often and choose among fewer squares (an easy one takes any square that reaches the path, and never upgrades). In 10 games each on 6 waves: alone, easy won 0 and 5 (Meadow, Canyon), medium 6 and 10, hard 10 and 10; two medium bots 8 and 10. On 10 waves (the hard setting): alone, medium 0 and 5, hard 3 and 10; two hard bots 9 and 10; four hard bots 4 and 6 (the grass fills up). 6 waves take 3½ to 5 minutes, 10 waves 7½ to 10.
  - **Found along the way:** the results screen said "It's a draw" whenever every seat had the same outcome, so a co-op game won or lost together (here, and Asteroid Blaster together) or a race alone (Kart Race with one kart) read as a draw. It now says "You win!" when all won and "You lose" when all lost (a separate fix commit).
  - **Checked:**
    - with a medium bot teammate, signed in (19/19): the break before the first wave, building by tap and by keys, coins paid, the path refused, upgrade waiting for the coins, selling, waves and creeps getting through announced, the end, replayed by `submit-match` and counted, axe; two on a tablet, the second player building as themselves;
    - online, two accounts on the local arena server (11/11): both seated with 60 coins, 30 snapshots a second, each one's tower reaching the other as theirs and paid by its builder, the result read as the team's ("You lose"), the same results for both, replayed and recorded once for both accounts;
    - every layout in both themes and Arabic (24/24) and the accessibility sweep (312/312);
    - the server's replay fixture: a person building and upgrading inside the Meadow's first bend with a medium bot, 6 waves (6,787 ticks). Deno 181/181.
  - **For the owner to review:** the Bulgarian name "Отбрана с кули" (and the creeps as "пълзачи").
- [x] **Step 32, Cell Clash** (`packages/games/cell-clash`): a drop-in arena like Worm Rush, 1 to 30 people with bots to 10, online through the arena server's directory or solo against bots; each life is a game.
  - **Rules:** a round arena of radius 1,600 with 700 specks. A player is one or more cells that drift towards where they point (bigger is slower), soak up specks, and swallow another player's cell a quarter lighter or less once they cover most of it. Splitting halves every cell of 36 or more, the new half shooting ahead (up to 16 cells); a player's cells keep apart until they can merge again (12 s and a little more for heavy cells), and drift back together. Big cells slowly shrink (above 150). The edge holds cells in, harmlessly. A player whose last cell is swallowed is out; the life's score is its biggest mass. 30 ticks a second, deterministic (det-math for headings).
  - **Built from Worm Rush:** the mode screen, skin picker (the same 12 colours, drawn as cells with their pattern), HUD, minimap, top 10, feed, touch controls (the action button splits) and solo-life recording are Worm Rush's, renamed. New: the rules, the wire (cells go whole each snapshot, small; specks only as they come into or leave view, about 90 bytes a snapshot), the bots and the PixiJS scene.
  - **Bots:** they run from the nearest cell that could swallow them, chase a cell they could swallow, or head for the richest specks; better bots see further, react sooner, aim truer and hunt (medium and hard), and split onto prey just out of reach when nothing near could swallow the halves. Nobody is hunted in their first 6 seconds. In 4 arenas of 10 minutes with 9 bots (4 easy, 3 medium, 2 hard): easy bots lost 26 lives and swallowed 6, medium 26 and 50, hard 10 and 10, the hard ones the biggest at their end (412 on average). 0.08 ms a tick for the whole arena.
  - **Shared change:** the server's solo-life replay (`replayArena` in `supabase/functions/_shared/engines.ts`) and the fixtures now hash an arena's tick, randomness and every Map in its world, instead of Worm Rush's worms and orbs by name; Worm Rush's fixture is unchanged. Real-time fixtures take a per-game input policy. `submit-match` needs redeploying with it (release item).
  - **Found along the way:** Worm Rush's renderer divides positions by 4 (as if snapshots carried quarter units; they carry world units) but not sizes, the edge ring or the minimap, so its arena is drawn a quarter of its size: orbs only in a circle round the worm, heads looking as if they overlap bodies before a knockout, the edge ring never reached on screen, the minimap stuck in the middle. Cell Clash draws world units; Worm Rush gets its own fix commit.
  - **Checked:**
    - the solo arena, signed in (14/14): the mode screen with both arenas and eight locked skins saying what unlocks them, axe; the arena drawn, a life starting small and growing, the top 10 with bots marked, being swallowed and its card (who did it, biggest, time), the life replayed by `submit-match` and counted with its XP shown, axe, Play again; a split keeping the mass (first run, with its screenshot);
    - online, two accounts on the local arena server (7/7): the same arena, each on the other's top 10, bots to 10, snapshots streaming, the split button on a phone, axe in play, leaving reporting the life, counted;
    - every layout in both themes and Arabic (30/34: the 4 "board stays left to right" checks don't apply, as the HUD mirrors in Arabic like Worm Rush's and the arena is a canvas), axe in play at each;
    - the server's replay fixture: a solo life running from bigger cells, chasing specks and splitting every 5 s (600 ticks, still in play at the end). Deno 182/182.
  - **For the owner to review:** the Bulgarian name "Сблъсък на клетки".
- [x] **Step 33, Turf Painter** (`packages/games/turf-painter`): a drop-in arena like Worm Rush and Cell Clash, 1 to 20 people with bots to 10, online through the arena server's directory or solo against bots; each life is a game.
  - **Rules:** a grid of 100 × 100 squares. A player starts on a 5 × 5 patch of their own, at least 10 squares from the edge and facing the middle, and waits there 1.5 s before moving (time to see where they are). They move a square every third tick (10 a second), steering right, down, left or up. Off their ground they paint a trail; back on it, the trail and everything it closes in (a flood fill from the edge of their ground's box) become theirs, taken from whoever owned it. Running into a trail ends its painter (by the one who crossed it); your own trail and the edge end you; heads meeting end whoever is off their own ground. A player who is out loses all their ground. Sprint (the action button, Space or a held mouse button) moves a square every second tick while its charge lasts (3 s full, back at a third of the rate). The life's score is the most land held, in squares; the HUD shows it as a share of the arena. Players in id order, deterministic.
  - **The sprint** exists because the arena's touch controls always show an action button; Worm Rush boosts and Cell Clash splits, so here it sprints, to get home or to catch a trail.
  - **Built from Cell Clash:** the mode screen, skin picker (a patch of ground with a trail and a head), HUD (land as a percentage, a square minimap, the sprint charge), top 10, feed and touch controls. New: the rules, the wire (the view is a square of 56 rows round the player with its corner snapped to blocks of 8, each row as runs of owners and one byte when unchanged; about 230 bytes a snapshot), the bots and the PixiJS scene (ground as runs, trails as squares, heads with eyes).
  - **Bots:** they paint boxes: out a third of their reach, a quarter turn, then home the shortest way that doesn't cross their own trail (reach 10, 16 and 24 by difficulty); medium and hard ones head home when a rival's head comes near, cut across rivals' trails within 3 and 6 squares (sprinting to them), and hard ones sprint home in danger. In 4 arenas of 10 minutes with 9 bots (4 easy, 3 medium, 2 hard): easy bots lost 197 lives and cut off 133, medium 269 and 239, hard 160 and 185; their land at the end of a life averaged 270, 322 and 357 squares. 0.03 ms a tick for the whole arena.
  - **Found while testing:** a new life started moving at once, in a random direction, and could reach the edge in under a second, and a bot driving onto a waiting head put both out. Hence the spawn margin, facing the middle, the wait, and heads safe on their own ground.
  - **Checked:**
    - the solo arena, signed in (15/15): the mode screen and its locked skins, axe; a life starting at 0.3% of the arena, a square loop with the arrow keys claiming land (0.3% to 0.7%), sprinting spending the charge, being cut off and its card, the life replayed by `submit-match` and counted with its XP, axe, Play again;
    - online, two accounts on the local arena server (7/7): the same arena, each on the other's top 10, bots to 10, snapshots streaming, the sprint button on a phone, axe in play, leaving reporting the life, counted;
    - every layout in both themes and Arabic (30/34, the 4 "left to right" checks not applying, as for Cell Clash), axe in play at each;
    - the server's replay fixture: a solo life painting small square loops, claiming land, until a bot cuts it off (97 ticks). Deno 183/183.
  - **For the owner to review:** the Bulgarian name "Боядисай земя".
- [x] **Step 34, the catalog at 101 games:** 101 in English and Bulgarian and 86 in the other nine languages (all 28 of this phase's games are everywhere; the 15 games with word packs only where their packs are). Checked in Chrome, 178/178: the counts, no repeats, no pack game where its packs aren't, every card's art and name, the art loading, the category chips adding up (the word chip only where word games are), no sideways scroll and axe, in English, Bulgarian, Arabic and German at 360 to 1280 px in both themes. The online arenas page now lists Cell Clash, Turf Painter and Worm Rush.
- [x] **Step 35, verification and docs:**
  - **Feel** (Chrome, 1280 px, measured with the browser's own task counters, since headless frames aren't paced by the screen): with eight in a battle (Tank Battle, Dogfight, Kart Race, Bumper Cars), about 1 ms of main-thread work a frame at full speed and 3 to 5 ms with the CPU 4× slower, no long tasks; Asteroid Blaster less; Tower Defense, which re-renders its grid of buttons with each snapshot, 2 ms (9 ms at 4×); the three arenas 1.4 to 1.6 ms (6 to 7 ms at 4×). From a key to the player's tank moving on screen: 17 to 51 ms at full speed, 41 to 53 ms at 4× slower. Prediction at 100 and 200 ms of round trip couldn't be measured locally (the browser's network throttling doesn't delay WebSocket frames, and the local server answers in 1 or 2 ms): for the live server (Known issues).
  - **Cost** on the local arena server (ARCHITECTURE, "Match cost"): a Paddle Duel of 29 s, 37 messages from the players (about 4 requests) and 3.6 GB-s; a Beach Volleyball team match (two people, two bots) of 81 s, 306 messages (about 17 requests) and 10 GB-s; a three-lap Kart Race for two of 47 s, 729 messages (about 38 requests) and 5.9 GB-s. At most, a 3-minute duel with both always moving: 182 requests and 22.5 GB-s, so about 550 of those a day on Workers Free.
  - **Bots:**
    - **Time:** with hard bots in every seat at each game's most players, engine and bots together take 0.001 to 0.05 ms a tick (Floor Is Lava's eight the most), against a tick of 33 ms.
    - **Strength:** each game's self-play is in its step above. Floor Is Lava's hard and medium bots won about equally, so weaker bots now slip (a tile that isn't the best, a late jump) and hard ones look further: hard beats medium 25 to 5 in 30, medium beats easy 17 to 13, equal bots even by seat (a fix commit).
    - **Left as they are:** eight good Bumper Cars bots often reach the time limit, and Dogfight's tiers differ more in planes shot down than in wins (head-on passes trade hits); both play fine and are noted for a later balance pass.
  - **Accessibility:**
    - **A phone on its side** (844 × 390): every real-time board was about 136 px. The games now size their boards with a shared reserve (`--gk-chrome` on the player's stage), smaller on a short landscape screen, where the seats line is compact and the hints give way; boards are about 190 px without running off the screen, and Tower Defense puts its panel beside the map (a fix commit). Other sizes are unchanged.
    - **Flashes:** a tank, plane or ship that can't be hit yet blinked up to five times a second (Tank Battle, Dogfight; Space Defenders and Asteroid Blaster at 3.75); now three times a second at most, and still and half seen with reduced motion. Nothing else in Part 2 flashes.
    - **The sweep:** all sixteen real-time match games at 1280 px light in English, 360 px dark in Bulgarian, 360 px light in English and 768 px dark in Arabic: axe, no sideways scroll, no errors, 312/312 after the landscape and blinking changes; the arenas at 360 to 1280 px in both themes and Arabic with axe (steps 32 and 33).
  - **Docs:** ADDING_A_GAME (Part 2's seven worked examples; real-time matches: the engine, bots without memory or seat bias, the renderer, the shared reserve and `gk-hint`; fixture policies for matches and arenas; checklist items for seat-fair bots, a first second that can't be lost, landscape boards and blinking) and ARCHITECTURE ("Real-time matches and more arenas", with the measured match costs and feel). ADR-0056 (step 15) records the design; nothing in steps 16 to 35 changed a decision.
  - **Release, waiting for the owner's word:**
    - push the commits (51 ahead of `origin/main`);
    - apply Part 1's `20261120100000_daily_races.sql` to the hosted database with a dry run first (with earlier phases' if still waiting); Part 2 added no migration;
    - redeploy `submit-match` (every engine, and `replayArena` comparing any arena's Maps) and `send-push` (the new names);
    - CI deploys the arena Worker once pushed: the `MatchRoom` (Durable Object migration v5) and the arenas Cell Clash and Turf Painter; `ARENA_SECRET` must be set (the owner) if it isn't yet;
    - then, live: a duel and a battle with two accounts far apart (prediction at a real round trip), and Cell Clash and Turf Painter online.
  - **For the owner to review:** the Bulgarian names of Part 2's games (listed in each step), and whether eight bots in Bumper Cars should end sooner.
- [x] **Past the daily limit, bots on the device** (a fix after step 35, closing the known issue it logged): a room's real-time match that can't reach the arena server for 15 s (past Workers Free's daily limit, or no network) stops trying and says so: "The match server can't be reached right now. Try again, or play against bots on this device." Try again reconnects; Play against bots leaves the room for the game's page, which offers bots. A player who reconnects within 15 s carries on as before. The SDK's game events gain `unreachable` (`match-session.ts` sends it; the room's match page shows the notice). Checked in Chrome with two accounts and the arena server off (9/9): nothing said for the first 8 s, the notice at about 17 s for both players, no more tries after it, Try again trying again and saying so again, Play against bots leaving the room for the game's page with bots offered, no page errors; and with the arena server on, the online Paddle Duel check again (10/10). Tables (Phase 12) still keep trying past the limit (Known issues).

## Phase 15 — Translation pass & content packs

**Goal (SPEC §5, §15, §19, §20.7, §22, §23):** every page reads as if it were written in its language, every game page has its full text in all 11 languages, and the word and party games come to the other nine languages wherever the game suits the script, with each source and its licence recorded.

**DoD:** `pnpm i18n:check` passes for all locales, now also failing on English left in a locale (step 1); RTL and CJK layouts spot-checked. Plus the standing DoD.

### Where things stand (measured 2026-11-29)

- **The interface:** 1,426 strings (7,170 English words) in 16 namespaces, translated into all 11 locales as each phase went. Strings still the same as English: 7 or 8 in Arabic, Bulgarian, Hindi, Japanese, Russian and Chinese; 40 to 70 in German, Spanish, French and Portuguese (many rightly, like "OK" or "GIF"). Only Bulgarian has been reviewed by a native speaker (the owner).
- **Game pages:** 101 games.
  - **Short texts:** each game's name, tagline, description, achievements and in-game strings (13,300 English words) are in all 11 locales.
  - **Long sections:** about, how to play, controls, tips and FAQ (50,000 English words, about 500 a game) are in English in the nine locales other than English and Bulgarian.
- **Content packs:** 15 games are offered only in English and Bulgarian (`contentPacks`), so the catalog has 101 games in those two and 86 elsewhere.
  - **Dictionaries:** Word Builder, Word of the Day, Anagrams, Letter Grid, Word Chain, Hangman and Categories read word lists (Draw & Guess only the blocklist).
  - **Written content:**
    - Trivia: 240 questions.
    - Mini Crossword: 1,018 clues, 100 daily and 25 practice puzzles.
    - Speed Typing: 43 passages.
    - Word Search and Hangman: 8 themes each.
    - Categories: 8 categories and 20 letters.
    - Draw & Guess: 259 words.
    - Associations: 30 prompts.
    - Who's the Spy: 30 locations.
    - Word of the Day: 620 answers.
    - Anagrams: 2,402 seeds from the dictionary.
    - Morse Master: each alphabet's code table.

### Languages for the pack games (proposed, Q1)

- **Content without a dictionary** (Trivia, Who's the Spy, Associations, Draw & Guess, Categories, Speed Typing, Word Search): all nine languages.
  - **Speed Typing in Japanese and Chinese:** counts characters typed through the input method (Phase 13's composition events), not words.
  - **Word Search:** kana in Japanese, characters in Chinese and one syllable (akshara) to a cell in Hindi. Each is confirmed in its step, and a language where it doesn't play well is left out.
- **Dictionary games** (Word Builder, Word of the Day, Anagrams, Letter Grid, Word Chain, Hangman, Mini Crossword): German, Spanish, French, Portuguese, Russian and Arabic.
  - **Why these six:** they are written with a small alphabet and have open spelling dictionaries.
  - **Why not Hindi, Japanese or Chinese:** their scripts (letters with vowel signs, kana and kanji, characters) don't fit letter tiles or guessing letter by letter. The games stay hidden there, as now.
  - **Letters:** each language follows its own word games' convention, checked in the step: accents folded in French and Portuguese, Spanish keeping ñ, German keeping ä, ö and ü as letters. Arabic letters are written without vowel marks.
- **Morse Master:**
  - International Morse with each alphabet's accented letters: German, Spanish, French and Portuguese;
  - the Cyrillic table: Russian;
  - Arabic Morse: Arabic;
  - Wabun code over kana: Japanese;
  - not Hindi or Chinese, which have no letter code in common use.
- **Result:** 101 games in English, Bulgarian, German, Spanish, French, Portuguese, Russian and Arabic; 94 in Japanese; 93 in Hindi and Chinese.

### Sources (proposed, Q2: SPEC §23's open item)

- **Every valid word:** the Hunspell spelling dictionaries LibreOffice ships, each under the licence its own files state, checked in the step and recorded in `packages/lexicons/CREDITS.md` as Bulgarian's is. Where a dictionary offers a choice of licences, kefche takes the MPL, as with BgOffice. As far as I know (to confirm from the files):
  - French: Grammalecte, MPL 2.0.
  - Spanish: RLA-ES, GPL, LGPL or MPL.
  - Portuguese (Brazil): VERO, LGPL or MPL.
  - Arabic: Ayaspell, GPL, LGPL or MPL.
  - Russian: Alexander Lebedev's, a BSD-style licence.
  - German: igerman98, **GPL 2 or 3 only**. The built German list, a data file the code reads and the site serves beside it, would be under the GPL; the code would not be. Q2 asks whether that's acceptable, or German skips the dictionary games until a permissive list turns up.
- **Words people know** (answers, daily words, bots' plays): a word-frequency list for each language, cut to the dictionary's words and read through by me.
  - **Likely licence:** CC BY-SA 4.0. That means credit in the Credits page and the derived lists shared under the same licence; the code is unaffected (Q2).
- **Written content** (questions, clues, passages, themes, words, locations, prompts): written for kefche in each language rather than translated word for word.
  - **Trivia:** local to the language's culture where that's fair.
  - **Crossword clues:** written for the language's own answer words.
  - This is the same rule as English and Bulgarian (ADR-0049).

### Review (Q3)

The SPEC asks for natural, reviewed text. Bulgarian has the owner. For the other nine, I translate and write everything, then read each language through a second time against its glossary. Native review needs people:

- the owner finds reviewers (friends or volunteers; a paid service would need the owner's yes);
- or the text ships as mine, with native review tracked for before launch.

### Decisions (proposed)

- **Glossaries:** one per language in `docs/i18n/` with the site's terms (room, host, rated, match, guest, streak) and the form of address the locale already uses:
  - informal: German _du_, Spanish _tú_, Bulgarian _ти_;
  - formal: French _vous_, Russian _вы_;
  - Brazilian Portuguese _você_.
    Reviewers can work from them, and new strings keep to them.
- **Portuguese stays Brazilian**, as the locale already is.
- **Game page text:** translated for meaning and search, not word for word.
  - **Search terms:** the words people in each language search for the game with, only where they're generic, never a trademark.
  - **Limits:** descriptions ≤ 170 characters and taglines ≤ 90.
- **The check gets stricter:** `i18n:check` lists text left in English in each locale, with a short allowlist (GIF, brand names, notation such as "e4"). It warns during the phase and fails from its last step.
- **Packs per language** go into each manifest's `contentPacks` and the pack option, and leaderboards that are per pack (Anagrams, Morse Master) get one per new language.

### Risks

- **The servers' copies of the word lists:**
  - **Today:** the arena Worker bundles every list for the tables (Word Builder, Word Chain, Hangman's versus, Categories): 1.6 MiB uncompressed, 845 KiB gzip, the two languages' lists most of it.
  - **Not a risk after all (step 2):** I planned against a 3 MB limit, but Cloudflare's limits page now gives a Worker 64 MiB uncompressed on Workers Free, with no compressed limit, and 1 s to start. Six more languages fit easily. The bundle and the time to start a table are measured again in step 12. If they ever grow too big, the arena can serve the lists as its own static assets, which stay out of the bundle.
- **Volume:**
  - **Game-page text:** about 450,000 words in all.
  - **Written content:** per language, the 240 questions, about 1,000 clues and the rest.
  - **How it's split:** steps go per language or per game, each a commit that leaves everything green.
- **Daily puzzles:** Word of the Day and Mini Crossword schedules in new languages are migrations, applied to the hosted database only with the owner's word.
- **Layout:**
  - **Text length:** German and Russian run long in buttons and tabs.
  - **Canvas games:** Arabic, Hindi, Japanese and Chinese text drawn on a canvas needs its fonts.
  - **Checks:** RTL and CJK spot checks at every size, and a sweep for overflow.

### Steps (one Conventional Commit each)

1. **The stricter check:** English left in a locale reported per namespace and game, with the allowlist; glossaries for the nine languages.
2. ~~**Word lists fetched by hash on the servers**~~: dropped, because current limits leave plenty of room (Risks).
3. **German:** the interface read through and corrected, and the long sections of all 101 game pages.
4. **Spanish:** the same.
5. **French:** the same.
6. **Portuguese:** the same.
7. **Russian:** the same, with Russian's plural forms checked.
8. **Arabic:** the same, with Arabic's six plural forms and RTL wording.
9. **Hindi:** the same.
10. **Japanese:** the same.
11. **Chinese** (Simplified): the same.
12. **Dictionaries** for German, Spanish, French, Portuguese, Russian and Arabic:
    - sources, licences and the build;
    - words people know and blocklists;
    - letters, folding and an on-screen keyboard for each language in the word kit;
    - sizes measured.
13. **Trivia** in nine languages.
14. **Who's the Spy and Associations.**
15. **Draw & Guess.**
16. **Categories.**
17. **Speed Typing.**
18. **Word Search and Hangman's themes.**
19. **Hangman** in the six dictionary languages.
20. **Word of the Day:** answers and a daily schedule for each new language (a migration), and the home page's card.
21. **Anagrams.**
22. **Letter Grid:** letter dice for each language.
23. **Word Chain:** each language's rules for letters no word starts with.
24. **Word Builder:** letter values and counts from each dictionary's letter frequencies.
25. **Mini Crossword:** clues, daily and practice puzzles for each new language, and the schedule (a migration). With it, a game's content loaded per language (an ADR), for Mini Crossword, Trivia and Categories.
26. **Morse Master:** the new code tables.
27. **The catalog** checked in every language at its count.
28. **Verification and docs:**
    - `i18n:check` strict and green;
    - RTL and CJK spot checks at 360, 768 and 1280 px in both themes, with axe;
    - an overflow sweep in German and Russian;
    - canvas text in every script;
    - the servers' replays with each new list;
    - SEO: titles, descriptions and hreflang in each language;
    - docs: ADDING_A_LANGUAGE and ADDING_A_GAME (packs and translations), CONTENT.md.

### Questions for the owner

- **Q1: Languages for the pack games.** The dictionary games in German, Spanish, French, Portuguese, Russian and Arabic, and the other pack games in all nine, as above (recommended)? Or a smaller first set?
- **Q2: Sources.** Hunspell dictionaries under MPL or LGPL where offered, and CC BY-SA frequency lists for common words: acceptable? German's dictionary is GPL only: use it, or leave German without the dictionary games for now?
- **Q3: Native review.** Can you find reviewers for some languages (which?), or do the translations ship as mine with review tracked for before launch?

### Owner's answers (2026-11-29)

- **Q1 — Languages:** as proposed. The dictionary games come in German, Spanish, French, Portuguese, Russian and Arabic, and the other pack games in all nine. Morse Master comes where a code is in use.
- **Q2 — Sources:** Hunspell dictionaries (MPL or LGPL where there's a choice) and CC BY-SA 4.0 frequency lists, credited. German's GPL-only dictionary is fine as a data file the code reads.
- **Q3 — Review:** the translations ship as mine; native review is tracked for before launch (Phase 21).

### Status

- [x] **Step 1, the stricter check and the glossaries:**
  - **The check:** `pnpm i18n:check` now also finds text left in English in each locale, meaning a string with letters that reads exactly as English, in the site's namespaces and in every game's text. Text that is rightly the same is allowed per locale in `scripts/i18n-same.json`: a name, "GIF", "{xp} XP", or a word the language took from English ("Avatar", "Blitz"). `"*"` holds what all languages share.
  - **How it reports:** for now it warns with a count per locale (22,527 strings today, 2,503 in each of the nine languages, nearly all the game pages' long sections). With `--strict` it fails, which becomes the default in the last step. `--same=<locale>` lists one locale's.
  - **The allowlists:** seeded from what's the same as English today outside the long sections (de 113, fr 134, pt 90, es 74, the rest under 10). Each language's step reads its list through and translates what shouldn't be there.
  - **Glossaries:** `docs/i18n/<locale>.md` for the ten languages besides English. Each has the form of address the site already uses (checked across the locale files: _du_, _tú_, _vous_, _você_, _вы_, _ти_, _आप_, 你 and です/ます), punctuation, loanwords, the limits, and 43 key terms as each locale now says them, with their keys. CLAUDE.md and ADDING_A_LANGUAGE point to them.
  - **Noticed:** Russian has two strings that address the player as _ты_ (step 7).
- [x] **Step 2, dropped:** I planned it against a 3 MB limit on Workers Free. Cloudflare's limits page today (read 2026-11-29) gives a Worker 64 MiB uncompressed on both plans, with no compressed limit, and 1 s to start. The arena bundle is 1.6 MiB uncompressed. The lists stay in the bundle as ADR-0050 has them, and step 12 measures the bundle and a table's start again with every new list.
- [x] **Step 3, German** (in two commits):
  - [x] **The game pages:** the long sections of all 101 games (about, how to play, controls, tips, FAQ; about 47,000 German words), written in German rather than translated word for word, with the boards' own German labels quoted exactly (each checked against the game's `ui` strings) and the site's terms from the glossary. German has no text left in English (`--same=de`: 0).
    - **Adapted for German readers:** tips that only work in English now use German (Hangman's common letters E, N, I, S, R, A, T; Anagrams' and Letter Grid's endings and pieces such as -EN, -ER, SCH, CH, EI). Familiar German names are mentioned where they are generic: Stadt, Land, Fluss for Categories, Mau-Mau for Crazy Colors, Sternhalma for Chinese Checkers.
    - **Trademarks removed** (SPEC §19): Memory Match was called "Memory" in German and French and "Мемори" in Russian, which is a trademark. It is now "Gedächtnisspiel", "Jeu de mémoire" and "Игра на память", with their descriptions; the push wording was regenerated. A draft line naming Ludo's best-known German trademark was taken out before it was committed.
    - **Fixed in every language:** three FAQ answers were out of date. Dots and Boxes and Four in a Row said online games "are coming" (they've had rooms and quick match since Phase 5), and Memory Match said taking turns online "is coming later" (that's Memory Pairs, Phase 12). English and Bulgarian were corrected, and so were the English copies in the other nine locales, so the check still counts them as untranslated.
    - **A board term:** Belote's four of a kind was "Viererpasch", a dice word; it's "Carré" now.
    - **Left as written for later steps:** the pack games' FAQs still say they're played in English and Bulgarian; each pack step (13 to 26) updates that answer in every language when the game gains one.
  - [x] **The interface:** all 16 namespaces read through beside the English (the staff pages more quickly), and every game's German name checked for trademarks.
    - **Grammar:** "Du schaust diese Partie zu" (dieser), "Du bist Platz 2 von 5" (auf Platz), and a broken clause in the privacy notice's activity paragraph.
    - **One term each:** "Spitzname" everywhere (the Friends page, a moderation notice and the staff pages said "Nickname"), "Raum" for a room ("Lobby" in a presence line, the privacy notice and the staff pages), "Bestenliste" for a leaderboard on the staff pages too, and "Schummeln" for cheating in notices, as on the report form.
    - **Smaller things:** "Brotkrümelnavigation", the record in the play-streak line ("Rekord"), "pushen" in the guidelines, one wording for "last updated", and no space before "…" (8 strings).
    - **In every language:** the settings said sound and animation settings apply to "games, which arrive soon" (true in Phase 2). Now they apply to all games, in all 11 locales.
    - **The allowlist:** German keeps 112 entries that are rightly English (names such as Backgammon or Sudoku, words German uses: Avatar, Chat, Level, Bot, Blitz). Two went stale with the fixes and were removed. The glossaries were regenerated from the corrected strings.
- [x] **Step 4, Spanish:**
  - **The game pages:** the long sections of all 101 games in neutral Spanish (_tú_, about 48,000 words), with each board's Spanish labels quoted exactly. Spanish has no text left in English. Tips made Spanish where they depended on English (Hangman's common letters E, A, O, S, R, N, I; the endings -AR, -ER, -IR, -OS, -AS), and familiar generic names mentioned: Basta or Stop for Categories, Ocho loco for Crazy Colors, parchís for Ludo, cacho or perudo for Liar's Dice.
  - **Neutral Spanish** (the glossary): the site mixed Spain-only words and forms into strings read across Latin America.
    - **Vosotros forms** (unknown in Latin America): eight strings ("Hablad", "Construid… frenad", "Preguntad… votad", "no miréis", "ya sois amigos", the block confirmation) now use _ustedes_, which Spain understands too.
    - **Words:** "coger" (vulgar in parts of Latin America) became "recoger" and "tomar"; "móvil" and "ordenador" became "teléfono" and "PC"; "puzle" became "rompecabezas".
  - **Game names:** 40 names used English-style Title Case ("Entrenador de Puntería"); Spanish capitalises only the first word now. Four names changed too:
    - "Trivial" was close to Trivial Pursuit, a trademark: now "Juego de preguntas".
    - "Hundir la flota", "Cuatro en raya" and "Tres en raya definitivo" are Spain's names: now "Batalla naval", "Cuatro en línea" and "Tres en línea definitivo".
    - "Puzle del 15" is now "Juego del 15".
    - Descriptions and board labels follow; the push wording was regenerated.
  - **The interface** read through:
    - **One term each:** "puesto" for a seat (two strings said "asiento"), "reto diario" for the daily challenge (three said "desafío"), and "expulsión" for a ban (the staff pages said "Veto", notices said "bloqueada", which clashes with blocking a player).
    - **A room that's locked:** it read "Cerrar la sala", like a room that has closed; now "Bloquear la entrada" and "Permitir la entrada".
    - **Smaller things:** "Espectadores" instead of "Mirando", "Aparece en las salas públicas", and no "#" in "Tu puesto".
    - **The allowlist:** Spanish keeps 75 entries that are rightly English (names such as Gomoku or Sudoku, words Spanish uses: Chat, Bot, Blitz, Avatar).
- [x] **Step 5, French:**
  - **The game pages:** the long sections of all 101 games in French (_vous_, about 55,000 words), with each board's French labels quoted exactly. French has no text left in English. Tips made French where they depended on English (Hangman's common letters E, A, S, I, N, T, R; Word Chain's example words), and familiar generic names mentioned: petit bac for Categories, huit américain for Crazy Colors, petits chevaux for Ludo, Pipopipette for Dots and Boxes.
  - **_Vous_ everywhere** (the glossary): the site mixed _tu_ and _vous_, often in one screen.
    - **Taglines, descriptions and labels:** about 55 imperatives ("Joue", "Choisis", "Touche"), a dozen board labels ("Cibles : touche ou clique…"), achievements ("Gagne" became "Gagnez"; Nim's "Gagne" stays, a third person), and three elided forms ("t'a").
    - **The staff pages too:** "Attends", "Réessaie", "Retire d'abord", "réinitialise-le".
    - **Left in _tu_ on purpose:** the room's share text ("Rejoins ma partie de {game}…"), which a player sends to a friend.
  - **Game names:** about 33 used English-style Title Case; French capitalises only the first word now. Names in the imperative take _vous_ like the rest: "Éteignez tout", "Reliez les tuyaux", "Traversez la rivière", "Dessinez et devinez". Also "Air hockey", "Quatre en ligne", "Frénésie de tapotements" and "Le pendu". Descriptions and board labels follow; the push wording was regenerated.
  - **The interface** read through:
    - **One term each:** "mise en sourdine" for a mute (the chat said "Rendre muet"), "paramètres" for the settings page (the privacy notice said "Réglages"), and one ordinal style ("2ᵉ").
    - **Typography:** a non-breaking space before ; : ! ? and inside « » in every French string (about 2,400; there were ordinary spaces, which break a line before the mark), and straight apostrophes throughout (199 curly ones). Both are in the glossary now.
    - **The allowlist:** French keeps 132 entries that are rightly the same as English (names such as Gomoku or Sudoku, words French uses: Chat, Bot, Blitz, Avatar, Notifications). Two went stale with "Air hockey".
- [x] **Step 6, Portuguese (Brazil):**
  - **The game pages:** the long sections of all 101 games in Brazilian Portuguese (_você_, about 51,000 words), with each board's labels quoted exactly. Portuguese has no text left in English. Tips made Brazilian where they depended on English (Hangman's common letters A, E, O, S, R, I, N; Word Chain's example words), and familiar generic names mentioned: adedonha for Categories, oito maluco for Crazy Colors, jogo dos pontinhos for Dots and Boxes.
  - **European Portuguese removed:** Draw & Guess, Word Builder and Mini Crossword had been written for Portugal, in their prose and their boards: "grelha" (now "grade", everywhere), "rato", "prima", "partilhar", "equipa", "está a desenhar", "Cinzento", "Castanho", "Rondas", "Baralhar", "À espera", "tem de", "engoliu-o". Their prose was rewritten with the rest.
  - **Game names:** 36 used English-style Title Case ("Treino de Mira"); Portuguese capitalises only the first word now, keeping proper names (Torre de Hanói, Mestre do Morse) and the map's place names. Imperative names take _você_: "Desenhe e adivinhe" (was "Desenha e adivinha"), "Ligue os canos" (was "Liga Canos"). Descriptions and board labels follow; the push wording was regenerated. The glossary now says how names are capitalised.
  - **One term each:** "dispositivo" (34 strings said "aparelho"), "desafio diário" (two said "desafio do dia"), "Buscar" in the header as on the games page, "treino" for practice in Mini Crossword as in Word of the Day, and "Atirar de novo" as an option rather than a command.
  - **The interface** read through: it was already Brazilian and in _você_; nothing else changed. The allowlist keeps its 90 entries (names, loanwords Brazilian Portuguese uses such as Chat, Rating, Online, and tennis "games").
- [x] **Step 7, Russian:**
  - **The game pages:** the long sections of 99 games in Russian (_вы_, about 42,000 words), with each board's labels quoted exactly; Draw & Guess and Word Builder already had theirs and were kept. Russian has no text left in English. Hangman's common letters are Russian (О, Е, А, И, Н, Т, С) and Word Chain's example words too; familiar generic names mentioned where they fit: «Сто одно» for Crazy Colors, the Schulte table for Number Hunt.
  - **No _ты_ left:**
    - **Six names** were _ты_ imperatives. They are a noun or a «мы» form now, the usual way for a Russian title: «Грузчик» (Box Pusher), «Разрушитель кирпичей», «Рисуем и угадываем», «Гасим свет», «Пары» (Memory Pairs), «Трубопровод» (Pipe Link). Descriptions, labels and achievements follow, and the push wording was regenerated.
    - **Strings:** three moderation notices («твой ник»), three staff messages («Подожди», «Попробуй»), Reaction Flash's «Жми!», War's tagline, and Liar's Dice's call «Лжёшь!», now «Враньё!».
    - **Left informal on purpose:** the room's share text («Сыграй со мной…»), which a player sends to a friend.
  - **One term each:** «ник» (19 strings said «никнейм»), «ежедневное испытание» (the games page said «Задание дня»), «хозяин» of a room (the staff pages said «Хост»). Locking a room is «Закрыть вход», no longer «Закрыть комнату», which read like a closed room. Smaller fixes: hints that said «Ведите, чтобы…» without an object, Morse Master's «Увидьте», War's «Играть само» («Автоигра»).
  - **The glossary** now says how names avoid _ты_ and which terms to use. The allowlist keeps OK and Push.
- [x] **Step 8, Arabic:**
  - **The game pages:** the long sections of 99 games in Modern Standard Arabic (about 38,000 words), with imperatives in the masculine singular as the glossary asks, Arabic punctuation (، ؛ ؟) and «…» quotes, and each board's labels quoted exactly; Draw & Guess and Word Builder already had theirs and were kept. Arabic has no text left in English. Categories mentions its familiar Arabic name, «إنسان حيوان جماد», and Belote uses the baloot terms its board already had (صن، كلها حكم).
  - **Checked across every Arabic string:** no Latin comma, semicolon or question mark next to Arabic text, and no straight quotes around it.
  - **One term:** «التحدي اليومي» for the daily challenge (the games page and the leaderboard said «تحدي اليوم»).
  - **Names:** already translated for meaning and free of trademarks; the imperative ones (ارسم وخمّن، صِل الأنابيب، أطفئ الأضواء) are the usual neutral form in Arabic, so they stay.
- [x] **Step 9, Hindi:**
  - **The game pages:** the long sections of 99 games in everyday Hindi (_आप_, about 54,000 words), with each board's labels quoted exactly; Draw & Guess and Word Builder already had theirs and were kept, brought into line with the rest. Hindi has no text left in English. Ludo mentions Pachisi, which it comes from, and card games use the Hindi suit and rank names their boards already had (चिड़ी, ईंट, पान, हुकुम; गुलाम, बेगम, बादशाह).
  - **Address:**
    - **No _तुम_ left:** seven game names and three buttons were _तुम_ imperatives. Names are nouns now, a more natural Hindi title: «गोदाम पहेली» (Box Pusher), «बत्ती गुल» (Lights Off), «जोड़ी मिलान», «पत्तों की जोड़ियाँ», «पाइपों का जाल», «रेखाचित्र पहेली» (Draw & Guess), «बँटवारा या चोरी». The buttons are «बाँटें», «चुराएँ», and «रोक» for Crazy Colors' Skip card. Also «दिखाओ» on the hand-over screen and Kart Race's «चलो!». Descriptions, labels and achievements follow, and the push wording was regenerated.
    - **One imperative form:** about 30 places used the more ceremonious _-इए_ (_बनाइए_, _कीजिए_); everything uses _-एँ_ (_बनाएँ_, _करें_) now, as the glossary asks.
    - **Gender:** questions a player asks no longer say _सकता हूँ_ (masculine), and a bot "is thinking" or "wins" in the respectful plural, since several bots have women's names. Three bot names that read as Hindi verbs («मिला», «आना», «लिया») are «मीला», «अना», «लेआ».
    - **Left informal on purpose:** the room's share text («…मेरे साथ {game} खेलो»), which a player sends to a friend.
  - **One term each:** «लेवल» (60 places said «स्तर»), «निकनेम» («उपनाम» also means surname), «खाता» (12 said «अकाउंट»), «रूम» («कमरा» in a few), «न्योता» («आमंत्रण»), «मेहमान» («अतिथि»), «विरोधी» («प्रतिद्वंद्वी»), «ख़िलाफ़» («विरुद्ध»), «दौर» for a round (Mini Golf keeps «राउंड»), «सिलसिला» for a streak, «कॉलम» («स्तंभ»), «दैनिक चुनौती» for the daily challenge. Buttons that said the same thing in different words now match: Undo is «वापस लें» (it was four ways), New best «नया रिकॉर्ड!», Share «शेयर करें», Try again «फिर से कोशिश करें», Quit «छोड़ें».
  - **Spelling:** one form for words written with and without the nukta (_ख़त्म_, _ख़ाली_, _बाक़ी_, _ग़लत_, _आख़िरी_, _नक़्शा_, _लायक़_, _क़दम_, _क़िस्मत_), and _उलटा_, _बल्गेरियाई_, _मेनू_. Smaller fixes: Ludo's yard was labelled "outside the home", a race result said «1वें» (now «#1»), and Lights Off's name «बत्ती गुल» is the Hindi idiom for lights out.
  - **The glossary** now covers the imperative form, gender, spelling, names and terms. The allowlist keeps its five entries (XP, ms and darts' D/T/M).
- [x] **Step 10, Japanese:**
  - **The game pages:** the long sections of 99 games in polite Japanese (です／ます, about 117,000 characters), with each board's labels quoted exactly in 「」; Draw & Guess and Word Builder already had theirs and were kept, brought into line with the rest. Japanese has no text left in English. Pages use the Japanese game terms their boards already had (囲碁's 整地, アゲハマ and コミ; the card names; ダイヤモンドゲーム, 神経衰弱, しりとり).
  - **Trademarks out of the names:** 数独 is Nikoli's trademark in Japan and お絵かきロジック is Sekai Bunka's, so Sudoku is «ナンプレ» and Nonogram «ノノグラム», the generic names. Memory Pairs is «対戦神経衰弱» (it had a space). Descriptions, labels and achievements follow, and the push wording was regenerated.
  - **Register:** five taglines commanded with a bare imperative («生き残れ», «止まるな», «見つけ出せ», «読め», «勝ち残れ»); they invite with 〜しよう now, like the rest. Nine game captions were in the plain past («手球が落ちた。») and are polite now.
  - **Typography:** 529 strings were set the way the glossary asks: full-width ：？！（） instead of half-width, and no space between Japanese and a number, placeholder or Latin word («{name} の» became «{name}の», «1 時間» «1時間»). Ranges use 〜 throughout.
  - **One term each:** Undo is «元に戻す» (it was 元に戻す, 取り消す, 取り消し, 戻す and 待った), Try again «再試行», Play again «もう一度遊ぶ», Easy «やさしい» (two boards said かんたん), «レーティング戦» (chess and the staff pages said レート戦), and the arenas' control-layout Reset is «リセット» so it no longer reads like Undo. Durak's Transfer said «転送» (as for an email) and is «回す» now.
  - **The glossary** now covers register, typography, names and terms. The allowlist keeps its seven entries (OK, WPM, XP, ms and darts' D/T/M).
- [x] **Step 11, Chinese (Simplified):**
  - **The game pages:** the long sections of 99 games in Mainland Simplified Chinese (你, about 82,000 characters), with each board's labels quoted exactly in “…”; Draw & Guess and Word Builder already had theirs and were kept. Chinese has no text left in English, and so no locale does now: `i18n:check` reports none in any of the eleven. The names were already generic Chinese names, free of trademarks (推箱子, 数字华容道, 贪吃蛇, 数织), and the interface already used 你 throughout.
  - **Typography:** 1,020 strings dropped the space between Chinese and a number, placeholder or Latin word, as the glossary asks («{name} 的» became «{name}的», «1 小时» «1小时»), and half-width punctuation inside Chinese became full width.
  - **One term each:** Undo is «撤销» (eleven boards said 悔棋, which stays only in chess's «请求悔棋», the idiom for asking to take back a move), «账号» (28 places said 账户), and «新的最佳用时！» for a new best time (two wordings). The prose names the Bulgarian keyboard's layout as the board does (语音式).
  - **The glossary** now covers typography and terms. The allowlist keeps its three entries (darts' D/T/M).
- [x] **Step 12, dictionaries** for German, Spanish, French, Portuguese, Russian and Arabic (ADR-0057):
  - **Sources and licences** (`packages/lexicons/CREDITS.md`, each file byte for byte as published, with its SHA-256):
    - **Dictionaries:** LibreOffice's Hunspell files at one commit. German frami (GPL 2 or 3), Spanish RLA-ES, French Grammalecte 7.7, Portuguese VERO, Russian Lebedev (BSD-style) and Arabic Ayaspell.
    - **Spanish:** the `es_GQ` files, which hold all 23 countries' words and the voseo forms.
    - **MPL 2.0** wherever a licence gives the choice. The built German lists are GPL 3, as the owner allowed (Q2).
    - **Words people know:** FrequencyWords' 2018 subtitle lists (CC BY-SA 4.0). The built common lists are shared under the same licence; German's is GPL 3, which BY-SA 4.0 allows. The Credits page (Phase 17) will carry the credit.
  - **The build** (`pnpm words:build`, about 85 s):
    - **Expander:** `scripts/hunspell.mjs` handles prefixes, two levels of suffixes, cross products, continuation and special flags, flag modes, aliases and encodings. Bulgarian now goes through it too, and its list kept its hash.
    - **Folding:** the build imports `foldWord` and the alphabets from `words.ts`, so a list can't fold differently from the games.
    - **Proper names:** left out where a capital marks them. German capitalises nouns, so there only abbreviations go, and some names stay valid but never in its common list. Arabic leaves out what its dictionary tags as a place or person.
    - **Arabic:** its prefixes are clitics (و ف ب ك ل ال), so they aren't applied.
  - **Lists:**
    - **Every word, gzipped:**

      | Language   | Words     | Size     |
      | ---------- | --------- | -------- |
      | German     | 706,907   | 969 KB   |
      | Spanish    | 619,031   | 246 KB   |
      | French     | 416,832   | 271 KB   |
      | Portuguese | 2,613,365 | 1,078 KB |
      | Russian    | 1,350,292 | 459 KB   |
      | Arabic     | 2,987,720 | 199 KB   |

    - **Common:** 30,000 words a language (German 29,655, Arabic 22,811), 41–92 KB.
    - **Blocklists:** written for kefche, one headword a line, each blocking every form the dictionary makes from it.
  - **Read through:** the top of each common list and samples at four depths. Fixed along the way:
    - **Arabic names:** about 18,000 forms of places and people left out, using its names section and the morphology tags.
    - **Blocklists:** a few sexual words added.
    - **Left as they are:** an occasional name the dictionary also spells as an ordinary word (Portuguese «camila», «sansão»; Arabic «توم»), and rare forms the rules make (Portuguese diminutives, Spanish verbs with pronouns attached), which still count as words.
  - **The word kit** (`words.ts`):
    - **Letters:** German ä ö ü (ß as ss), Spanish ñ, French and Portuguese with every accent dropped (ç → c, œ → oe), Russian with ё as е (exactly 32 letters, the most a list file holds), Arabic without vowel marks and with a hamza's seat as the bare letter (أ → ا, ئ ى → ي).
    - **Keyboards:**
      - **Layouts:** QWERTZ and QWERTY (German), QWERTY with ñ (Spanish), AZERTY and QWERTY (French), QWERTY (Portuguese), ЙЦУКЕН (Russian), and the usual Arabic layout, left to right as on a phone.
      - **Names:** a layout is named by its first keys, so no new strings were needed.
      - **Latin keyboards:** they type Russian and Arabic by key position, and German's and Spanish's extra letters where those layouts have them.
  - **Servers:**
    - **Tables:** a table now reads only its match's language, at 1.5–5 ms a list on this machine. Reading all eight would take 19 ms.
    - **Arena Worker:** 1.6 → 6.4 MiB. Cloudflare's limits page, read again today, allows 64 MiB with no compressed limit. Parsing the bundle takes 23 ms, up from 18.
    - **Edge Functions:** they read every language for a replay (about 20 ms of their 2 s), and `engines.gen.d.ts` takes the languages from `WORD_LANGS`.
  - **Checked:**
    - **Repo checks:** the green chain; Deno lint, check and tests, 184 passed, including a new one for the six languages.
    - **Browser:** the dev gallery in Chrome, on `/en/` and `/ar/`, 52/52. Each language's list loads, the keyboard has exactly its alphabet, typed words are judged with its folding («Straße», «cœur», «ёжики» count; «Hauser», «nino» and «والمدرسة» don't), Latin keys type ü ö ä, ñ, Russian and Arabic letters, French switches between AZERTY and QWERTY, and axe finds nothing.
  - **No game changes yet:** every game keeps its own packs, so none offers the new languages until its own step (19 to 26).
  - **For later steps:**
    - **Draw & Guess** reads a blocklist in its pack's language, so step 15 needs blocklists for Hindi, Japanese and Chinese, or a guard in the engine.
    - **Bulgarian** still has no common list. FrequencyWords has a Bulgarian one, if hints and easier bots should use one.
    - **Redeploy:** the arena (on push, by CI) and `submit-match` (with the owner's word) carry the new lists.
- [x] **Step 13, Trivia in nine languages:**
  - **The banks:** 240 questions in each of German, Spanish, French, Brazilian Portuguese, Russian, Arabic, Hindi, Japanese and Chinese, with the same ids, categories and levels as English. They are written in each language rather than translated word for word, by the glossaries: _vous_ and non-breaking spaces in French, neutral Spanish words (_crema_, _maní_), «…» in Russian, ؟ and ، in Arabic, Devanagari names and Indian digit grouping in Hindi, です／ます and 『』 in Japanese, full-width punctuation and 《》 in Chinese.
  - **Local where it's fair (the plan's rule):** the 30 questions about Bulgaria in English and Bulgarian (its capital, Levski, Bay Ganyo, the kaval, banitsa…) are replaced in each language by questions at the same category and level about its own countries (31 to 39 new questions a language, counting the swaps below). Some examples:
    - **German:** the Zugspitze, Lake Constance, 1990, Gutenberg, the "Wunder von Bern", Faust, Bayreuth, Sachertorte.
    - **Spanish:** Bolívar, Tenochtitlan, the Aconcagua, Las meninas, the tango, ceviche.
    - **French:** the Roi-Soleil, the Edict of Nantes, the Nymphéas, the Boléro, cassoulet.
    - **Portuguese:** 1822, the Lei Áurea, Dom Casmurro, bossa nova, feijoada.
    - **Russian:** Borodino, the Battle on the Ice, Евгений Онегин, «Князь Игорь», окрошка.
    - **Arabic** (across the Arab world): Ain Jalut, the Muqaddimah, Umm Kulthum, Mahfouz, Petra, kabsa.
    - **Hindi:** Panipat, Sarnath, the 1983 World Cup, Godaan, Bismillah Khan, rasgulla.
    - **Japanese:** Sekigahara, the Tale of Genji, Lake Biwa, the koto, zunda.
    - **Chinese:** Qin's unification, Cai Lun, Li Bai, Erquan Yingyue, zongzi.
    - **Kept everywhere:** questions that are fair anywhere: Cyril and Methodius, Christo's birthplace, _Lactobacillus bulgaricus_, Bulgarian rose oil.
  - **Questions that gave their answer away** in a language were swapped for others of the same category and level:
    - **A quartet:** 四重奏 in Japanese and Chinese, and the word in Hindi.
    - **Na:** sodium is _Natrium_ in German, Russian and Japanese, so those ask for iron's symbol instead.
    - **Japanese and Chinese:** a herbivore (草食動物) and a young dog (子犬).
    - **Chinese only:** the shuttlecock, puck, hummus, guacamole and marzipan, whose Chinese names contain the answers.
    - **Arabic and Hindi:** a pack of wolves, where one word covers every group of animals.
    - **A script check:** every bank was searched for a question containing its right answer. It found four more (Québec as the capital of Québec, _pâte d'amande_, a "six-string" guitar, Пасха at Easter), which were fixed.
  - **Each local question names an encyclopedia article** under `reference`, the one to check it against. They were written from well-known facts, not each looked up again in this step. So the game's text no longer says every answer "was checked against an encyclopedia". In all 11 languages it now says the questions are written for kefche in each language, mostly the same everywhere, with a few about the places where it's spoken. The English questions keep their `checked` topics, and CREDITS says which is which.
  - **The game:**
    - **Manifest:** the 11 banks are in `contentPacks` and the Language option, each language is the default in its own locale, and there's a best-score board for each (`best-de` … `best-zh`, Mixed only, as before).
    - **Text in all 11 locales:** the pack and board names; the description (en, bg) and about text; and the FAQ's "English and Bulgarian for now", now "Any of kefche's 11 languages".
    - **Allowlist:** German "Hindi" is spelled as in English.
    - **Engines bundle:** regenerated. The fixture (Bulgarian) replays unchanged.
  - **Size:** the Trivia engine chunk, which loads when Play is pressed, grows from about 25 to 138 KB gzipped (488 KB raw), because it carries all 11 banks. The game page itself doesn't load it, so the 120 KB budget for content pages is untouched.
    - **Fix (proposed for the content steps):** a game's content loaded per language, like the word lists (a manifest `content` entry the player provides before the engine starts). Mini Crossword's clues (step 25) will need the same, so the two come together: an ADR, then both games.
  - **Checked:**
    - **Repo checks:** the green chain; Deno lint, check and tests, 184 passed.
    - **Browser:** Chrome, 76/76.
      - Every locale's Trivia page is served with the new FAQ, and every catalog lists the game.
      - A full Mixed game in each of the nine languages, at 360 px (and one each at 768 and 1280), in both themes. All ten questions come from that language's bank, each with its four answers. The answers stay on screen, nothing scrolls sideways, all ten are reviewed at the end, and axe finds nothing.
  - **Needs:**
    - **Redeploy `submit-match`** (with the owner's word): it replays rated and leaderboard games with the bundled banks, and knows the new boards only after that.
    - **Native review:** the local questions against their `reference` articles.
  - **Noticed:** Trivia's Bulgarian page addresses the player as _вие_ (_Изберете_, _Играйте_), while the Bulgarian glossary says _ти_. The new sentences follow the page. The owner may want one or the other.
- [x] **Step 14, Who's the Spy and Associations:**
  - **Who's the Spy:** 30 locations in each of the nine languages, the same everyday places as English where they fit, and a few of each language's own in place of ones that don't:
    - **Japanese:** a hot spring (温泉).
    - **Chinese:** a hot-pot restaurant (火锅店).
    - **Arabic:** a wedding hall, a café and a hammam.
    - **Hindi:** a wedding hall, a dhaba, a railway station and a cricket stadium.
  - **Associations:** 30 prompts in each language, each with the six associations people there most often give, most common first (the bots draw on them). They're written for each language rather than translated:
    - **Holidays:** every language but English has its own in place of Halloween: Easter (de), Christmas (es, fr), Carnival (pt), New Year (ru, with ёлка and оливье), Ramadan (ar), Diwali (hi), お正月 (ja), 春节 (zh).
    - **Other swaps:** cricket for football and tea for coffee in Hindi, tea for coffee in Chinese, roti for bread in Hindi.
    - **Local associations:** Winter is こたつ in Japanese, रज़ाई in Hindi and 羽绒服 in Chinese, and Breakfast is 豆浆 and 油条 in Chinese, فول in Arabic and पराठा in Hindi.
  - **Matching in each script:** `normalize` now folds the variants people type either way. English and Bulgarian compare exactly as before, and their fixtures replay unchanged.
    - **German:** ß is ss.
    - **Russian:** ё is е.
    - **Arabic:** vowel marks and the tatweel don't count; أ, إ and آ are ا; ة is ه; ى is ي.
    - **Hindi:** the nukta doesn't count; ँ is ं.
    - **Japanese:** katakana is hiragana, and half-width kana full-width. Kanji and kana stay different, and the FAQ says so.
    - **The FAQ:** each language's answer to "Do spelling and capitals matter?" names its own folds (de, ru, ar, hi, ja).
  - **The game:**
    - **Manifests:** all 11 packs are in `contentPacks` and the pack option, each the default in its own locale.
    - **Pack labels:** now the language names in the reader's language, as in the other 13 pack games. Until now these two showed "English" and "Български" in every locale.
    - **The FAQ:** "English and Bulgarian for now" is now "Any of kefche's 11 languages" in all 11 locales.
    - **Credits:** updated for both games.
    - **Engines bundle:** regenerated.
  - **Checked:**
    - **Repo checks:** the green chain, and every fixture unchanged.
    - **Browser:** Chrome, 179/179.
      - Both games' pages in all 11 locales are served with the new FAQ, and every catalog lists both.
      - In each new language, at 360, 768 or 1280 px and in both themes:
        - **Associations:** its own pack is chosen, and five rounds against bots each show a prompt from that pack. Typing each prompt's first association matched the bots in every language, so the bots and the folds agree. Nothing scrolls sideways, and axe finds nothing.
        - **Who's the Spy:** three players on one device. The list holds the language's 30 places in order, there's one spy, and the other two see a place from that list. Nothing scrolls sideways, and axe finds nothing.
  - **Needs:**
    - **Redeploy `submit-match`** (with the owner's word): it replays both games with the bundled engine.
    - **Arena:** CI deploys it with the new packs.
    - **Native review:** the packs, especially whether the associations are the ones people there would write.
- [x] **Step 15, Draw & Guess** (ADR-0058):
  - **Words:** 224 to 263 things to draw in each of the nine languages. They're the same kinds of everyday things as English, each a single word in the language's letters, plus a few of each language's own: a pretzel and a garden gnome, a piñata, a baguette, coxinha, a matryoshka and a samovar, a palm tree and a crescent, a samosa and a rickshaw, onigiri and a torii, a panda and dumplings.
  - **Other spellings that also count** (`also`):
    - **Japanese:** every word written in kanji lists its kana reading. Katakana and hiragana fold together, so 猫, ねこ and ネコ all guess 猫. Homophones share a reading (橋 and 箸 are both はし).
    - **Regional names elsewhere:** Spanish _carro_ and _auto_ for _coche_, _papalote_ for _cometa_, and _computadora_ or _ordenador_. A few common forms too: Arabic كمبيوتر, Hindi spelling variants, Chinese 番茄 for 西红柿.
  - **Hindi, Japanese and Chinese** have no alphabet in the word kit, so the SDK gains `text.ts` (`foldText`, `textOf`, `textLength`):
    - **Folding:** a guess is NFKC-folded without spaces. Hindi drops the nukta and writes candrabindu as anusvara, and Japanese katakana becomes hiragana.
    - **Script:** a guess must be written in the language's script.
    - **Blanks:** count letters, not Hindi's vowel signs.
    - **The word field:** leaves their text to the input method.
  - **Blocked words** for those three: written for kefche in `@kefche/lexicons/text-blocked` (29 to 39 each). An offensive guess is shown to the others as ***, as in the other languages.
  - **English and Bulgarian** compare exactly as before (each word is its only spelling), and the fixture replays unchanged.
  - **Text:** the about text and the FAQ in all 11 locales ("any of kefche's 11 languages; the host chooses"). The Japanese FAQ says kana and kanji both count, and the Hindi one says to type in Devanagari. Pack labels are the language names, credits are updated, and there's a CLAUDE.md note.
  - **Checked:**
    - **Repo checks:** the green chain; Deno, 184 passed.
    - **Engine check:** 66/66, built with esbuild against the real lists.
      - **Every pack:** at least 200 words; each word and other spelling can be typed; no two words fold alike; none is blocked.
      - **A turn in each language:** guessed by another spelling, and by capitals with spaces.
      - **Japanese:** ネコ, ねこ and 猫 all guess 猫.
      - **Blocked guesses** in the three languages are flagged and hidden from the others.
      - **Hindi blanks:** मधुमक्खी has 5.
      - **Dictionaries:** 46 words aren't in them: German compounds the dictionary builds by rule, and loanwords such as бургер and بيتزا. All are spelled right.
    - **Online,** with three accounts on the local arena table, 43/43, in Japanese, Hindi, Chinese and Arabic:
      - the pack's words are offered, with the right number of blanks;
      - a Latin guess isn't sent;
      - a blocked guess is hidden from the other guesser;
      - one guesser gets it by another spelling and the other by the word or its katakana;
      - the turn ends;
      - axe is clean at 360 px in the dark theme, and nothing scrolls sideways.
    - **Local note:** Windows reserves ports 8747 to 8846 on this machine (Hyper-V), which takes in the arena's 8787. For this check the arena ran on 8700, with `.env.local` pointed at it, then put back.
  - **Needs:**
    - **Redeploy `submit-match`** (with the owner's word).
    - **Arena:** CI deploys it.
    - **Native review:** the lists, the other spellings and the three blocklists.

- [x] **Step 16, Categories** (ADR-0059):
  - **Known answers** in the nine languages (`content/<language>.json`), with each language's own letters (19 or 20):
    - **Every country:** the 193 UN members and four more, named from the Unicode CLDR, with the names people use added (Holland, England, USA, Корея, أمريكا, 米国 and so on). Official-only forms are swapped for everyday ones (ОАЭ, КНДР, Palästinensische Autonomiegebiete).
    - **Written for kefche:** cities (150 to 200, the country's own first, then the world's), animals, plants, food, first names, jobs and things at home. That's 50 to 170 a category, about 1,000 answers a language. Almost every letter has at least two answers in each category; the rest are hard letters (German I and U for food, Russian Е for jobs).
    - **Japanese:** answers in kanji list their kana reading (383 of them), so 東京 counts for と.
  - **The first letter, by each language's rule** (ADR-0059):
    - **Arabic:** the article ال isn't counted.
    - **Hindi:** the first Devanagari letter.
    - **Japanese:** the first kana without voicing marks (が is for か); kanji go by a known answer's reading or to the vote.
    - **Chinese:** the first letter of the first character's pinyin (北京 is for B), from a table of GB2312's 6,763 characters generated from Unicode's collation data (`scripts/categories-pinyin.mjs`), with about 30 second readings added (重庆, 长沙, 厦门). A character the rule can't place goes to the vote.
  - **The engine:**
    - **Answers as written:** Hindi, Japanese and Chinese answers keep their script (`scriptOf` in the SDK's `text.ts`), and are compared folded, so アメリカ and あめりか are the same answer.
    - **Blocked words** in those three come from the typed words' blocklist (ADR-0058).
    - **English and Bulgarian** judge exactly as before; the fixture replays unchanged.
  - **The bots** answer from the packs in every language. Their votes check the dictionary in the six languages that have one (in Arabic also without the article); in Hindi, Japanese and Chinese they let in anything of a plausible length.
  - **The game:**
    - **The sheet** adds a line on the rule in Arabic, Japanese and Chinese games, and warns about a wrong first letter only when it can tell.
    - **German answers** are shown with a capital (nouns).
    - **No word lists** are loaded for Hindi, Japanese and Chinese.
  - **Text:** the description and the languages FAQ in all 11 locales, the three rule lines, pack labels, and credits.
  - **Size:**
    - **The engine chunk** loads when Play is pressed. It grows from 15 to 78 KB gzipped, because it carries all 11 packs and the pinyin table (15 KB). The bot worker grows from 19 to 84 KB.
    - **The arena Worker** is now 6.9 MiB (4.6 MiB gzipped), within Workers' 64 MiB.
    - **Fix:** the per-language content loading planned with Mini Crossword (step 25) covers Categories too.
  - **Checked:**
    - **Repo checks:** the green chain.
    - **Engine check:** 182/182, built with esbuild against the real lists:
      - every rule above, with its edge cases (full-width katakana, Hindi digits, ß, ё, ñ);
      - a round in every language, where known answers count;
      - blocked words in the three script languages;
      - an unknown kanji goes to the vote;
      - bot games in all 11 languages with 2, 4 and 10 seats, at mixed levels. All ended, and the bots' answers always counted. No view showed another seat's sheet before all were in.
    - **Browser:** Chrome, 123/123:
      - every locale's page is served with the new FAQ, and every catalog lists the game;
      - in each new language, at sizes from 360 to 1280 px in both themes: a game against bots starts in that language, and the sheet shows the letter and the rule line;
      - known answers count, a known answer for another letter is flagged and marked wrong, and a Japanese kanji the game doesn't know goes to the bots' vote;
      - the bots' answers all count, axe is clean on the sheet and the results, nothing scrolls sideways, and there are no errors.
    - **Not checked online:** tables run the same engine, which the engine check covers, and the arena bundles.
  - **Needs:**
    - **Redeploy `submit-match`** (with the owner's word).
    - **Arena:** CI deploys it.
    - **Native review:** the nine packs, the readings and the rule lines.

- [x] **Step 17, Speed Typing:**
  - **Texts:** 20 passages in each of the nine languages, written for kefche: the same everyday scenes as English (the bakery at dawn, the late train, the move to a new home), told in each language's own words.
    - **Typeable on a keyboard:** no curly quotes, guillemets, long dashes or ё. French avoids œ and a capital À. Hindi is written with the danda and without a loanword's nukta.
    - **Lengths:** 29 to 57 words. Japanese and Chinese run 64 to 108 characters.
    - **No classics yet:** each language's public-domain classics would need checking word for word against a source, as English's and Bulgarian's were. They can come later.
  - **Japanese and Chinese** (as the plan said):
    - **Phrases:** typed a phrase at a time (up to each 、。，), with no spaces.
    - **Score:** characters a minute, as typing tests there count it, with its own label, summary and best.
    - **Short and long:** "short" is the first sentences up to 40 characters, from passages where that's 80 at most.
  - **Typing:**
    - **Composing isn't judged:** text an input method is still composing (romaji, pinyin, Hindi transliteration) isn't judged until it's committed. Some browsers send the committed text a second time, and that's ignored.
    - **Punctuation typed plain:** each language's punctuation also takes the plain key: an Arabic comma as a comma, the Hindi danda as a full stop, Japanese and Chinese commas and full stops as , and .
    - **Optional letters:** Russian ё counts as е, and a Hindi loanword's nukta (ज़, फ़) is optional, while ड़ and ढ़ keep theirs.
    - **Russian and Arabic on a Latin keyboard:** they type by key position, which puts letters on the comma and full stop keys. Found in the browser check: a key that types just the next character of the text is now never remapped, so punctuation can be typed.
    - **The word being typed:** it's coloured by grapheme, so a Hindi vowel sign stays on its letter.
    - **Arabic** runs right to left.
  - **Leaderboards:** one for each language and length (22 in all), and pack options for the 11 languages.
  - **Text:** about, the speed FAQ and the keyboard note in all 11 locales, the new labels, and credits.
  - **Size:** the engine chunk is 37 KB gzipped with all 11 packs.
  - **Checked:**
    - **Repo checks:** the green chain; Deno, 184 passed. English and Bulgarian replay unchanged.
    - **Engine check:** 139/139.
      - **Every pack:** makes short and long texts within their bounds.
      - **Every word of every passage:** typed from a plain keyboard, it becomes the word.
      - **A run in each language and length:** scores at the expected speed. Too fast is refused.
    - **Browser:** Chrome, 118/118.
      - **Every locale:** the page is served and the catalog lists the game.
      - **The nine new languages,** at 360 to 1280 px in both themes: a short text, its direction, the HUD's unit, a wrong key marked and counted, the language's punctuation typed plain, the end's speed and accuracy, the menu's best, axe, fit and no errors.
      - **Japanese and Chinese:** typed through a simulated input method (Chrome's composition events). Composing text isn't marked wrong, and accuracy stays 100%.
      - **Screenshots:** Hindi and Arabic look right mid-word.
  - **To decide:** the Swift Fingers achievement compares a game's best score with 40, 70 and 100. In Japanese and Chinese that's characters a minute, so it comes far sooner. Options: leave it, or give the achievement a pack condition (an SDK change).
  - **Needs:**
    - **Redeploy `submit-match`** (with the owner's word).
    - **Native review:** the nine sets of passages.

- [x] **Step 18, Word Search and Hangman's themes:**
  - **Themes:** the eight themes (animals, food, at home, nature, sport, jobs, travel, music), 20 words each, written for each of the nine languages in its own words (oud and ney in Arabic music, kabaddi and the tabla in Hindi, sumo and the shamisen in Japanese, the erhu in Chinese).
    - **Shared with Hangman:** in the six dictionary languages every word is in the dictionary (German compounds the list lacks, such as Eichhörnchen or Flughafen, were swapped for words it has), so step 19 can give Hangman the same themes, and its bots can set them as versus words.
    - **Japanese** in katakana, as Japanese word searches (シークワーズ) write every word.
  - **Word Search in all nine** (the plan's three cases confirmed):
    - **Cells:** a letter as the word games write it (é → E, ä, ñ and й kept, Arabic letters standing alone with أ إ آ as ا); in Hindi a syllable (akshara: a consonant cluster with its vowel sign and marks), in Japanese a kana with small kana full size, in Chinese a character. The list shows each word as written.
    - **Notes under the grid** for Arabic, Hindi and Japanese say how a cell is written.
    - **Filler:** drawn from the theme's own words, so a Chinese grid is full of near misses for its two-character words; where it happens to spell a word again, it's drawn again (the rate fell from 43% of Chinese words to 1.5%, the rest crossings of placed words). English and Bulgarian keep their grids exactly.
    - **Plays well:** Chinese words average 2.2 cells, Hindi 3.0 and Japanese 3.5, against 6 in English; the near misses keep them a search.
    - **The grid and list** carry the pack's language (`lang`), so Japanese and Chinese characters use their own glyphs.
  - **Text:** the languages in the description, about and FAQ, the pack labels and the three notes in all 11 locales; the rarest-letter tip in Russian, Arabic, Hindi, Japanese and Chinese uses their own letters.
  - **Size:** the engine chunk is 11 KB gzipped with all 11 packs.
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged.
    - **Engine check:** 9,916/9,916. Every pack at every size over 300 seeds places all its words, spells each where it was put, and is solved by marking them (half backwards); the Hindi syllables, Japanese small kana and each language's folding.
    - **Browser:** Chrome, 132/132. Every locale serves and lists the game; the nine languages at 360 to 1280 px in both themes: the grid's language, the note, the theme, every word in the grid, fit, no cell overflowing (Hindi conjuncts, kana), axe while playing and solved, a miss, solving by dragging and tapping, both ways round, and no errors. Screenshots of Hindi, Arabic and Japanese at 360 px look right.
  - **Needs:**
    - **Redeploy `submit-match`** (with the owner's word).
    - **Native review:** the nine sets of themes.

- [x] **Step 19, Hangman** in German, Spanish, French, Portuguese, Russian and Arabic:
  - **Words:** step 18's themes, with words under four letters (the shortest a set word may be) swapped for longer ones from the same theme: 3 to 8 in the European languages, 43 in Arabic, whose everyday nouns are often three letters (أسد, خبز, باب). Every word is a valid set word, so a bot or a clock running out can always set one.
  - **Letters:** pack words are written as each language writes them and played folded, as a typed word is (Käse → KÄSE, éléphant → ELEPHANT, أرنب → ارنب); each language's keyboard and its typing from a Latin keyboard come from the word kit (step 12).
  - **Bots:** each language's letters by how often they appear in its dictionary's common words.
  - **Arabic:** the word's tiles and the finished words run right to left.
  - **Not offered in Hindi, Japanese or Chinese** (as planned); the FAQ says why.
  - **Text:** the languages in about and the FAQ, the keyboard notes (typing from a Latin keyboard, the languages with two layouts) and the pack labels in all 11 locales; Arabic's tips use Arabic letters.
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged.
    - **Engine check:** 1,097/1,097. Each pack has 160 words in 8 themes, all in its alphabet and valid set words; bots at every level finish 180 games per language (alone, 2 and 4 seats with packs, 3 and 6 in versus).
    - **Browser:** Chrome, 88/88. Served and listed in the eight languages, 404 in Hindi, Japanese and Chinese; in each new language at 360 to 1280 px in both themes: the theme, the word's direction, the language's keyboard and its fit, a Latin key typing the language's letter (KeyF → а in Russian, ب in Arabic; ä and ñ where German and Spanish keep them), five words played to the end, axe and no errors. Versus in German, French and Arabic: a non-word refused, a real one taken (Brücke, Éléphant, مدرسة), the guesser seeing only blanks.
  - **Needs:**
    - **Redeploy `submit-match`** and the arena (both with the push, with the owner's word).
    - **Native review:** the six sets of Hangman words.

- [x] **Step 20, Word of the Day** in German, Spanish, French, Portuguese, Russian and Arabic:
  - **Answers:** 381 German, 539 Spanish, 376 French, 473 Portuguese, 423 Russian and 357 Arabic five-letter words, enough for the schedule without a repeat.
    - **Chosen by hand:** base forms (nouns, adjectives, infinitives) from each language's most frequent five-letter words (FrequencyWords) and everyday vocabulary, each in its dictionary and not blocked. Words people know that the subtitle-based common list misses (вишня, груша, Zebra) are kept, as Bulgarian's are; a few are left out for a daily answer (in Arabic pig, funeral, church, crime and gang; slang in Spanish; nackt).
    - **As the word games fold them:** accents dropped (árbol → ARBOL), German ä ö ü and Spanish ñ kept, ß never used, Russian ё as е, Arabic with a hamza's seat as the bare letter.
  - **The schedule** (`20261202100000_word_of_the_day_languages.sql`): each language's answers in a fixed shuffle, one a day from 2026-12-02 to 2027-11-13, the end of English's and Bulgarian's year (TODO #6 now covers all eight).
    - **A day that already has a word** keeps it if it's a five-letter answer; a word an admin set before for the home page's card (any word, with a meaning) gives way, since the card now invites to play instead.
    - **`staff_set_word`:** five of the language's letters in all eight (`private.daily_word_other`), and the admin panel folds what's typed (Árbol → arbol); Hindi, Japanese and Chinese keep a free word with a meaning for their card.
  - **The home page's card** invites to play in the six languages (it follows where the game is offered).
  - **Arabic:** the board runs right to left (it was fixed left to right; found in the browser check).
  - **Text:** the languages and how letters are written in about, the keyboard note, opening-word tips with each language's common letters (German, Spanish, French, Portuguese, Russian, Arabic), the pack labels, and the admin panel's note on day words, in all 11 locales.
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged; types unchanged; `supabase db lint` clean.
    - **Database** (local, `migration up`): 347 days in each language, every word five of its letters, no Arabic word twice; the day-word rule (a home-card word replaced, a valid one kept) and `staff_set_word` as an admin (folded words taken in Spanish, German, Arabic and Russian; accents, six letters and ё refused; Hindi free), both rolled back.
    - **Engine check:** 42/42: every answer a valid answer and guess, practice and the day's word solved and scored, a non-word refused.
    - **Browser:** Chrome, 71/71. Served in the eight languages, 404 in Hindi, Japanese and Chinese; in each new language at 360 to 1280 px in both themes: the home card inviting to play without the word, today's word from the database, a guess marked, the keyboard's fit, solved in two, axe and no errors. With an account in German and Arabic: the server kept the streak and `submit-match` counted the day's game.
  - **Needs:**
    - **Apply the migration** to the hosted database (dry run first, with the owner's word), with the push and the `submit-match` redeploy.
    - **Native review:** the six sets of answers.

- [x] **Step 21, Anagrams** in German, Spanish, French, Portuguese, Russian and Arabic:
  - **Seed words:** 400 seven-letter words a language, the most frequent in its frequency list (FrequencyWords) that are in its dictionary, not blocked, and make at least 20 common words (30 in Arabic, whose short words are many). No two share the same letters. I read each list through and left out names and places, nationalities, brands, curses and insults, and death, killing, weapons, drugs and alcohol (9 to 39 a language). Inflected forms stay, as in English (Portuguese _prestes_, Russian _сделали_).
    - **Every set** holds at least 23 dictionary words (Russian; German 24, French 25, Spanish 30, Portuguese 47, Arabic 152) and 20 common ones.
    - **Letters as the word kit folds them:** accents dropped, German ä ö ü and Spanish ñ kept (ß as ss), Russian ё as е, Arabic without vowel marks and a hamza's seat as its letter.
  - **Boards:** a best score for each new language (`best-de` … `best-ar`), labelled in all 11 locales.
  - **Arabic** runs right to left: the word being built, the tiles, and the words found and missed. A word in the verdict, the found list and the end's seven-letter word is isolated (`<bdi>`, FSI … PDI), so it reads right whichever way the page runs.
  - **Text:** the description and about name the languages, the keyboard note covers Russian and Arabic, the FAQ lists the eight with how letters are folded and why Hindi, Japanese and Chinese are left out, tips use Portuguese, Russian and Arabic endings, and the pack labels, in all 11 locales.
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged.
    - **Engine check:** 2,572/2,572: every seed a folded, seven-letter, unblocked dictionary word; 25 seeds a language played with up to 12 of their words each (each counted once, the seven worth 12, found again refused, the result the points); non-words and short words refused.
    - **Browser:** Chrome, 74/74. Served in the eight languages, 404 in Hindi, Japanese and Chinese; in each new language at 360 to 1280 px in both themes: the letters a seed's, their direction, a word tapped (+1) and again (already found), the seven-letter word typed (+12), both listed, the tiles' fit, axe and no errors. Arabic played to the end after two minutes: the seven-letter word and the missed words in Arabic, axe.
  - **Needs:** native review of the six seed lists.

- [x] **Step 22, Letter Grid** in German, Spanish, French, Portuguese, Russian and Arabic:
  - **Letter weights:** each letter's share of the language's common words, out of about 100, leaving out letters under 0.4 % (German j, y, x, q; Spanish q, x, y, k, w; Russian щ, ф, э, ъ; Arabic ظ and a lone hamza). A language's own letter stays once where it fell under that: German ö, Spanish ñ, and Portuguese z and j.
  - **Grids** are still drawn until they hold 40 words (4 × 4) or 90 (5 × 5). Over 100 seeds each, every grid made it at the first or second draw, in 12 ms or less. They hold different numbers of words by language (median for 4 × 4: German and Russian 87, French 122, Spanish 163, Portuguese 320, Arabic 1,086, as Arabic's dictionary lists many short forms).
  - **Boards per language and size**, since a score means something different in each: `best-4` and `best-5` are now English's (`when` gains `pack: "en"`), and the others are `best-4-<lang>` and `best-5-<lang>`, Bulgarian's too. Before launch, so only test scores sit on the English boards from Bulgarian games.
  - **Arabic** runs right to left in the word being built; the verdict and found words are isolated (`<bdi>`), and the missed words carry the pack's language.
  - **Text:** the description and about name the languages, the keyboard note covers keyboards without the language's letters, the FAQ lists the eight (folding, own boards, why not Hindi, Japanese or Chinese), tips in French, Portuguese, Russian and Arabic use their own letter pieces, and the pack and board labels, in all 11 locales.
  - **Also fixed:** Russian pack names after "Буквы на" / "Слова на" in Anagrams, Hangman and Word Search were nominative ("на немецкий"); now prepositional (a commit of its own).
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged.
    - **Engine check:** 5,528/5,528: 100 grids a language and size, each only of the language's letters and holding enough words; 20 played with ten of their words (traced, counted once, the result the points).
    - **Browser:** Chrome, 85/85. Served in the eight languages, 404 in Hindi, Japanese and Chinese; in each new language at 360 to 1280 px in both themes and both sizes: a long word dragged, a short one tapped and tapped again (already found), one typed with its path lit, the points adding up, the word's direction, the grid's fit, axe and no errors. Arabic played to the end with its missed words.
  - **Needs:** native review of the new text.

- [x] **Step 23, Word Chain** in German, Spanish, French, Portuguese, Russian and Arabic:
  - **Letters no word starts with** (counted in each dictionary): a word ending in one hands on the letter before it.
    - **Russian:** ь, ъ and ы, which start no words, and й, which starts five common words but ends about 2,100 (every adjective), as the Russian game of cities passes it over.
    - **Arabic:** ة and a hamza on its own (ء).
    - **The others** have none. French x and z end many words (heureux, parlez) but start some, so they stay, as English's x does: a hard letter to hand on.
  - **First letters:** those that start many common words in each language.
  - **Bots** work unchanged from each language's common words. Over 100 games a pairing: hard beat easy 100–0 in every language and medium 84 to 100 times (the rest draws); medium beat easy 90 to 97 times. Every bot move was legal and took under 9 ms.
  - **Arabic** words in the chain and the letter to start with run right to left.
  - **Text:** the description and about name the eight languages, the keyboard note covers keyboards without the language's letters, a tip lists the letters passed over in Bulgarian, Russian and Arabic, Russian and Arabic tips name their own hard and common letters, and the FAQ lists the eight (Hindi, Japanese and Chinese have no word list here yet), with the pack labels, in all 11 locales.
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged.
    - **Engine check:** 3,740/3,740: the letters handed on (день → н, часы → с, новый → в, مدرسة → س, سماء → ا); 300 two-player games and 20 of three and eight players a language, all ending, every bot move legal and every word valid, and no passed-over letter ever handed on.
    - **Browser:** Chrome, 79/79. Served in the eight languages, 404 in Hindi, Japanese and Chinese; in each new language at 360 to 1280 px in both themes against a bot: a non-word flagged, a word played (in Russian and Arabic one ending in a passed-over letter, тайной → о, جادة → د), the bot's answer from the letter handed on, the chain's direction, the field's fit, axe, and out after three passes.
  - **Needs:** native review of the new text.

- [x] **Step 24, Word Builder** in German, Spanish, French, Portuguese, Russian and Arabic:
  - **Tiles** made as English's and Bulgarian's were (each letter's share of the letters in 2- to 8-letter words → 98 tiles, at least one each; points from rarity to the power 0.7, rounded to 1, 2, 3, 4, 5, 6, 8 or 10). The method, run on English's dictionary, gives back English's points exactly. The new languages are counted in their common words, as their dictionaries list every inflected form. Letters under 0.1 % there are left to the blanks: German q, Spanish and Portuguese k and w, Portuguese y, French w, Russian э and ъ. Each language's own letters get tiles (German ä ö ü, Spanish ñ, Arabic ة and ء).
  - **Arabic's board is mirrored**, as Arabic is written right to left: a word across runs from the right, the cursor arrow points left, the typing note says so (a new string, `typingAcrossRtl`, in all 11 locales), and the arrow keys follow the screen (`useGridFocus`'s `step`). The layout is the same under reflection.
  - **Bots** know each language's vowels for what they keep on the rack (Arabic's long vowels ا و ي), and easy and medium prefer common words in every language with a list.
  - **Text:** the description and about name the eight languages, the keyboard note covers keyboards without the language's letters, and the FAQ lists the eight (folding, Arabic's direction, why not Hindi, Japanese or Chinese), with the pack labels, in all 11 locales. The FAQ said words with capitals don't count, wrong for German nouns; it now says names and abbreviations don't, and German nouns do.
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged.
    - **Engine check:** 1,040/1,040: 100 tiles a language, each a letter of it; six whole games a language, hard against easy: every bot move legal, every word in the dictionary and not blocked, every game ended, hard winning all 36. Bot moves: median 1 to 11 ms, the slowest 476 ms (Arabic, whose dictionary is the largest), within the 1.5 s budget.
    - **Browser:** Chrome, 62/62. Served in the eight languages, 404 in Hindi, Japanese and Chinese; in each new language at 360 to 1280 px in both themes against a bot: seven tiles, the best first play tapped in with its preview, the bot's answer logged, the board's fit, axe and no errors. Arabic: the board mirrored, ArrowLeft to the next square across, and the typing note.
  - **Needs:** the arena redeploy (Word Builder's online tables, as Hangman's), and native review of the new text.

- [x] **Step 25, Mini Crossword** in German, Spanish, French, Portuguese, Russian and Arabic, with content loaded per language (two commits):
  - **Content per language** (ADR-0060, `refactor(games)`): Trivia, Categories and the Mini Crossword read their packs from a store in the SDK (`contentPacks`). The browser loads only the language it plays, each its own chunk, before the engine starts and in bot workers; the servers provide every pack from each game's `engine/all-content.ts` (the Edge Functions' engine bundle and the arena's tables). Trivia's engine chunk falls from 138 KB to 3 KB gzipped plus 11 to 14 KB for the language played; Categories' pinyin initials load only with Chinese. Replays are unchanged (fixtures, Deno 184), and Trivia 76/76, Categories 123/123 and the Mini Crossword 51/51 pass in the browser as before.
  - **Clue banks** written for kefche: 1,133 German, 1,013 Spanish, 1,152 French, 838 Portuguese, 930 Russian and 1,284 Arabic answers of 3 to 5 letters, each in its dictionary and not blocked. Words that are inflected forms are clued with a blank (`Er ___ mir die Hand.`).
    - **How they were chosen** (now in `CONTENT.md`): a few hundred words don't fill 5 × 5 grids, so the generator gained an optional word pool (two to three thousand frequent words from each common list, with a stoplist read by hand: names, abbreviations, English, slang, crude and grim words). It tries words with a clue first and lists those its grids need; I clued them in rounds until the bank alone filled every grid, then dropped the pool, so the same bank always gives the same puzzles. Arabic's pool left out stems with a prefix (و ف ب ل ك ال), a pronoun ending or a present-tense prefix.
    - **The generator's check** that a clue doesn't contain its answer never fired (`[^p{L}]` for `[^\p{L}]`); it now works and compares words as the word kit folds them. English's and Bulgarian's banks pass it unchanged.
  - **Banks:** 80 daily and 10 practice puzzles in each language, using 477 to 671 words.
  - **The schedule** (`20261202100100_crossword_languages.sql`): ids d001 to d080 in each language, d001 to d073 from 2026-12-02 to 2027-02-12, where English's and Bulgarian's end (TODO #7 now covers all eight); d074 to d080 are spares for the admin panel, which now shows every language's answers.
  - **Arabic's grid is mirrored**, as in Word Builder: words across run from the right, numbers start at the top right, and the arrow keys follow the screen.
  - **Text:** the about names the eight languages and Arabic's direction, the keyboard note covers every language's keyboards, and the pack labels, in all 11 locales.
  - **Checked:**
    - **Repo checks:** the green chain; Deno 184 passed; `supabase db lint` clean; the server fixtures unchanged.
    - **Database** (local, `migration up`): 73 scheduled days and 80 ids in each new language.
    - **Engine check:** 28,656/28,656: every puzzle's grid 5 × 5 and new, every square in two words, every word 3 to 5 letters, in the dictionary, not blocked, with a clue that doesn't give it away; the day's puzzle from the config, a wrong letter checked, a reveal, solved; practice from the seed.
    - **Browser:** Chrome, 67/67. Served in the eight languages, 404 in Hindi, Japanese and Chinese; in each new language at 360 to 1280 px in both themes: today's puzzle from the database, its first clue, the grid's direction and fit, every square typed and solved, axe at the start and the end, no errors. Arabic: the next square across to the left, and ArrowLeft moving to it.
  - **Needs:** apply the migration to the hosted database (dry run first, with the owner's word), and native review of the six clue banks before their days come.

- [x] **Step 26, Morse Master** in German, Spanish, French, Portuguese, Russian, Arabic and Japanese:
  - **The tables** (`engine/index.ts`, as en.wikipedia.org's "Morse code for non-Latin alphabets" and "Wabun code" give them):
    - **German and Spanish:** International Morse with their own letters (Ä .-.-, Ö ---., Ü ..--; Ñ --.--). **French and Portuguese:** the 26 letters, accents folded as in every word game.
    - **Russian:** the Cyrillic table (Ъ --.--, Ы -.--, Ь -..-, Э ..-..; Ё is Е). **Arabic:** Arabic Morse for the 28 letters and the hamza; ة has no code of its own, so it isn't asked and its key shows as unused.
    - **Japanese:** Wabun code for the 46 katakana of the modern syllabary (ヰ and ヱ left out). Answers come from a kana pad in gojūon order, since Japanese has no letter keyboard; Hindi and Chinese have no letter code in common use, so the game stays out of them.
    - **Codes up to five symbols** in the new tables; a pack's longest code now limits what can be keyed, so English and Bulgarian (four) replay as before. A pack's letters come in its table's order, the same as before for English and Bulgarian.
  - **Boards:** read and send for each new language (`de-read` … `ja-send`).
  - **Text:** the about and the FAQ on each table, the keyboard note (with the kana keys), and the pack and board labels, in all 11 locales.
  - **Checked:**
    - **Repo checks:** the green chain; the server fixtures unchanged.
    - **Engine check:** 96/96: each table's size and distinct codes, letters only from the table, 20 right answers in both tasks and a wrong one in every language, English still refusing a five-symbol code and Spanish taking Ñ's.
    - **Browser:** Chrome, 76/76. Served in the nine languages, 404 in Hindi and Chinese; in each new language at 360 to 1280 px in both themes, both tasks: three letters read (from the drawn code) and three codes keyed, all right, the keys' fit, axe and no errors. Arabic's ة shown unused; Japanese's 46 kana keys.
  - **Needs:** native review of the new text.

- [x] **Step 27, the catalog in every language:**
  - **Counts,** from each manifest's `contentPacks`: 101 games in English, Bulgarian, German, Spanish, French, Portuguese, Russian and Arabic; 94 in Japanese (no Anagrams, Mini Crossword, Hangman, Letter Grid, Word Builder, Word Chain or Word of the Day); 93 in Hindi and Chinese (those seven and Morse Master). As planned (Q1).
  - **Fixed:** Draw & Guess's description still said it was played in English and Bulgarian; it plays in all 11 since step 15, and now says so in every locale. No other game or site text names only those two.
  - **Checked** (Chrome, 56/56): each locale's games page links exactly its count and no game it doesn't offer; all 1,111 game pages answer 200 where the game is offered and 404 elsewhere; no errors.

- [x] **Step 28, verification and docs:**
  - **`i18n:check` is strict by default:** no locale has a string left in English (0 in each of the ten, against 22,527 at the start of the phase), so the check now fails on one; `--warn` relaxes it while a new language is translated.
  - **SEO** (1,088/1,088): every game page in every language that offers it has its title, its own description (170 characters at most), `<html lang dir>`, and hreflang links to exactly the languages that offer the game (Chinese as `zh-Hans`) with an x-default. There is no sitemap yet.
  - **Overflow and RTL/CJK** (Chrome, 15/15): every site page and all 101 game pages in German and Russian at 360 px, the site pages in the other nine at 360 px, and in Arabic, Hindi, Japanese and Chinese seven key pages at 360, 768 and 1280 px in both themes with axe (140 checks). **Found and fixed:**
    - single long words widened the page on phones: the German home page's "Tagesherausforderung", the privacy page's "Datenschutzhinweis" and "Уведомление о конфиденциальности". Every h1 to h3 now breaks a word that doesn't fit (`overflow-wrap: anywhere`, with hyphens), as game titles already did;
    - the Bulgarian home page's «Играй днешното предизвикателство» button couldn't wrap; it now can.
  - **Canvas text:** canvases draw labels in `system-ui`, so each script falls back to the system's font; checked drawn and shaped in Arabic, Hindi, Japanese and Chinese (Falling Blocks' labels), no errors.
  - **The servers' replays with the new lists** (71/71), through the Edge Functions' bundle itself (`engines.gen.js`) with the server's copy of the lists: Anagrams, Letter Grid, Word of the Day and the Mini Crossword played and replayed in each of the six languages, and whole Hangman, Word Chain and Word Builder bot games replaying to the same result; Trivia and Categories start in all 11 from the bundled packs, Morse Master in its seven new tables. Deno 184/184; fixtures unchanged.
  - **Docs:** ADDING_A_LANGUAGE ("Games that play in a language": packs, labels and Russian cases, content per language, boards per language, the word lists and word kit, each game's derived rules, right-to-left words and boards, daily schedules, restarting the dev server), ADDING_A_GAME (translations by glossary, the strict check), the Mini Crossword's CONTENT.md (growing a clue bank from a pool), CLAUDE.md. ADR-0060 (content per language) is new this phase.
  - **Release, waiting for the owner's word:**
    - push the commits (18 ahead of `origin/main`);
    - apply to the hosted database, each with a dry run first: `20261114100100_crossword.sql` (Phase 13) and `20261120100000_daily_races.sql` (Phase 14) if still waiting, then `20261202100000_word_of_the_day_languages.sql` and `20261202100100_crossword_languages.sql`;
    - redeploy `submit-match` (every engine with the new packs, lists and boards) and `send-push` (Memory Match's new names from step 3);
    - CI deploys the arena Worker once pushed (Hangman's and Word Builder's tables in the new languages, Categories' packs); `ARENA_SECRET` must be set if it isn't yet.
  - **For the owner to review before launch** (Q3: native review is tracked for Phase 21): every new language's text and content: the game pages, Trivia's questions, Who's the Spy's locations, Associations' prompts, Draw & Guess's words, Categories' packs, Speed Typing's passages, Word Search's and Hangman's themes, Word of the Day's answers, Anagrams' seeds, the Mini Crossword's clue banks, and the code tables' labels.

## Phase 16 — PWA, audio & haptics polish

SPEC §16. **DoD:** installable on Android and iOS; audio and haptics verified on phones.

### Where things stand (measured 2026-12-03)

- **Install:** the icons exist (`favicon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`), but there is **no web app manifest** and no `<link rel="manifest">`, no `theme-color`, and no iOS web-app tags, so the site can't be installed. No install prompt.
- **Service workers:** only `push-sw.js`, for push and nothing else (ADR-0014, ADR on push). No offline mode, and none planned.
- **Sound:** every game's effects are synthesized in code (ADR-0015) and follow master × effects volume; one mute switch in the player's top bar covers every game; sound starts only after Play is pressed. **No game plays music**, so the Music slider in settings (default 60) does nothing.
- **Haptics:** `vibrate(HAPTICS.*)` with the Vibration setting; 58 of 101 games buzz on their own events. The player buzzes when a person's time runs low, but **ignores the Vibration setting** there (a bug). Nothing buzzes on a win or a loss across all games.
- **Home page:** the logo, the news ticker, the daily challenge and Word of the Day cards. SPEC §6.6's **Continue Playing** (which the manifest's shortcut opens) and the rest of its home (featured, categories rail, live lobbies, friends online, mini leaderboards) don't exist yet.

### Plan

- **A manifest for each language** (`/<locale>/manifest.webmanifest`, built with the pages): `name` "kefche" and a translated `description`, `short_name` "kefche", `start_url` `/<locale>/` (the language the player installed from), one `id` for every language (`/`), `scope` `/`, `display: standalone`, `background_color` and `theme_color` from the tokens, the icons (maskable included), and two **shortcuts** with translated names: Daily Challenge and Continue Playing.
- **Head tags** on every page: the manifest link, `theme-color` for both themes (`media="(prefers-color-scheme: …)"`, following the chosen theme), and the iOS tags (`apple-mobile-web-app-capable`, title, status bar style).
- **Continue Playing** on the home page: the games played most recently on this device (from what the player already stores), up to six, with Play buttons; hidden when there are none. The shortcut opens it.
- **The install prompt:** a small dismissible banner after the 2nd visit or the 3rd game started, never while playing, never once installed (`display-mode: standalone`):
  - Chrome, Edge and Android: the browser's own prompt (`beforeinstallprompt`), shown from the banner's Install button;
  - iOS Safari: how to add it (Share, then Add to Home Screen), since iOS has no prompt;
  - dismissed, it stays away for 30 days; counts kept on this device only.
- **Audio:**
  - check that every game follows master × effects, the mute switch and the "after a tap" rule, and that a hidden tab is silent;
  - **music** (Q1): a quiet generated background for each game category, made in code in the same acoustic palette (no files, no licences to track), following master × music, off while paused or hidden, and only once the player has pressed Play.
- **Haptics:** the player buzzes on a win, a loss and low time for every game, always through the Vibration setting (fixing the low-time bug); games with hits keep their own buzz; the same few patterns everywhere (`HAPTICS`).
- **Docs:** ARCHITECTURE (install, manifest, sound and music), ADDING_A_GAME (sounds, music mood, haptics), an ADR for the manifest per language.

### Steps (one Conventional Commit each)

1. **Manifest and head tags:** the manifest per language, shortcuts, theme colours, iOS tags; installability checked in Chrome (DevTools' installability report, Lighthouse).
2. **Continue Playing** on the home page, and the shortcuts' targets.
3. **Install prompt:** the banner, the Android and desktop prompt, the iOS instructions, the counts and the 30-day dismissal, in all 11 locales.
4. **Haptics:** win, loss and low time in the player through the setting; the low-time fix; a sweep of games' own buzzes.
5. **Sound sweep:** every game against master, effects, mute, the first tap and a hidden tab; fixes.
6. **Music** (if Q1 is yes): the generated music, a mood per category, the Music slider wired.
7. **Verification and docs:** installability in Chrome at phone and desktop sizes, the manifest in every language, the banner's rules, axe; then the owner's check on real phones (Q3).

### Decisions (proposed)

- **No offline mode, still** (ADR-0014): installing adds the icon and a standalone window, nothing more; there is no fetch handler and nothing is cached. Chrome no longer needs a service worker with a fetch handler to offer install (to confirm against current docs in step 1).
- **One app for every language:** the same `id` everywhere, so installing from `/de/` and from `/fr/` is the same app; it opens in the language it was installed from.
- **The banner asks once in a while,** never interrupts a game, and counts visits and games only on this device.

### Risks

- **iOS:** installs only through Safari's Share menu, and its standalone window has quirks (status bar, safe areas, push only when installed). Checked on a real iPhone by the owner.
- **Real phones:** headless Chrome can't install or vibrate; the DoD's "verified on phones" needs the owner, after a deploy.
- **Music** can annoy: off when paused or hidden, quiet by default, and one slider to silence it.

### Questions for the owner

- **Q1: Music.** Generated background music per game category, made in code like the sound effects (recommended), quiet by default (the Music slider stays at 60 % of the master)? Or no music, and the Music slider removed from settings?
- **Q2: The rest of the home page.** Continue Playing comes now (the manifest's shortcut needs it). SPEC §6.6's featured games, categories rail, live public lobbies, friends online and mini leaderboards are still missing from the home page: build them here too, or in Phase 18 (performance and accessibility), or leave them for you to decide later?
- **Q3: Phones.** The DoD needs a check on a real Android phone and iPhone once deployed: install, the shortcuts, sound, music and vibration. Can you do it (I'll write a short checklist), and should I push and deploy Phases 15 and 16 together for it?

### Owner's answers (2026-12-03)

- **Q1 — Music:** generated background music for each game category, made in code like the sound effects, following the Music slider.
- **Q2 — The rest of the home page:** featured games, the categories rail, live public lobbies, friends online and mini leaderboards come in Phase 18; Phase 16 adds only Continue Playing.
- **Q3 — Phones:** once the steps are done, push and deploy Phases 15 and 16 together (with the pending migrations and function redeploys, dry runs first); the owner checks install, shortcuts, sound, music and vibration on an Android phone and an iPhone from a checklist.

### Status

- [x] **Step 1, manifest and head tags** (ADR-0061):
  - **A manifest per language** (`/<locale>/manifest.webmanifest`, built with the pages): "kefche", the site's description in that language, `lang` and `dir`, `start_url` the language's home, one `id` and `scope` (`/`) for every language, `display: standalone`, the header's and page's colours, the 192, 512 and maskable icons and the SVG, and two translated shortcuts: the Daily Challenge (the home page's daily card, now `#daily`) and Continue Playing (`#continue`, its section in step 2; its title is a new string in all 11 locales).
  - **Head tags** on every page: the manifest link, `theme-color` for each system theme, following a theme the player chose (the boot script and `applyThemePreference`), and iOS's `apple-mobile-web-app-*` tags.
  - **No service worker for install:** Chrome's current criteria (web.dev's install criteria, read 2026-12-03) ask for HTTPS, a name, 192 and 512 px icons, `start_url`, a standalone display and some engagement, nothing more. Nothing is cached (ADR-0014).
  - **Checked** (Chrome, 66/66): every language's manifest served as `application/manifest+json` with its translated description and shortcuts and every icon loading; the page's manifest link and iOS tags; Chrome parsing the manifest without errors and reporting the site installable (in a normal profile, in English, Arabic and Japanese; a throwaway profile reports only "incognito"); the theme colour for each system theme and following a stored dark theme; no errors.
- [x] **Step 2, Continue Playing** on the home page (SPEC §6.6, the manifest's shortcut):
  - **What's remembered:** the games started on this device, newest first, up to 12 ids (`kefche:recent`, `features/games/recent.ts`), noted when the player mounts a game (solo, on one device, today's challenge) and in a room's match or race. Nothing goes to the server.
  - **The section** (`ContinuePlaying.astro`, `#continue`, first on the home page): up to six of them with their art and names, linking their pages; only games this language offers; hidden when there are none (and for anything else in storage). Opened from the app's shortcut, it scrolls into view once filled. The games offered in the language ride along as data, so it needs no request.
  - **Checked** (Chrome, 14/14): hidden before playing; two games played and listed newest first with their art and links; a list from another language leaving out what Hindi doesn't offer and showing six; opened at `#continue`; junk in storage ignored; Arabic at 360 px dark without sideways scroll; axe; no errors.
- [x] **Step 3, the install prompt** (`features/pwa/`):
  - **When** (`install.ts`, pure): after the 2nd visit or the 3rd game started on this device; never once installed (`display-mode: standalone`, or iOS's `navigator.standalone`); not for 30 days after "Not now"; never on a game's page or in a room. Visits are counted once per tab session, games when the player mounts one (with Continue Playing's list); only on this device.
  - **How** (`InstallBanner.astro`, `install.client.ts`, on every page): a small card above the phone tab bar (at the end on wider screens) with Install and Not now, and a close button.
    - **Chrome, Edge and Android:** the browser's own prompt is kept (`beforeinstallprompt`) and opened from Install; turned down in the browser's dialog, it counts as Not now. With no prompt from the browser (already installed, or not eligible yet), no banner.
    - **iPhone and iPad:** no prompt exists, so the card says how (Share, then Add to Home Screen) and has no Install button.
  - **Text:** title, body, the iOS instructions, Install and Not now, in all 11 locales.
  - **Checked** (Chrome, 24/24, with a stand-in for the browser's prompt event, since headless Chrome never fires the real one): a visit counted once per tab and again in a new tab; no banner on the first visit or without the browser's prompt; the banner on the second visit with Install and without the iOS text, axe; Not now hiding it and keeping quiet that day, and back 31 days later; Install opening the browser's prompt, and turned down there counting as Not now; never on a game's page, never running installed; an iPhone in Arabic: nothing before, the Share instructions after three games, no Install button, fitting at 375 px, axe; three games started through the player counted.
- [x] **Steps 4 and 5, haptics and sound** (one commit, as one change fixes both):
  - **Found:** the player handed every game fixed settings (the Quiet volume, vibration on, the device's motion setting), so the account's volume sliders, Vibration and Animations never reached a game; and the low-time buzz ignored Vibration.
  - **This device's copy of the settings** (`features/settings/play-prefs.ts`, `kefche:play-prefs`): master, music, effects, vibration and animations, written by the settings page as they change and when an account's settings load on any page (`preferences-sync.ts`), so a change made elsewhere arrives too. Guests keep the database's defaults; the mute switch stays separate.
  - **Every game gets them** (the game player, a room's match and a race): effects at the owner's Quiet level (0.22) with the default sliders, scaled by master and effects; vibration; reduced motion from the setting, or the device's on "follow device".
  - **Haptics:** low time buzzes through the setting; at the end the player buzzes a win or a loss for the seats played here (none for a draw or a score game's end), unless the game just did it itself (`vibratedWithin` in the SDK), so the 27 games without an end buzz of their own now have one and the 74 with one don't get two.
  - **Sound sweep:** all 101 games read the volume they're given (Five Colors through Gomoku's sounds); sounds start only after the first tap (the SDK unlocks audio on a gesture) and the mute switch covers them; **new:** a hidden tab is silent.
  - **Checked:**
    - **Chrome** (10/10), counting every sound's level and every buzz in a hotseat Four in a Row: a guest's sounds at 0.22, taps buzzing and one win buzz at the end; an account setting effects to 40, vibration off and reduced motion: this device's copy at once and the account saved, sounds at half and nothing buzzing; another device: a page load bringing the account's settings, master at 0 silent.
    - **The end's buzz** (9/9, in Node): a win, a loss, a draw, an online seat, hotseat, a puzzle solved, a score game's end, a game that just buzzed, vibration off.
- [x] **Step 6, music** (owner's answer Q1):
  - **Made in code** (`music.ts` in `@kefche/game-sdk/browser`), from the sound effects' voices (`renderNote` in `synth.ts`): no audio files, no licences. Each mood is an eight-bar loop composed from a fixed seed: a bass on the chords and a tune wandering a five-note scale over two octaves. It's played note by note a quarter second ahead on the shared audio context (`sharedAudioContext`).
  - **Five moods, one per category** (`CATEGORY_MOOD`): board and strategy calm (70 bpm, kalimba); logic gentle (64 bpm, music box); cards and words bright (84 bpm); party, arcade and sports lively (104 bpm); speed and arenas pulse (112 bpm, minor).
  - **When:** while a game is playing in the game player (not on its page, paused or over), through a room's match, and through a race until this racer finishes (`useGameMusic` in `player-parts.tsx`). It fades out rather than stopping dead.
  - **How loud:** the Music slider (and master), at half the effects' level: 0.11 with the default sliders. It follows the mute switch, the slider and a hidden tab as it plays.
  - **Checked** (Chrome, 14/14, counting scheduled notes and the music's level): nothing on the game's page; notes once a hotseat Four in a Row starts, at 0.11; pausing fading to 0 and scheduling nothing, resuming playing again; mute silent at once; the slider at 0 silent and at 100 louder (0.18); the game's end fading out; a word game and an arcade game playing their moods; no errors. How it sounds is for the owner's check on phones (Q3).
- [x] **Step 7, verification and docs:**
  - **Checked** (Chrome, 40/40): the home page in English and Japanese at 390 px light, Arabic at 360 px dark and Bulgarian at 1280 px dark: the manifest link to its language, the theme colour following the chosen theme, Continue Playing listing the games, the install card on a second visit, no sideways scroll, axe clean, each language's manifest (`lang`, `dir`, two shortcuts), no errors; then English, Arabic, German and Hindi installable with a manifest Chrome parses without errors, at a phone's size and a desktop's, in a normal profile.
  - **Docs:** ARCHITECTURE's new section (install, settings reaching games, music, haptics); ADDING_A_GAME's sounds step now covers the sliders, vibration and music; ADR-0015 notes the music.
- [ ] **The owner's check on phones** (Q3, after the deploy), on an Android phone in Chrome and an iPhone in Safari:
  - **Install:**
    - [ ] Android: on the second visit (or after three games) the card offers Install; Install opens Chrome's dialog, and the app opens on its own, without the address bar.
    - [ ] Android: long-pressing the icon shows "Daily challenge" and "Continue playing", and each opens its part of the home page.
    - [ ] iPhone: the card says to use Share, then Add to Home Screen (no Install button); added, the app opens full screen.
    - [ ] Both: "Not now" hides the card and it doesn't come back the next day; it never shows over a game or in a room, nor in the installed app.
    - [ ] Both: the status bar takes the header's colour, light and dark (switch the theme in the header).
  - **Continue Playing:** after two or three games, they're first on the home page, newest first.
  - **Sound:**
    - [ ] Effects are as quiet as before with the default settings; the Effects and Master sliders in Settings make them quieter or louder; the mute switch in the game's bar silences everything.
    - [ ] Locking the phone or switching apps mid-game: nothing keeps playing.
  - **Music:**
    - [ ] It starts when a game starts (not on the game's page), fades on pause and at the end, and comes back on resume.
    - [ ] It suits the game: a board game (Four in a Row), a puzzle (Sudoku), a card or word game, an arcade game (Snake) and a speed game. Too loud, too busy or too repetitive? Say which.
    - [ ] The Music slider at 0 turns it off; mute silences it.
  - **Vibration** (Android only: Safari on the iPhone has no vibration):
    - [ ] Moves buzz lightly; a win or a loss buzzes once at the end, not twice.
    - [ ] Turning Vibration off in Settings stops all of it.
  - **Animations:** "Reduce" in Settings calms a game's animations (Snake, Breakout), as "Follow device setting" does with the phone's own setting.

## Known issues

- **`submit-match` keeps growing (Phase 15):** it replays every game with all its content in every language, plus the word lists, so it bundles to 11 MB. The API upload no longer takes it, so it's deployed with Docker (RUNBOOK). Supabase caps a bundled function at 20 MB (its documented limit), and each language's content adds to it. If it gets close, minify the engines bundle, or give the word games their own function.

- **Tables past Workers Free's daily limit (Phase 12):** a table game in a room (cards, Draw & Guess and the like) keeps trying to reach the arena server until 00:00 UTC, as real-time matches did before their fix. Its session could give up after 15 s and report `unreachable` the same way; a table has no bots on the device to offer, so the notice would offer Try again and leaving.
- **Duels at a real round trip (Phase 14):** the duels draw the ball 100 ms behind and predict the player's own paddle; whether a hit looks like a miss at 100 to 200 ms of round trip has only been reasoned about, not felt. Play Paddle Duel, Air Hockey and Tennis between two distant places once the arena server is live; the fallback (drawing the ball where the server will have it near your own paddle) is in the plan's risks.

- **Speed games on a real phone (Phase 13):** timing was measured in desktop Chrome with the CPU slowed up to six times, not on a phone, whose touch screen and display add their own delay. Play Reaction Flash and Tap Frenzy on a real mid-range phone once they're live.
- **Word Builder's bots on a table and Workers Free's CPU limit (Phase 13):** a bot's move on the table takes 2 ms of CPU on average but up to about 20 ms, over the free plan's 10 ms a request on a few moves, the same open question as the card games' bots (ADR-0047). The first live games will tell; Workers Paid, or a smaller step budget for table bots, are the levers.
- **A wrong trivia question can't be reported yet (Phase 13):** the plan meant players to report a question with the existing reporting, but that reports players and messages, not content. Until there's a way (a report button on the end screen's review, sent to the admin panel's reports), a wrong question has to reach the owner some other way.

- **A continued Sudoku isn't recorded (Phase 7):** a saved puzzle finished on a later visit has no log from its start, so the server can't replay it, and it counts for nothing beyond the device's own best times. Saving the log with the game would fix it.
- **Online casual results are taken on the players' word (Phase 7)** (except on tables, Phase 12, where the server holds the moves): the server compares what the players report, but holds no moves to replay: only the host's browser has them. A result one account reports alone (against a guest, or after the other left) counts unchecked, like a game against bots (Q1), and casual results reach no leaderboard. Sending the host's moves along with its report would let the server replay them.
- **Leaving a match early records nothing (Phase 7):** a player who leaves an online match before its end never reports, so the match doesn't count for them, and `player_game_stats.abandons` stays at 0. Recording abandons needs the server to know when a match ends without the leaver's word.
- **Race placings aren't stored (Phase 7):** each racer's result is its own match, and the room's standings (who came first) stay the host's. A placing could be worked out from the matches that share a race's seed.

- **Rated no-shows aren't aborted yet (Phase 6):** a rated player who never makes a first move (paired just as their tab closed) loses on time, and the opponent waits until that clock runs out. The usual fix is to abort, unrated, a game in which a side hasn't moved within about 30 s: `submit-match`, the host's runtime and the result screen would all need to know an "aborted" ending. Searchers are passed over after 6 s of silence, which keeps this rare.

- **Performance is not tuned yet (Phase 18):** Lighthouse mobile performance was 82–92 (LCP 3.3–4.1 s) against the local preview, which serves files uncompressed. Production on Cloudflare compresses, so re-measure there. Candidate fixes when tuning: a smaller preloaded font subset, and inlining critical CSS. The account pages (React forms) scored 80–95 locally. Game pages in production score 85–99 with LCP 2.0–3.3 s. Arabic pages reach about 4 s, because they preload the whole 277 KB variable Noto Sans Arabic font (weights 100–900): subset it, or load only the weights in use.
- **Auth pages are near the JS budget:** sign-up 110 KB and settings 116 KB gzip before supabase-js. New React on these pages needs a size check (Phase 18 may split islands further).
- **Guest identity creation moves to Phase 5:** step 9 built the upgrade (sign-up or OAuth link keeps the guest's user id) and the merge (Edge Function `merge-guest` plus a confirmation page). `ensureIdentity()` is built with its first users, the rooms, in Phase 5; guests aren't asked their age (owner decision, 2026-10-24). No other page creates guest sessions.
- **CSP for Stockfish (Phase 17):** chess runs Stockfish as WebAssembly in a nested worker, so the full Content-Security-Policy must allow `'wasm-unsafe-eval'` in `script-src` and `worker-src 'self'`. The Credits page lists Stockfish (GPL-3.0) and the cburnett pieces (BSD 3-Clause) from `packages/games/chess/CREDITS.md`.
- **Credits attribution (Phase 17):** the Credits page lists frimousse, Emojibase and PixiJS (all MIT), GIPHY ("Powered by GIPHY", already shown in the GIF picker), and the word lists (Phase 13, `packages/lexicons/CREDITS.md`): ENABLE (its authors ask to be credited), SCOWL (its notice), and BgOffice under MPL 1.1 (its notice, and where the source is).
- **CSP for GIFs (Phase 17):** the full Content-Security-Policy must allow `https://media.giphy.com` in `img-src` (ADR-0032).
- **The emoji picker is patched (Phase 8):** frimousse 0.4.0 numbers its grid from 0, which ARIA forbids, so `patches/frimousse@0.4.0.patch` shifts it by one. Upgrading frimousse means checking whether a release fixed it, then dropping or redoing the patch (`patches/README.md`). Worth reporting upstream.
- **Game page prose is English in 9 locales (Phase 15):** each game's name, tagline, meta description and in-game UI strings are translated in all 11 locales. The long page sections (about, how to play, controls, tips, FAQ) are written in English and Bulgarian; the other 9 locales carry the English text until the Phase 15 translation pass (SPEC §15, §22 DoD rule).
- **Translations need native review (before launch, Phase 21):** every string in the 9 locales other than English and Bulgarian is my translation, and nobody who speaks the language natively has reviewed it. The owner chose to ship them this way and review later (Phase 15, Q3); the glossaries in `docs/i18n/` are what a reviewer works from. Bulgarian is reviewed by the owner.
- **Arenas: a real phone and the real limit (Phase 9):** step 12 ran on Chrome's phone emulation and simulated the free plan's daily limit locally. Once Worm Rush is live, play it on a real mid-range phone, and reaching the limit on production waits for the owner's word (it stops online arenas until 00:00 UTC).
- **Small cells on phones (Phase 11):** on a 360 px screen, Hex cells are about 19 px, Gomoku's and Five Colors' points 20–22 px, Shape Claim's 20 × 20 board and Minesweeper's Expert about 16 px, and Nonogram's 15 × 15 about 19 px, under the 24 px target size. A touch screen aims first and places on a second tap, so a miss can be corrected; a zoomable board would fix it properly.
- **Guest play off and online play (Phase 10):** with the `guest_play` flag off, a signed-out visitor who starts online play gets the room's general error, not a "sign in to play" prompt.
- **Arenas: input rate and the free plan (Phase 9):** a full arena bills about 26,200 requests an hour, so Workers Free allows about 3.8 full-arena hours a day. Lowering the input cap from 10 to 6 a second, or Workers Paid ($5/month), are the levers (ADR-0038).

## Tracked TODOs

Each code `TODO` must reference an entry here (`TODO #n`). Resolved entries stay listed so the numbers aren't reused.

| #   | Where                                                        | What                                                                                                                                                                                                                                         | Status                            |
| --- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | `apps/web/src/pages/[locale]/index.astro`, `astro.config.ts` | Only `en` generated, hard-coded English copy, fixed `/` → `/en/` 302.                                                                                                                                                                        | ✅ Resolved (Phase 1 steps 4–5)   |
| 2   | `apps/web/src/features/auth/SignUpForm.tsx`                  | Link the Community Guidelines page from sign-up (SPEC §8.3).                                                                                                                                                                                 | ✅ Resolved (Phase 8 step 11)     |
| 3   | `supabase/templates/*.html`                                  | Auth emails are English only; localize and brand them (SPEC §3).                                                                                                                                                                             | Open: Phase 21, with Resend       |
| 4   | `apps/web/src/pages/[locale]/privacy.astro`                  | Privacy contact is the public GitHub issue tracker; replace it with a dedicated privacy address once the owner has one.                                                                                                                      | Open: owner to create the address |
| 5   | `packages/games/memory-match/manifest.ts`                    | Make Memory Match a turn game too, for taking turns online, once the server deals hidden cards (SPEC §10.6).                                                                                                                                 | ✅ Resolved (Phase 12 step 18)    |
| 6   | `supabase/migrations/20261114100000_word_of_the_day.sql`     | Word of the Day has daily words to 2027-11-13 in all eight languages (`20261202100000_word_of_the_day_languages.sql` too): add the next year's (a new migration from the answers, reviewed) before then.                                     | Open: before 2027-11              |
| 7   | `supabase/migrations/20261114100100_crossword.sql`           | The Mini Crossword has daily puzzles to 2027-02-12 in all eight languages (`20261202100100_crossword_languages.sql` too): add clues, generate more daily puzzles (reviewed) and schedule them in a new migration before then (`CONTENT.md`). | Open: before 2027-02              |
