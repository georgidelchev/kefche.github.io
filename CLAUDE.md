# CLAUDE.md

kefche is a multilingual, mobile-first browser games portal. **`docs/SPEC.md` is the source of truth; follow its Working Agreement (§0).** Phase status, plans and tracked TODOs live in `docs/PROGRESS.md`, and decisions in `docs/DECISIONS.md` (ADRs).

## Commands (run from the repo root)

| Command                                  | What it does                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| `pnpm install`                           | Install. pnpm also downloads the pinned Node.js (`devEngines.runtime`).            |
| `pnpm dev`                               | Astro dev server for `apps/web` at http://localhost:4321 (runs on workerd).        |
| `pnpm lint` / `pnpm lint:fix`            | ESLint over the whole repo, zero warnings allowed.                                 |
| `pnpm typecheck`                         | `astro check` (web) + `tsc` (packages).                                            |
| `pnpm build`                             | Build every package that has a `build` script.                                     |
| `pnpm format` / `pnpm format:check`      | Prettier.                                                                          |
| `pnpm check:contrast`                    | WCAG contrast of every token pair in both themes (`tokens.css`).                   |
| `pnpm i18n:check`                        | All 11 locales match English: keys, ICU, placeholders, no unused, none in English. |
| `node scripts/i18n-check.mjs --same=de`  | List a locale's text still in English (allowlist: `scripts/i18n-same.json`).       |
| `pnpm icons:generate`                    | Rebuild favicon and app icons from `packages/ui/src/brand/marks.ts`.               |
| `pnpm avatars:generate`                  | Rebuild the 24 preset avatars in `apps/web/public/avatars/`.                       |
| `pnpm new:game <id> --kind=race\|turn`   | Scaffold `packages/games/<id>/`; then replace every `TODO(new-game)`.              |
| `pnpm art:generate`                      | Rebuild each game's `assets/thumbnail.svg` and `hero.svg` from `art.mjs`.          |
| `pnpm db:start` / `db:stop` / `db:reset` | Local Supabase (needs Docker).                                                     |
| `pnpm db:types`                          | Regenerate `apps/web/src/lib/supabase/database.gen.ts` (CI checks drift).          |
| `pnpm functions:engines [--fixtures]`    | Bundle the game engines for the Edge Functions (CI checks drift).                  |
| `pnpm functions:push`                    | Bundle the notification wording for `send-push` (CI checks drift).                 |
| `pnpm words:build`                       | Build the word games' lists into `apps/web/public/lexicons/` (CI checks drift).    |
| `pnpm --filter web run cf:deploy`        | Deploy to Cloudflare Workers (CI does this on `main`).                             |
| `pnpm --filter arena dev`                | The arena server locally at http://localhost:8787 (needs `apps/arena/.dev.vars`).  |

**Green before every commit:** `pnpm format:check && pnpm lint && pnpm check:contrast && pnpm i18n:check && pnpm typecheck && pnpm build`. The dev-only component gallery is at `/en/dev/ui/` (and `/ar/dev/ui/` for RTL).

## Layout

- `apps/web`: Astro 7 + React islands, Tailwind 4, `@astrojs/cloudflare` (Workers + static assets). Routes live under `src/pages/[locale]/`. Env vars are validated in `src/lib/env.ts` and documented in `apps/web/.env.example`.
- `apps/arena`: the real-time arena server (Phase 9), a separate Worker (`kefche-arena`) with one Durable Object per arena and a directory per game. It speaks the SDK's arena protocol (`packages/game-sdk/src/arena-protocol.ts`) and runs the games listed in `src/games.ts`; CI deploys it after the site. It also holds the **tables** (Phase 12, ADR-0047): one Durable Object per room's match of a game with hidden information (`src/table.ts`, the games in `src/tables.ts`, `table-protocol.ts` in the SDK), which deal, check moves, play bots and report results, so no browser sees another seat's secrets. A game with secrets gives its engine `view(state, seat)`; renderers and bots only ever get views. A table can also relay what a game streams but never records (Draw & Guess's strokes, `session.relay`), and take typed side actions (`acceptsSide`, ADR-0051). And the **race relays** (Phase 14, ADR-0055, `src/race-relay.ts`): one per room's race, passing racers' small frames (ghosts, garbage lines) to the others, for games with `raceRelay: true` (`context.race.relay`, `createGhosts`). And the **match rooms** (Phase 14, ADR-0056, `src/match-room.ts`): one per room's real-time match (kind `match`), running the games listed in `src/matches.ts` with the same `MatchRunner` the page and `submit-match` use.
- `packages/config`: shared `tsconfig.base.json`, ESLint preset (`eslint-preset.js`) and Prettier preset (`prettier-preset.js`). The root `eslint.config.js` and `prettier.config.js` use them.
- `apps/web/src`:
  - `i18n/`: locale registry, `getT`, negotiation.
  - `features/`:
    - `shell/`: AppShell, nav config, shell client script.
    - `theme/`: switcher and `setTheme`.
    - `i18n/`: language switcher and `rememberLocale`.
    - `account/`: header account state, preference sync, avatar URLs.
    - `auth/`: sign-in, sign-up, onboarding and guest-merge pages.
    - `profile/`: the public profile page, game history and the analysis island.
    - `settings/`: the settings page.
    - `lobby/`: online rooms: the lobby, the Supabase transport (`room:<code>` plus the server-stamped `room-relay:<code>`), matches, races, chat and the public lobby browser (ADR-0020 to ADR-0024), plus rated matchmaking and results (ADR-0026), and inviting friends (`InviteFriends.tsx`, `invite_to_room`).
    - `chat/`: global chat, one room per language (`chat-data.ts`: history, sending, and new messages as Postgres changes so the read policy keeps blocked players apart), plus what every chat shares: the emoji and GIF pickers, `MessageBody` (a GIF and safe links) and `insertText` (ADR-0032).
    - `friends/`: the friends page island, the profile's friend actions (a plain script, since profiles are public and cached), and the Friends · Chat · Messages switch (`SocialNav.astro`).
    - `live/`: the signed-in player's live connection (`live.client.ts`, on every page: their private channel `user:<id>`, passed on as `kefche:live` document events), online status, and the invite toast (`invite-toast.ts`, loaded with the first notification). A page says what its player is doing with `setPresenceContext` (`presence-context.ts`, dependency-free because every page loads it).
    - `notifications/`: the header bell (`bell.ts`, counting from `kefche:unread`), the notifications page, how each type reads and where it leads (`notification-text.ts`, also bundled for push), and push on this device (`push.ts`, with the push-only `public/push-sw.js`).
    - `messages/`: direct messages (`dm-data.ts`: conversations, threads, and the live `dm`, `dm_deleted`, `dm_read` and `typing` events on the player's own channel).
    - `moderation/`: sanction notices (the database refuses a sanctioned player with `muted` or `suspended`, with the sanction's end as the error's `details`), reporting (`report.ts`, `ReportDialog.tsx`; the profile has its own plain-script dialog) and the moderator's mute dialog, shared by every chat.
    - `admin/`: the admin panel (Phase 10, ADR-0041): `AdminPage.astro`, the shell island, and one lazy view per section in `views/` with its data module. Every read and change is a staff-only RPC (`staff_*`), audited. `i18n-report.ts` builds the translation report at build time.
    - `pwa/`: installing the site (ADR-0061): the app colours, and the install prompt.
    - `flags/`: feature flags (ADR-0043): `flags.client.ts` marks what's off on `<html data-flags-off>`, and CSS hides `[data-flag=<key>]`. Mark any new UI for a flagged feature the same way; the database enforces it.
    - `news/`: the home page's news ticker (announcements an admin marked for it).
    - `errors/`
  - `lib/supabase/`: lazy client, config, generated DB types.
  - `components/`: BootScript, Fonts, SeoHead, Logo.
  - `middleware.ts`: security headers on Worker responses.
  - Translations: `apps/web/locales/<locale>/<ns>.json`.
- `supabase/`: `migrations/`, `functions/` (Edge Functions, Deno), `templates/` (auth emails). `public/avatars/` holds the preset avatars (`pnpm avatars:generate`).
- `packages/ui`: design tokens (`src/tokens.css`), the Tailwind theme mapping (`src/theme.css`), typography (`src/typography.css`), components (`src/components/*.tsx`, imported as `@kefche/ui/components/<name>`) and brand marks (`src/brand/marks.ts`).
- `packages/game-sdk`: game SDK. The root entry is isomorphic: engines, PRNG, manifest types, seats, bots, search, timers, and deterministic physics (`physics.ts`: balls and walls, the same bits in every engine, ADR-0054; no `Math.sin`/`cos`/`atan2`/`pow` in engines, use `det-math`). `browser` holds the runtime helpers, including `createTurnSession` and `runTurnGame` for turn-based games (ADR-0018), and for arenas `connectArena`, `createLocalArena` and `createArenaControls` (touch joystick, mouse and keys).
- `packages/lexicons`: the word games' word lists (Phase 13, ADR-0050): sources, licences and blocklists, built by `pnpm words:build` into hashed files under `apps/web/public/lexicons/` (never delete one: old matches replay with them), read with `Lexicon` from `@kefche/game-sdk`. A game whose engine reads lists names them in its manifest (`lexicons`) and reads them with `lexiconOf(lang, name)`; the browser provides them first (`loadLexicons` from `@kefche/lexicons/browser`), and the server from its generated copy (`supabase/functions/_shared/lexicons.gen.ts`, `readyLexicons`). Hindi, Japanese and Chinese have no lists: games of typed words read them with `textOf` (the SDK's `text.ts`) and block words with `@kefche/lexicons/text-blocked` (ADR-0058).
- `packages/games/<id>`: one package per game (template in `packages/games/README.md`; the guide is `docs/ADDING_A_GAME.md`). The player, catalog and turn-game setup and HUD live in `apps/web/src/features/games/`.
- `supabase/`: CLI project (`config.toml`, `migrations/`, `functions/`, `tests/`, `seed.sql`).

## Conventions

- **TypeScript:** strict, with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. No `any`, and `@ts-expect-error`/`@ts-ignore` only with a description. Use type-only imports (`import type`).
- **Isomorphic code:** the base tsconfig has no DOM lib and `types: []`, so engines and the SDK can't touch browser or Node globals. Browser packages add `"dom"` themselves.
- **Imports:** ordered builtin → external → `@kefche/*` → `@/*` → relative → types, alphabetized (`import-x/order`, auto-fixable).
- **Real-time boards:** size them with `calc(100dvh - var(--gk-chrome, 15.5rem))` and give the hint under them the class `gk-hint`; the player shrinks the reserve and hides hints on a phone on its side.
- **Styling:** Tailwind utilities with token colors (`bg-surface`, `text-muted`, `border-border`, `text-brand`). Use logical properties only (`ms-*`, `pe-*`, `start-*`) for RTL. Theme: `<html data-theme="light|dark">`, otherwise the system theme. `@theme inline` does not emit `--color-*` variables, so plain CSS uses the raw tokens (`var(--surface)`).
- **No HTML injection:** `dangerouslySetInnerHTML` and Astro `set:html` are lint errors.
- **Validation:** Zod at every boundary (env, network messages, URL params, storage, forms). Pure functions with injected dependencies, so they stay testable.
- **Env:** only `PUBLIC_*` vars reach the browser. The Supabase key must be a publishable key (`sb_publishable_…`); secret keys never go in client code.
- **Strings:** no hard-coded user-facing text. Pages call `getT(locale)` and use full literal keys, `t("nav:home")`; never build keys dynamically (keep a literal map like `NAV_LABEL_KEYS`). Islands receive translated strings as props. A new key goes into all 11 locale files in the same commit, worded by each language's glossary (`docs/i18n/<locale>.md`: form of address, punctuation, terms). Every `TODO` references an entry in `docs/PROGRESS.md` ("TODO #n").
- **Client bundles:** use `zod/mini` in code that ships to the browser, and full `zod` on the server and at build time. Prefer static Astro markup plus a small `<script>` over a React island unless the component needs Radix or state.
- **Components:** labels are props (no English defaults). Corner close buttons need a `closeLabel`. Pass `dir` to Radix components that use arrow keys.
- **New pages:** wrap them in `AppShell`. A section's real page replaces its coming-soon entry: flip it to `available` in `features/shell/nav.ts`.
- **Database:**
  - **Migrations:** they live in `supabase/migrations/`. Never edit one that's already on `main`; add a new one.
  - **After a schema change:** run `pnpm db:reset && pnpm db:types && pnpm exec supabase db lint --level warning`, and commit the regenerated types.
  - **`private` schema:** internal tables and functions go there; the Data API doesn't expose it.
  - **Public RPCs:** use `security definer` with `set search_path = ''`, check `auth.uid()`, and grant `execute` explicitly (revoke from `public`).
  - **Under `search_path = ''`:** extension types and operators need their schema, as in `nickname operator(extensions.=) x::extensions.citext`.
  - **Error codes:** errors meant for the client carry a stable code as the message (`nickname_taken`), which the app translates.
- **Edge Functions** (`supabase/functions/<name>/index.ts`, Deno 2):
  - **Dependencies:** shared imports live in `supabase/functions/deno.json`, pinned exactly, with `deno.lock` committed. Helpers go in `_shared/`.
  - **Request handling:** verify every token with Supabase Auth, validate input with Zod, return a stable error code, and log details with `log()`.
  - **Checks:** ESLint skips this folder; CI runs `deno lint`, `deno check --frozen` and `deno test --frozen _shared/`. Locally, without Deno: `docker run --rm -v "$PWD/supabase/functions:/fn" -w /fn denoland/deno:2.1.4 sh -c "deno lint && deno check */index.ts && deno test _shared/"`.
- **Server engines:** Edge Functions replay games with every game's engine and manifest, bundled into `supabase/functions/_shared/engines.gen.js` (typed in `engines.ts`). After changing an engine or a manifest, run `pnpm functions:engines`. If the change alters how a game plays, add `--fixtures` and review the new expected results in `engines.fixtures.json` before committing them. A new game needs a fixture policy in `scripts/functions-engines.mjs`. After changing a notification string, a game name or an achievement name, run `pnpm functions:push` (send-push words notifications with the same code and strings).
- **Commits:** Conventional Commits, one small focused commit per step.

## Dependencies

- Pin exact versions (`saveExact`). Check current docs before adding a library and record notable choices as an ADR.
- pnpm refuses versions published less than 24 h ago (`minimumReleaseAge`). Pick the newest version older than that; don't add exclusions.
- Dependency build scripts are denied unless listed under `allowBuilds` in `pnpm-workspace.yaml`. Review a script before allowing it.
- Don't upgrade to TypeScript 7 yet: typescript-eslint and `@astrojs/check` support ≤ 6.0 (ADR-0005).

## Gotchas

- ESLint 10 uses the nearest `eslint.config.*` for each file, so shared presets must not be named `eslint.config.js`.
- `pnpm -r <script>` fails when a package lacks the script; root scripts use `--if-present`.
- Type-aware ESLint finds each file's nearest file named `tsconfig.json`. A folder with different compiler options needs its own `tsconfig.json`, like `packages/game-sdk/src/browser/`, which adds DOM types. After adding or moving one, delete `.eslintcache`.
- Restart `pnpm dev` after `pnpm install` adds packages. A dev server that keeps running re-bundles dependencies mid-session and can end up with two copies of React. Pages then render blank, and the log shows "Cannot read properties of null (reading 'useState')" or a missing `.vite/deps_ssr` file. To fix it, stop the server, delete `apps/web/node_modules/.vite` and start `pnpm dev` again. To keep it from coming back, every package that a server-rendered island imports belongs in `vite.ssr.optimizeDeps.include` in `apps/web/astro.config.ts` (for `@kefche/ui`'s own dependencies, use `"@kefche/ui > pkg"`). Builds and `astro check` use their own cache (`node_modules/.vite-build`), so `pnpm build` and `pnpm typecheck` can run beside `pnpm dev`. After editing `astro.config.ts`, though, restart `pnpm dev` from a clean `.vite`: its automatic restart can leave pages asking for files that no longer exist.
- Stopping a background `pnpm dev` can leave Astro's dev server running ("Another astro dev server is already running"), and a stopped `preview` can leave `workerd` holding `dist/` (build fails with EPERM). Run `pnpm --filter web exec astro dev stop`, and stop the leftover `node`/`workerd` processes.
- Supabase query builders are lazy: `void supabase.rpc(...)` never sends anything. Await it, or use `send(query)` from `@/lib/supabase/client` for fire-and-forget calls.
- Never run `pnpm deploy`, which is a built-in pnpm command. Use `pnpm --filter web run cf:deploy`.
- `public/_headers` applies only to static assets. `src/middleware.ts` copies its `/*` headers onto Worker-rendered responses, so edit only `_headers`.
- Never add an Astro `redirects` entry for a dynamic path: Cloudflare applies `_redirects` before the Worker runs.
- Astro 7 compiles with stricter HTML rules: no unclosed tags, no invalid nesting. Its `compressHTML: "jsx"` default drops whitespace between text and inline elements, so write `{" "}` where a space matters.
- In `.astro` files, pass icons to React components as named slots (`<Inbox slot="icon" />`), not as JSX props.
- Windows PowerShell 5.1: pass multi-line commit messages with `git commit -F <file>`, because here-strings with quotes get mangled. `Add-Content` writes CRLF; prefer editor tools.
