# Architecture

Living overview of how kefche is built. The requirements are in [`SPEC.md`](SPEC.md) and the reasons behind each choice are in [`DECISIONS.md`](DECISIONS.md). Sections marked _(Phase N)_ are written when that phase lands.

## System overview

```mermaid
flowchart LR
  B[Browser / PWA] -->|static pages + assets| CF[Cloudflare Worker<br/>static assets]
  B -->|Auth, Postgres via RLS, Realtime, Storage| SB[(Supabase)]
  B -->|privileged actions| EF[Supabase Edge Functions]
  EF --> SB
```

- **Web app** (`apps/web`): Astro 7 pre-renders every SEO page. React islands add interactivity. A Cloudflare Worker serves the static assets, plus on-demand routes once they exist.
- **Backend:** Supabase. The browser uses only the publishable key, and every table is protected by RLS. Privileged work runs in Edge Functions.

## Workspace

| Package             | Purpose                                                       | Runs in                       |
| ------------------- | ------------------------------------------------------------- | ----------------------------- |
| `apps/web`          | Pages, layouts, islands, features                             | Browser, Worker (build: Node) |
| `@kefche/config`    | tsconfig base, ESLint and Prettier presets                    | Tooling                       |
| `@kefche/ui`        | Design tokens, Tailwind theme, shared primitives              | Browser                       |
| `@kefche/game-sdk`  | Game contracts, engines, PRNG, timers, transport, bot harness | Browser, Worker, Vitest, Deno |
| `@kefche/game-<id>` | One game: engine, bots, renderer, i18n, content               | As above (engine) + browser   |

Isomorphism is enforced by the type system: the base tsconfig has no DOM lib and no ambient `@types`, so engine code can't use browser or Node globals.

## Rendering and routing

- Every route is prefixed by locale: `src/pages/[locale]/…`, generated for all 11 locales.
- **Worker-rendered routes:**
  - `/` (`src/pages/index.ts`) negotiates a locale (cookie `kefche_locale` → `Accept-Language` → `en`) and answers 302 with `Vary: Cookie, Accept-Language` and `no-store`.
  - `404` (`src/pages/404.astro`) renders in the URL's language (`/bg/nope` gives Bulgarian), or negotiates like `/` when the path has no locale, and returns a real 404 status.
- Everything else is static. `public/_headers` sets the security headers for static assets. `src/middleware.ts` parses the same file and applies those headers to every Worker-rendered response, so there's a single source of truth.
- Dev-only pages (`/[locale]/dev/ui/`) return no static paths in production builds, so they're never deployed.
- **Public profiles** (`/[locale]/u/[nickname]/`) are Worker-rendered, so shared links get real titles. They read public columns only, redirect other casings to the canonical nickname, and are noindex.
- **Account pages** (`/auth/*`, `/settings/`, `/profile/`) are static and exist only in builds with Supabase settings (ADR-0011).

## Accounts and data (Phase 2)

- **Sessions** live in the browser (supabase-js, PKCE, `localStorage`). The header shows a cached account summary before paint, and supabase-js loads lazily (ADR-0011).
- **Tables:** `profiles` (public) and `user_settings` (owner-only) (ADR-0012). There are also `user_roles` (with an `app_roles` JWT claim), `consent_records`, an append-only `audit_log`, and in the `private` schema `rate_limits`, `reserved_nicknames` and `deletion_requests`. Every table has RLS.
- **Sign-up and onboarding:** a before-user-created hook and `complete_profile()` enforce 13+ and the nickname rules. Only the birth year is stored, and the month is stripped from auth metadata.
- **Guests** upgrade in place; signing in to another account offers `merge-guest`.
- **Avatars:** 24 presets in `public/avatars/`, plus uploads to the public `avatars` bucket at `<user id>/<uuid>.webp`.
- **Theme and language** sync across devices through `user_settings` (`features/account/preferences-sync.ts`).
- **Data rights:** `export-data` returns a JSON download. Deletion waits 7 days, then `pg_cron` → `pg_net` → `purge-accounts` deletes the account (ADR-0013).

## Game platform (Phase 3)

```mermaid
flowchart LR
  G["packages/games/&lt;id&gt;<br/>manifest · engine · renderer · i18n · art"] -->|import.meta.glob + Zod, build time| R[registry.ts]
  R --> P["/games/&lt;id&gt;/ page<br/>catalog · category pages"]
  P -->|Play| L["loaders.ts<br/>lazy chunk per game"]
  L -->|"mount(container, context)"| GP[GamePlayer island]
```

- **SDK** (`packages/game-sdk`, ADR-0016):
  - The root entry is isomorphic: the engine interfaces (`RaceEngine`, `TurnEngine`, `RealtimeEngine`; simultaneous choices are turn engines with several seats to move), the seeded sfc32 `Rng` and `replay()`, plus the manifest types and `defineManifest`.
  - `manifest-schema` holds the Zod schemas, used only at build time.
  - `browser` holds the runtime helpers: the `GameModule` contract, a fixed-step loop, canvas stage, keyboard and swipe input, the stopwatch, haptics, sound and background music (synthesized, ADR-0015) and `runInWorker`.
- **Registry** (`apps/web/src/features/games/registry.ts`): globs every game's manifest, translations and art at build time, validates them, and fails the build on any problem. `loaders.ts` globs each game's `index.ts` lazily, so every game is its own chunk.
- **Pages:**
  - `/[locale]/games/[slug]/` serves both games and categories. A game page has the hero art, Play, how to play and controls, then about, tips and FAQ, with `VideoGame`, `BreadcrumbList` and `FAQPage` JSON-LD.
  - The catalog (`/[locale]/games/`) filters by name with `?q=`, which the header search also uses. Category chips appear only for categories that have games.
- **Player** (`GamePlayer.tsx`): the full-screen island that loads a game on Play and mounts it. It owns the pause menu (Escape, and automatically when the tab is hidden), restart, results, the mute switch, the screen wake lock, the category's background music and the end's win or loss buzz. It gives the game a seed, its translated `ui` strings, settings and namespaced `localStorage`.
- **Games:**
  - 2048 and Sudoku render with React into the DOM, and Snake with Canvas 2D (ADR-0017). Boards stay left-to-right in Arabic.
  - Sudoku generates and grades puzzles in a Web Worker. Easy and medium need singles only, hard needs locked candidates or subsets, and expert needs X-wing or more.
- **Art:** `pnpm art:generate` draws each game's `assets/art.mjs` emblem with `scripts/game-art/kit.mjs` into `thumbnail.svg` and `hero.svg`, and CI fails on stale art.
- **Adding a game:** `pnpm new:game`, then the checklist in [`ADDING_A_GAME.md`](ADDING_A_GAME.md).

## Turn games, bots and timers (Phase 4)

```mermaid
flowchart LR
  S["Setup screen<br/>(player)"] -->|MatchSetup: seats, names, timer| M["game mount()<br/>runTurnGame"]
  M --> TS[createTurnSession]
  TS -->|bot's turn| W["bots.worker.ts<br/>serveBots"]
  W -->|action| TS
  TS -->|view| R[game renderer]
  R -->|person's move: act| TS
  TS -->|turn / finish reports| H["HUD and results<br/>(player)"]
```

- **Contracts** (ADR-0018): `TurnEngine`, `Seat` (person or bot), `Bot`, `searchBestAction` (alpha-beta against a deadline, paranoid for 3+ players) and timers as pure state (`createTimers`, `elapse`, `endTurn`, `expiryRule`), all isomorphic.
- **Runtime:** `createTurnSession` decides whose turn it is and asks the game's long-lived bot worker for bot moves, with a budget per difficulty (150/400/900 ms) and at least 400 ms per bot move. It runs the clocks at 100 ms ticks, applies the expiry rule (random move, pass or loss) and pauses with the player, including when the tab is hidden. It offers undo against bots and reports `turn` and `finish` events. `runTurnGame` wraps it as a game's `mount()`.
- **Player:** game pages of kind `turn` offer Play vs bots and Play on this device. The setup screen (`features/games/turn/`) covers players, a person or bot per seat, and the timer, saved per game and mode. The HUD shows seats with colour and shape, whose turn it is, bots thinking and clocks with a low-time warning (red, tick-tock, buzz). Results sit below the board. Setup and HUD are one lazy chunk (2.3 KB gzip) that only turn games load.
- **Games:** Four in a Row (2–4 players, the board grows), Reversi (move hints, clocks) and Dots and Boxes (2–5 players, extra turns). All render with React. Each piece carries its seat's colour and shape, keyboard play uses roving focus, and moves are announced to screen readers.

## Online play (Phase 5)

```mermaid
flowchart LR
  P["Player's browser"] -->|"RPCs: join, ready, chat, relay…"| DB[(Postgres + RLS)]
  DB -->|"database changes (room, seats)"| P
  DB -->|"room_relay: moves, states, progress"| RR["room-relay:CODE<br/>listen-only"]
  RR --> P
  P <-->|"presence, pings, sync"| RC["room:CODE<br/>members only"]
  H["Host's browser<br/>createTurnSession / checkRace"] -->|"state, standings"| DB
```

- **Transport** (ADR-0020): Supabase Realtime Broadcast and Presence on private `room:<code>` channels, with Realtime Authorization. The SDK's `Transport` contract and Zod-checked envelope keep games unaware of Supabase.
- **Authority** (ADR-0021): the host's browser runs the match and sends full states; messages that change a match go through `room_relay`, which checks the sender and stamps `from`. After 5 s without the host, the seated member who joined first takes over.
- **Rooms** (ADR-0022): `rooms` and `room_members`, read through RLS and written only through rate-limited RPCs. A room is deleted as soon as no player is left, with its chat (ADR-0023) and relayed messages; a `pg_cron` sweep every 30 s catches closed pages.
- **Races** (ADR-0024): one seed and the host's options for everyone, a start on the database's clock, live standings, and finishes checked by replaying the moves on the host.
- **Pages:** `/[locale]/play/<game>/?room=CODE` (also `?new`, `?new=public`, `?quick`), the short link `/r/<CODE>`, and the lobby browser at `/[locale]/play/`.

## Chess and rated games (Phase 6)

```mermaid
flowchart LR
  A["Each player's browser"] -->|"rated_action: own seat,<br/>server's time"| RM[("private.rated_moves")]
  A -->|"at the end: room + seed"| SM["submit-match<br/>(Edge Function)"]
  C["pg_cron, every minute"] -->|"rooms gone"| SM
  RM --> SM
  SM -->|"replay with chess.js,<br/>clocks, Glicko-2"| T[("matches, ratings,<br/>rating_history")]
  T -->|"profile, game page"| A
```

- **Chess** (ADR-0025): the rules are chess.js as a `TurnEngine`. The board is React DOM. Bots and the analysis view run Stockfish 19 lite in workers, loaded only when needed.
- **Rated results** (ADR-0026): the host runs the live game as in casual play. The server keeps its own record of each player's actions and decides the result by replaying it with chess.js. A record that doesn't replay is stored for review.
- **Ratings** (ADR-0027): Glicko-2 per player, game and pool, updated after every game.
- **Matchmaking:** `rated_search` pairs players on the same clock within ±100, widening to ±400 over 30 s, and gives the pair a private rated room. Both browsers count down to the same moment on the database's clock.
- **Pages:** each finished game has a page, `/[locale]/matches/<id>/`, with its PGN and the analysis, and profiles show ratings and recent games. Both are rendered in the Worker. Reads go through `player_history` and `match_record`, which run as the caller.

### Realtime message budget (SPEC §10.9)

Measured in step 11 on local Supabase with two browsers, counting every websocket frame except heartbeats and replies, per minute for the whole room:

| Room                                 | Messages a minute | What they are                                      |
| ------------------------------------ | ----------------: | -------------------------------------------------- |
| Idle lobby                           |                40 | Latency probes (every 10 s), heartbeat changes     |
| Four in a Row, about 36 moves a min  |               128 | A move and the new state per move, to every member |
| 2048 race, both pressing 3× a second |                84 | Progress only when a score or progress changes     |
| Snake race                           |                24 | Mostly when a snake eats                           |

- Relayed messages reach every member, the sender included, so a room of N players costs about N times as much per message.
- The free plan's 2 million messages a month allow about 260 hours of two-player turn games, or about 830 hours of idle lobbies.

## Stats, XP and leaderboards (Phase 7)

```mermaid
flowchart LR
  B["Account's browser"] -->|"start_play: seed"| P[("private.plays")]
  B -->|"at the end: the action log"| SM["submit-match<br/>(Edge Function)"]
  P --> SM
  SM -->|"replay with the game's engine"| V{"holds up?"}
  V -->|"no"| R[("matches: review")]
  V -->|"yes"| C["count_result: stats, XP,<br/>streak · achievements · boards"]
  C --> B
```

- **The engines on the server** (ADR-0028): `pnpm functions:engines` bundles every game's engine and manifest for Deno (`_shared/engines.gen.js`), so the server replays with the browser's own code.
- **Results** (ADR-0029): an account's game starts on a play the server issued (`start_play`) and ends with its action log sent to `submit-match`. The server replays the log on the play's seed and checks the times and speed. A result that doesn't hold up is stored for review and counts for nothing. Guests' games stay on their device.
- **Counting** (ADR-0030): `private.count_result` updates `player_game_stats`, awards XP (capped per game per day) and the play streak, in SQL, so the scheduled decisions of online matches count the same way. `submit-match` then unlocks achievement tiers from the stats, puts a game played alone on its boards, and answers with the rewards (`match_rewards`) the results screen shows.
- **Leaderboards** (ADR-0031): one row per player, board and period (`all`, `week:<Monday>`, `day:<date>`), filtered when read, with the viewer's own place.
- **The daily challenge:** one seed a day for everyone, rotating through the games played alone. It's made when first asked for, played on its own play, and has its own board.
- **Pages:** the profile shows stats, the rating charts, the level and achievements; `/[locale]/leaderboards/` and each game page show boards; the home page has the daily challenge; settings has the avatar frames. One results screen (`GameResults`) ends every game in every mode.

## Social, chat and moderation (Phase 8)

```mermaid
flowchart LR
  T["Signed-in tab"] -->|"RPCs: report_presence, send_*,<br/>add_friend, block_user, report…"| DB[(Postgres + RLS<br/>filter · limits · sanctions · blocks)]
  DB -->|"realtime.send: notifications, DMs,<br/>typing, seen, friends' status"| U["user:ID<br/>its player only"]
  DB -->|"Postgres changes, checked<br/>per reader; removals by id"| C["chat:LOCALE · room-chat:ROOM"]
  U --> T
  C --> T
  DB -->|"pg_net: new notification"| SP["send-push<br/>(Edge Function)"]
  SP -->|"encrypted, VAPID-signed"| PS["Browsers' push services"]
```

- **Live connection and status** (ADR-0033): one connection per signed-in tab, on its player's private channel `user:<id>`, which only the database writes. Tabs report what they're doing; the database works out each player's status, tells their friends, and answers `presence_of` for everyone else allowed. A tab hidden for 5 minutes disconnects.
- **Chat** (ADR-0034): global chat and DMs in `public.messages`, lobby and in-game chat in `room_messages`, all written through RPCs. Global and lobby chat arrive as Postgres changes, checked against the read policy for each reader; DMs as broadcasts to the two players' channels.
- **Moderation** (ADR-0035, ADR-0040): rate limits, slow mode, sanctions, reports (hidden at three accounts) and blocks are enforced in SQL. Staff actions go to `audit_log`, through the admin panel (Phase 10).
- **Notifications and push** (ADR-0036): rows in `notifications`, worded by the app in the reader's language and sent live on `user:<id>`. A trigger asks `send-push` for the ones a player wants as a push; it words them with the same code (`pnpm functions:push`). Email has preferences and an outbox for Phase 21.
- **Emoji and GIFs** (ADR-0032): a self-hosted Emojibase, and GIPHY through the `giphy` function, behind `PUBLIC_GIFS`.
- **Pages:** `/[locale]/friends/`, `/[locale]/chat/`, `/[locale]/messages/` and `/[locale]/notifications/` (accounts builds, noindex), the community guidelines, the profile's friend actions, the bell, and settings' privacy and notification sections.

### Realtime message budget (Phase 8)

Measured in step 13 on local Supabase: five accounts, A with four friends, each listening as the site does. The counts are messages received. Supabase also bills each broadcast once as sent, and the database broadcasts once per player's channel, so a status change to 4 friends bills 8 and a DM 4. A Postgres change bills only what's received.

| Action                                                           | Received | What they are                                           |
| ---------------------------------------------------------------- | -------: | ------------------------------------------------------- |
| A's status changes (comes online, opens a lobby, closes the tab) |        4 | One per friend                                          |
| A's minute heartbeat, no change                                  |        0 |                                                         |
| An invite, a friend request, any notification                    |        1 | To its player                                           |
| A DM                                                             |        2 | To both players (the first unread one also notifies: 3) |
| Typing, "seen"                                                   |        1 | To the other player                                     |
| Deleting a DM                                                    |        2 | To both players                                         |
| A global chat message, 5 in the room                             |        5 | One per reader, the sender included                     |
| Deleting it                                                      |        5 | One per reader                                          |
| A lobby chat message, 3 in the room                              |        3 | One per reader, the sender included                     |
| Removing a friend                                                |        0 |                                                         |

- **Global chat dominates:** each message costs one per reader. A room of 50 readers with a message every 10 s costs about 18,000 an hour, so 4 such hours a day use about 2.2 million a month, past the free plan's 2 million. Slow mode is the lever; the Pro plan includes 5 million.
- **Everything else is small:** a player with 20 friends online who changes status 10 times an hour bills about 400 an hour, and 100 DMs about 400.
- **Connections, not messages, may bind first:** every open, visible, signed-in tab holds one of the free plan's 200 concurrent connections.

## Real-time arenas (Phase 9)

Arenas run on their own Worker, `kefche-arena`, with one Durable Object per arena (ADR-0037). The netcode is ADR-0038, the rendering ADR-0039. Supabase Realtime carries none of it: Supabase only checks who's joining (`arena_entry`) and records lives (`submit-match`).

```mermaid
flowchart LR
  P["Page<br/>(PixiJS, prediction)"] -->|"which arena?"| D["Directory<br/>one per game"]
  P <-->|"WebSocket: inputs up,<br/>snapshots down at 15 Hz"| A["Arena<br/>Durable Object, 30 Hz"]
  A -->|"arena_entry<br/>(the player's token)"| SB[(Supabase)]
  A -->|"lives, with ARENA_SECRET"| SM["submit-match"]
  P -->|"a solo life's inputs"| SM
  SM --> SB
```

- **The solo arena** is the same `ArenaHost` stepped in the page, against bots. For an account, each life runs on a seed the server issued, and `submit-match` replays it (Phase 9 step 9c).

### Arena cost (SPEC §10.9)

Measured in step 12 on the local arena Worker: 15 people in one arena, 14 from Node through the SDK's `connectArena` steering like people, and one Chrome on a phone profile. Frames were counted at the players' sockets over 2 minutes. Prices are Cloudflare's [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) as of 2026-11-05.

| Per full arena (15 players), an hour | Measured                                           | What it bills                                                                   |
| ------------------------------------ | -------------------------------------------------- | ------------------------------------------------------------------------------- |
| Messages from players                | 9.7 a second each: 524,000                         | 1 request per 20: **about 26,200 requests**                                     |
| Joins                                | 1 WebSocket and 1 directory request each           | A few dozen requests                                                            |
| Messages to players                  | 15.5 a second each, 1.25 KB/s each: 68 MB          | Free (sending isn't billed)                                                     |
| Duration                             | Awake all hour (the loop runs at 30 Hz)            | 3,600 s × 128 MB: **461 GB-s**                                                  |
| Supabase                             | `arena_entry` per join; lives reported as they end | A database call per join, a `submit-match` call per batch of lives; no Realtime |

- **Workers Free** (100,000 requests and 13,000 GB-s a day): requests run out first, after **about 3.8 full-arena hours a day**. Duration alone would allow about 28. Smaller arenas cost in proportion to their people: bots cost no messages.
- **Workers Paid** ($5/month: 1 million requests and 400,000 GB-s a month): about 38 full-arena hours a month included, then about **$0.004 for requests and $0.006 for duration per arena-hour**.
- **Inputs are the lever:** a player sends an input whenever their heading changes, at most 10 a second, plus a ping every 2 s. A cap of 6 a second would bill about 17,500 an hour (about 5.7 hours a day on Workers Free), at the price of larger corrections (ADR-0038).
- **A player's data:** about 4.5 MB down and 0.2 MB up per hour of play.
- **Past the limit** arenas refuse until 00:00 UTC and the game offers the solo arena, which costs nothing.
- **What step 1 measured live** (26 ms round trip from Bulgaria, about 17,500 requests an hour) used a stand-in client sending about 6 inputs a second; the real client sends more.

## Admin panel (Phase 10)

`/[locale]/admin/` for moderators and admins (ADR-0041): the dashboard, players, the moderation queue, chat tools, games, leaderboards and integrity, content, the i18n report, feature flags and the audit log.

- **Server-side checks:** every read and change is a staff-only `security definer` RPC or a staff policy, and every change is audited. The page is the same for everyone, and each section's view is a lazy chunk, loaded only for staff.
- **Game settings** (ADR-0042) and **feature flags** (ADR-0043) change without a deploy. Pages apply them after loading, and the server refuses what's off.
- **Active players** (ADR-0044): one row per player per active day, kept 35 days, rolled into id-free daily totals.
- **Results** (ADR-0045): review, annul, remove board places, reset ratings; nothing is replayed.
- **Content:** announcements as notifications (sent by `send-announcements`) and in the home page's news, daily challenge overrides from the rotation, and Words of the Day.
- **The i18n report** is built with the site into a static JSON file.

## The first catalog batch (Phase 11)

19 games, from 8 to 27: 11 board and strategy games and 8 logic puzzles, none with hidden information or randomness on the server.

- **Options for every kind** (ADR-0046): the manifest's `options` form the engine config of races and turn games alike. A turn game's setup sheet and a room offer them, and the server checks them. An option marked `rooms: false` is picked only in the game's own menu (Box Pusher's fixed levels).
- **Rated turn games beyond chess:** Checkers (a pool per variant) and Go 9 × 9. `submit-match` decides them by replaying with the game's own engine (`_shared/turn-rated.ts`), with chess's rules for clocks and refused moves.
- **The board kit** (`@kefche/game-sdk/react`): roving focus over HTML or SVG cells, move feedback, seat colours and shapes, shared HUD styles. Puzzles share `mountPuzzle` and `usePuzzle`: the menu, a clock that follows pause, the log for the replay, best times and the finish.
- **Puzzles the server can replay:** each is made from the seed and config in milliseconds, so the server's replay makes the same one. Generators prove their puzzles with a solver (Minesweeper's fields, Nonogram's lines, Box Pusher's backward search). Where proving takes seconds (Pipe Link's single solution), a script makes a bank in advance (`engine/bank.gen.ts`), and the seed picks and transforms a puzzle from it.
- **The daily challenge** rotates through 11 games.
- **The server bundle** (`_shared/engines.gen.js`) holds every engine and manifest: 300 KB for 27 games (170 KB for 8 before).

## Cards, dice and secrets (Phase 12)

Online play of games with hidden information runs on a **table**: a Durable Object on the arena Worker, one per room's match (ADR-0047).

```mermaid
flowchart LR
  P["Each player's page"] -->|"lobby, seats, chat"| SB[(Supabase)]
  P <-->|"WebSocket: actions up,<br/>each seat's own view down"| T["Table<br/>Durable Object"]
  T -->|"table_entry<br/>(the player's token)"| SB
  T -->|"seed + moves, ARENA_SECRET"| SM["submit-match<br/>(replays, records once)"]
  SM --> SB
```

- **Views:** an engine with secrets gives `view(state, seat)`; renderers and bots get only views, offline too. On one device, a "pass the device" cover hides everything between two people's turns, whenever the next person's view holds a secret, now or after a move that leaves them at the device (a Sea Battle fleet being placed). Games with nothing secret on screen, like War or Backgammon, go straight on.
- **The table** deals from its own seed (its hash published first), checks actions, plays bots and stand-ins, keeps the clocks with one alarm, and sleeps between moves.
- **Simultaneous choices** are turn engines with several seats to move. When who moves would itself be a secret (Mafia's night), everyone alive acts, the Villagers by sleeping.
- **Moves:** the table, rooms and the server's replay take a move only if it's listed by `legalActions`, a side action, or accepted by the engine's `accepts` (a typed word in Associations; ADR-0048). A side action doesn't move a game on, so each seat has 200 a match on a table, which keeps the saved match small.
- **Dice and shuffles** come from the state's Rng, which every view blanks, so the table holds the next roll even in a game with nothing else to hide (Backgammon, Ludo, Conquest).
- **Kits** (`@kefche/game-sdk/react`): an original SVG deck with large indices and a four-colour option, a fanned hand, a table layout and a trick area, and SVG dice. Their names for screen readers are site strings merged into games tagged "cards" or "dice".
- **Content packs** (`packages/games/<id>/content/<locale>.json`, manifest `contentPacks`): a game with words is offered only in its packs' languages (ADR-0049). Elsewhere it has no page and isn't listed; its pages' hreflang and language switcher follow, and an option value can be the default in a language (`defaultIn`), so the pack starts as the page's own. The engine knows the words by number only.

## Words and speed (Phase 13)

Word games judge words against **lists** that are files, not code: the same bytes for the browser, the table and the server's replay (ADR-0050).

```mermaid
flowchart LR
  B["pnpm words:build<br/>(ENABLE, SCOWL, Hunspell<br/>dictionaries, frequency lists,<br/>blocklists)"] --> F["/lexicons/lang-list-hash.kwl<br/>(immutable, never deleted)"]
  B --> G["lexicons.gen.ts<br/>(the server's copy)"]
  F -->|"loadLexicons(lang)"| P["Page: engine"]
  F -->|"loadLexicons(state's lang)"| W["Bot worker"]
  G -->|"readyLexicons(pack)"| T["Table"]
  G -->|readyLexicons| SM["submit-match"]
```

- **Lists:** a minimal automaton per list, named by its SHA-256 and checked on load: every valid word (English 173,528 words, 337 KB; Bulgarian 861,087 forms, 217 KB; six more languages from Hunspell dictionaries since Phase 15, ADR-0057), the common words answers come from (English, 81 KB; the six from subtitle word frequencies), and a blocklist that stays valid as a guess but never becomes an answer, prompt or bot play. An engine reads them with `lexiconOf(lang, name)`, after its page, worker or server has provided them. On a slow connection, English Word Builder's three lists take 3.2 s to load on slow 4G and 11 s on 3G (Bulgarian 1.9 s and 7 s), once: the files are immutable. The game says it's getting the words ready, and offers a retry if they fail.
- **Letters:** each language's alphabet and one way to fold a typed word (NFC, lower case, accents dropped, but a letter written with a mark kept apart: Bulgarian й, German ä ö ü, Spanish ñ; ADR-0057 for each language), shared by engines, bots, the server and the build. Phone keyboards' composition is left alone until a word is complete, and the on-screen keyboards cover QWERTY, QWERTZ, AZERTY, ЙЦУКЕН, the Arabic layout and Bulgarian's phonetic and БДС layouts.
- **Languages:** the 13 word and knowledge games are offered in English and Bulgarian only, like Phase 12's pack games (ADR-0049), so the catalog has 73 games in those two languages and 58 elsewhere. The speed games need no words and are everywhere.
- **Daily puzzles:** Word of the Day and the Mini Crossword have one puzzle a day for each language (UTC), scheduled ahead in the database with an admin override, and a streak per player, game and language (`daily_streaks`). The answer reaches the browser when the day's game starts, so neither has a leaderboard; `submit-match` checks a daily play was that day's puzzle.
- **Speed:** a stimulus is timed from the animation frame that draws it and a press by its own event's timestamp, both on `performance.now()`'s clock; on a CPU slowed six times, Reaction Flash still measured within a frame (11 ms early to 2 ms late). What no person could do is a rule of each engine (a reaction under 100 ms is a guess, taps closer than 50 ms don't count, 20 or more gaps between taps with a spread under 3 ms are a machine), so the server's replay applies it too. Speed boards say their times were measured on each player's own device.
- **Draw & Guess on a table:** guesses are typed side actions (`acceptsSide`) from many seats at once, leaving the drawer's clock alone. The drawer's strokes go through the table's **relay**: passed to the others every 100 ms and kept in memory for the current turn only, never stored or replayed, with the key each relay must carry taken from the state (ADR-0051).

## Physics, ghosts and garbage (Phase 14, Part 1)

Shots that bounce must replay on the server exactly as any browser played them, so the physics is the SDK's own (ADR-0054), not Matter.js: browsers disagree on `Math.sin`, `Math.cos`, `Math.atan2` and `Math.pow` in the last bits, while `+ − × ÷` and `Math.sqrt` agree everywhere.

```mermaid
flowchart LR
  P["Person: angle, power, spin"] --> A["Move (whole units)"]
  A --> E["Engine: physics kit<br/>(balls, walls, det-math)"]
  E --> S["State"]
  A --> R["Renderer: the same roll,<br/>frames recorded, played back"]
  A --> SM["submit-match: the same roll"]
```

- **The kit:** balls (moving circles) and walls (segments with a thickness, and circles), restitution and friction that spins balls, substeps (and a swept move past their cap) so nothing tunnels, sleeping, `castCircle` for aiming lines and bots, and a hook for each game's forces (Bowling's hook, Mini Golf's slopes and sand, Basketball Shots' net). Part 1's ten games end in the same state in Chrome 157, Firefox 134 and WebKit 18.2 as in Node and Deno.
- **Moves are numbers, the engine plays them:** a Bowling throw, a putt or a pool shot is a handful of integers; the engine rolls it, and the renderer rolls the same move again with frames recorded to draw it, queuing moves that arrive while one plays (a bot's). Races step their physics on ticks (Basketball Shots' balls) like Snake's clock.
- **Ghosts and garbage** (ADR-0055): a race in a room can pass small frames between its racers through a `RaceRelay` on the arena server (`/races/<room>/<seed>`): five positions a second for Bird Hop's and Downhill Ski's ghosts, garbage lines between Falling Blocks racers. Nothing is stored. Garbage changes a racer's game, so each racer records the rows they received as their own actions; which rows they got can't be checked, so that option is for rooms only (`solo: false`), and room races never reach the boards.
- **Steering:** keys, a held side of the game, or tilt (`createSteering`), as one level from −2 to 2; only changes of level are recorded, and held input repeats in the engine, so a minute of play is a few dozen choices among the ticks.
- **The daily challenge** rotates through 18 games, Part 1's five single-player races among them.

## Real-time matches and more arenas (Phase 14, Part 2)

Duels, team games, battles, a race and a co-op game share one engine kind, `match` (ADR-0056): fixed seats, a start, an end and placings, stepped at a fixed tick rate with only deterministic arithmetic, so a match replays exactly.

```mermaid
flowchart LR
  subgraph Page
    S["createMatchSession"]
  end
  S -- "against bots, one device" --> R1["MatchRunner in the page<br/>(ticks recorded)"]
  S -- "online: inputs ≤ 10/s" --> M["Match room<br/>(arena Worker, a Durable Object per match)"]
  M -- "snapshots, 30/s" --> S
  R1 --> SM["submit-match:<br/>MatchRunner again"]
  M -- "report" --> SM
```

- **One runner everywhere:** `MatchRunner` steps the world with the people's inputs and each bot thinking every few ticks from an Rng seeded by the match, in the page, in the match room and in `submit-match`'s replay. Bots keep no memory; what they need for a whole match is drawn into the world at the start, so a seat's number never decides anything.
- **Drawing:** the page draws between the snapshots either side of now (`frame()`), 100 ms behind online. Two people on one device each get half the board and their own keys (`createSplitControls`).
- **Sides:** `teamOf` (which may follow an option) gives teams their shared result; a co-op game is one side that wins or loses together.
- **Arenas from Worm Rush's client:** Cell Clash and Turf Painter reuse its mode screen, skins, HUD, touch controls and solo-life recording, with their own rules, wire formats and PixiJS scenes. The server's replay of a solo life (`replayArena`) and the fixtures compare an arena's tick, randomness and every Map in its world, whatever the game names them.
- **A phone on its side:** real-time boards subtract `--gk-chrome` (set on the player's stage: 15.5rem, or 12rem on a short landscape screen, where the seats line is compact and the games' `gk-hint`s give way).

### Match cost (SPEC §10.9)

Measured in step 35 on the local arena Worker with two accounts in Chrome, the test scripts moving all the time. Incoming messages bill 20 to a request, plus one for each WebSocket; sending is free; a match room is awake while its match runs (128 MB).

| A whole match, measured                          | Messages from players | Requests | Duration                    |
| ------------------------------------------------ | --------------------- | -------- | --------------------------- |
| Duel: Paddle Duel to 3, 29 s                     | 37                    | about 4  | 29 s × 128 MB: **3.6 GB-s** |
| Team match: Beach Volleyball 2 + 2 bots, 81 s    | 306                   | about 17 | **10 GB-s**                 |
| Race: Kart Race, two people and three laps, 47 s | 729                   | about 38 | **5.9 GB-s**                |
| At most: a 3-minute duel, both always moving     | 3,600                 | 182      | **22.5 GB-s**               |

- **Workers Free** (100,000 requests and 13,000 GB-s a day): about 550 of the longest, busiest duels a day, both limits running out together; typical matches are well under that (about 2,200 three-lap kart races by duration). Matches share the day with arenas, tables and race relays.
- **Past the limit** the arena Worker refuses connections until 00:00 UTC. A room's match that can't reach it for 15 s stops trying (the game reports `unreachable`) and offers Try again, or leaving the room for the game's page to play bots on the device.
- **Feel** (step 35, Chrome, 1280 px): with eight in a battle, about 1 ms of main-thread work a frame (3 to 5 ms with the CPU 4× slower), no long tasks; Tower Defense, which re-renders its grid of buttons with each snapshot, 2 ms (9 ms at 4×); the arenas 1.4 to 1.6 ms (6 to 7 ms at 4×). From a key to the tank moving on screen: 17 to 51 ms, 41 to 53 ms at 4× slower.

## Internationalization

- **Registry:** `src/i18n/locales.ts` lists every locale with its native name, BCP 47 tag, `dir`, script and OG locale. Routing, fonts, `<html lang dir>`, hreflang and the language switcher all derive from it.
- **Messages:** `apps/web/locales/<locale>/<namespace>.json` (`common`, `nav`, `errors`, `account`, `auth`, `profile`, `settings`), with English as the source. `getT(locale)` returns a cached i18next + ICU instance with **no fallback language**. Keys are always written in full as `"<namespace>:<key>"` and type-checked against the English JSON.
- **Build-time translation:** pages translate during server rendering, and islands receive translated strings as props, so no i18n runtime ships to the browser (ADR-0009).
- **Integrity:** `pnpm i18n:check` (CI) compares every locale with English: namespaces, keys, ICU validity and placeholders. It also fails on unused or undefined keys, found as string literals in the source.
- **Language choice:** the switcher stores an explicit choice in the `kefche_locale` cookie (read by `/` and the 404 page) and in localStorage.
- **RTL:** `dir="rtl"` on `<html>`, with logical properties only. Directional icons mirror with `rtl:-scale-x-100`, and Radix components get `dir` from the page locale. Game boards (Phase 3+) are never mirrored.
- **Fonts:** `components/Fonts.astro` emits only the faces for the page's script. `packages/ui/typography.css` picks the stack with `:lang()` (ADR-0008). The Arabic and Devanagari faces have no fallbacks of their own, so Latin letters and digits on those pages fall through to Inter.

## Styling and theming

- Tokens live in `packages/ui/src/tokens.css` (light on `:root`, dark through the system preference or `[data-theme="dark"]`) and are mapped to Tailwind colors in `packages/ui/src/theme.css` (ADR-0004). `pnpm check:contrast` enforces WCAG ratios for every text/surface pair in both themes, plus the player and category ink-on-fill pairs.
- `components/BootScript.astro` is a tiny inline script that applies the stored theme and side-menu state before first paint (no flash). The theme switcher (`features/theme/ThemeSwitcher.astro`) is a static radio group: its highlight follows `<html data-theme>` in CSS, and `theme.client.ts` saves the choice and keeps every switcher and open tab in sync.
- Components live in `packages/ui/src/components` (ADR-0010). Static ones render to plain HTML; dialog, sheet, tabs and toast need a client island.

## App shell

`src/features/shell/AppShell.astro` wraps every page:

| Width        | Navigation                              | Search, theme and language   |
| ------------ | --------------------------------------- | ---------------------------- |
| < 768 px     | Bottom tab bar                          | Settings panel (gear button) |
| 768–1023 px  | Header links                            | Settings panel               |
| 1024–1279 px | Header links                            | Inline in the header         |
| ≥ 1280 px    | Collapsible side menu (state persisted) | Inline in the header         |

- Nav items come from `src/features/shell/nav.ts`. Items marked `soon` link to a localized, `noindex` coming-soon page (`src/pages/[locale]/[section].astro`). Each phase that ships a section flips its item to `available` and adds the real page.
- `shell.client.ts` (no framework) handles `<details data-popover>` (Escape, outside click), remembering the language choice, and the side-menu toggle.
- Every page has a skip link, landmarks, `aria-current` on the active section, safe-area insets on all edges, and touch targets of at least 44 px.

## Brand assets

The marks' geometry lives once in `packages/ui/src/brand/marks.ts`. `components/Logo.astro` renders it with theme tokens, and `pnpm icons:generate` (sharp) rebuilds `favicon.svg`, `favicon.ico`, the Apple touch icon and the 192/512/maskable app icons in `apps/web/public/`.

## Performance baseline (Phase 1)

Measured on the production build:

- JS on content pages is about 4 KB gzip (budget 120 KB). It was 74 KB while the theme switcher was a React island; Phase 2 made it static, so content pages load no React.
- The home page HTML is about 8 KB gzip.
- Lighthouse mobile scored accessibility 100, best practices 100 and SEO 100 on the home pages. Performance was 82–92 against the uncompressed local preview. Phase 18 owns the final tuning.

## Game pages (Phase 3)

Measured on the production build:

- **JavaScript:** a game page loads 96 KB gzip before Play: React, the player and the shell. Play adds the game's own chunk: 2048 3.8 KB, Snake 5.6 KB, and Sudoku 9.7 KB including its worker.
- **Lighthouse mobile** (production): accessibility, best practices and SEO 100, CLS 0 and TBT 0 ms on every game page and the catalog. Performance is 85–99 between runs, and LCP 2.0–3.3 s on English pages. Arabic pages are slower (LCP about 4 s) because they preload a 277 KB Arabic font.
- **Phase 4:** game pages load 100 KB before Play; the player gained the setup and result logic. A turn match adds 8–9 KB (the game, the turn runtime and the setup/HUD chunk) plus a 2.3 KB bot worker. On a 4× slowed CPU, hard bots answered in 0.90–0.93 s; Four in a Row had one 75 ms main-thread task, and the other two games had none.

## Configuration and environment

Public variables (`PUBLIC_*`) are validated with Zod in `apps/web/src/lib/env.ts` and documented in `apps/web/.env.example`. Secrets never reach client code.

## Delivery pipeline

GitHub Actions `CI` runs format check → lint → contrast → translations → typecheck → build on PRs and on `main`, then deploys with Wrangler: production on `main`, and a per-PR preview alias for each PR. See [`RUNBOOK.md`](RUNBOOK.md).

## Install, audio and haptics (Phase 16)

- **Install** (ADR-0061; no offline mode, ADR-0014): a web app manifest per language (`/<locale>/manifest.webmanifest`, one `id` for all), with shortcuts to the Daily Challenge and Continue Playing, and `theme-color` tags that follow the chosen theme. No service worker. `features/pwa/` offers installing after a second visit or a third game (the browser's own prompt; instructions on iOS), never on a game's page and not for 30 days after "Not now".
- **Settings reach games:** the settings page and every page's account sync keep a copy on the device (`features/settings/play-prefs.ts`, `kefche:play-prefs`): master, music and effects volume, vibration and animations. The players hand games `settings` from it (`gameSettingsFrom`): effects at 0.22 with the default sliders, vibration, reduced motion. The mute switch stays separate and covers everything.
- **Music:** generated loops (`music.ts` in the SDK), a mood per category (`CATEGORY_MOOD`), played by the players while a game is on (`useGameMusic`), at half the effects' level.
- **Haptics:** games buzz through `vibrate(pattern, context.settings.haptics)`; the player buzzes the end for the seats played here unless the game just did (`vibratedWithin`).

## Sections to come

- Consent, analytics and monitoring _(Phase 17)_
