# Adding a game

How to add game #4 through #101 and beyond without editing core code (SPEC §9, §20). Adding a game means adding a folder: the registry finds it, checks it at build time and gives it a page, a catalog card and its own lazy chunk. The folder layout is in [`packages/games/README.md`](../packages/games/README.md), and the design reasons are in ADR-0016 (SDK), ADR-0017 (renderers) and ADR-0018 (turn games, bots and timers).

The games built so far are worked examples. Copy from the one closest to yours:

| Game                                                      | Shows                                                                                                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| [`2048`](../packages/games/2048/)                         | A React DOM board, swipe and arrow keys, undo, best score on the device                                                                     |
| [`sudoku`](../packages/games/sudoku/)                     | Generation in a Web Worker, a roving-focus grid, notes and hints, an unfinished game saved and resumed                                      |
| [`snake`](../packages/games/snake/)                       | Canvas 2D with the fixed-step loop and interpolation, a D-pad on touch screens, settings before play                                        |
| [`four-in-a-row`](../packages/games/four-in-a-row/)       | A turn game for 2–4 players: the board grows with players, search bots, column buttons with roving focus                                    |
| [`reversi`](../packages/games/reversi/)                   | Automatic passes, a move-hints toggle, chess-style clocks, a bot with an exact endgame                                                      |
| [`dots-and-boxes`](../packages/games/dots-and-boxes/)     | Extra turns, 2–5 players, rule-based bots with a chain endgame, wide tap areas on thin lines                                                |
| [`checkers`](../packages/games/checkers/)                 | A turn game with options (two variants), rated in one pool per variant (ADR-0046)                                                           |
| [`go`](../packages/games/go/)                             | Monte Carlo bots, a scoring phase both players accept, rated on 9 × 9                                                                       |
| [`hex`](../packages/games/hex/)                           | An SVG board with roving focus, a swap rule option, first tap previews and second tap places                                                |
| [`gomoku`](../packages/games/gomoku/)                     | A line engine and board shared with another game (`five-colors` imports it)                                                                 |
| [`minesweeper`](../packages/games/minesweeper/)           | The puzzle kit, a generator checked by a solver, a marked start for races and the daily challenge                                           |
| [`pipe-link`](../packages/games/pipe-link/)               | A pre-generated bank of puzzles (too slow to make while someone waits), drag to draw                                                        |
| [`box-pusher`](../packages/games/box-pusher/)             | Fixed levels picked in the game's own menu (an option with `rooms: false`) beside fresh ones                                                |
| [`memory-match`](../packages/games/memory-match/)         | A race alone and online, plus a local mode for 2–4 players with bots                                                                        |
| [`war`](../packages/games/war/)                           | The smallest game on a table: hidden piles, a card hidden until both have flipped (`view`)                                                  |
| [`hearts`](../packages/games/hearts/)                     | The card kit (deck, hand, table, trick area), passing cards in secret, the cover on one device                                              |
| [`klondike`](../packages/games/klondike/)                 | Cards in a race game, with a bank of deals a solver proved winnable                                                                         |
| [`backgammon`](../packages/games/backgammon/)             | Dice on a table: nothing hidden but the next roll (the Rng blanked in every view)                                                           |
| [`sea-battle`](../packages/games/sea-battle/)             | Placing as moves: legal actions for unplaced ships, side actions to move them, then Ready                                                   |
| [`rps-tournament`](../packages/games/rps-tournament/)     | Simultaneous secret choices: several seats to move, each choice hidden until its match shows both                                           |
| [`memory-pairs`](../packages/games/memory-pairs/)         | A turn game built on another game's engine, board and bots (`memory-match` exports them)                                                    |
| [`associations`](../packages/games/associations/)         | Typed moves through `accepts` (ADR-0048) and content packs in two languages (ADR-0049)                                                      |
| [`mafia`](../packages/games/mafia/)                       | Secret roles, everyone acting at night so turns give nothing away, a narrator as the story                                                  |
| [`hangman`](../packages/games/hangman/)                   | The word kit: an on-screen keyboard for each language, word lists loaded before the first match (ADR-0050)                                  |
| [`word-of-the-day`](../packages/games/word-of-the-day/)   | A daily puzzle in each language (`dailyPuzzle`, `context.daily`), a streak, a share grid with no spoilers                                   |
| [`word-builder`](../packages/games/word-builder/)         | Bots that search the dictionary in a worker; plays judged against the lists in the browser, on the table and by the server                  |
| [`reaction-flash`](../packages/games/reaction-flash/)     | The speed kit: a stimulus timed from the frame that draws it, false starts as rules, lower scores better                                    |
| [`tap-frenzy`](../packages/games/tap-frenzy/)             | Human limits in the engine (taps too close together, an autoclicker's even gaps), a board measured on the device                            |
| [`draw-guess`](../packages/games/draw-guess/)             | A table that relays what it never records, and typed side actions from many players at once (ADR-0051)                                      |
| [`bird-hop`](../packages/games/bird-hop/)                 | A race on ticks with the other racers drawn as ghosts from the race relay (`raceRelay`, `createGhosts`; ADR-0055)                           |
| [`sky-jumper`](../packages/games/sky-jumper/)             | Steering by keys, a held side or tilt (`createSteering`, `askTilt`), with touch whenever there's no sensor                                  |
| [`falling-blocks`](../packages/games/falling-blocks/)     | Held input as engine state (short logs), and a rooms-only option (`solo: false`) whose garbage comes through the relay                      |
| [`basketball-shots`](../packages/games/basketball-shots/) | The physics kit in a race: a shot is a launch speed, the engine flies it (ADR-0054)                                                         |
| [`bowling`](../packages/games/bowling/)                   | The physics kit in a turn game: each move rolled again in the browser and played back, with moves queued                                    |
| [`mini-golf`](../packages/games/mini-golf/)               | Course data, everyone moving at once, and bots that search with the engine's own physics and a distance map                                 |
| [`billiards`](../packages/games/billiards/)               | A whole table on the kit, placing the cue ball as part of a move, and a view that turns upright on a phone                                  |
| [`paddle-duel`](../packages/games/paddle-duel/)           | A real-time match (`MatchEngine`; ADR-0056): fixed ticks, run in the page or on the arena server, two on one device (`createSplitControls`) |
| [`beach-volley`](../packages/games/beach-volley/)         | Teams in a real-time match (`teamOf`): 1 against 1 or 2 against 2, teammates sharing the result                                             |
| [`tank-battle`](../packages/games/tank-battle/)           | Each for themselves or in teams as an option, and bots that break ties by a grudge drawn per match, not by seat                             |
| [`kart-race`](../packages/games/kart-race/)               | Tracks smoothed into points at load (the same in every engine), items with the same chances for every place, a countdown                    |
| [`tower-defense`](../packages/games/tower-defense/)       | One side for everyone (co-op), each player's own coins, a grid of buttons over a canvas, its panel beside the map on a phone on its side    |
| [`cell-clash`](../packages/games/cell-clash/)             | A drop-in arena on Worm Rush's client (mode screen, skins, HUD, controls) with its own rules, wire format and PixiJS scene                  |
| [`turf-painter`](../packages/games/turf-painter/)         | An arena on a grid: a view sent as rows of runs whose corner moves seldom, so an unchanged row costs a byte                                 |

## Steps

1. **Scaffold.** `pnpm new:game <id> --kind=race|turn [--category=<category>]`, then `pnpm install`.
   - The id is kebab-case and permanent: it's the URL (`/<locale>/games/<id>/`) and the database key. It can't be a category name (the build fails if it is).
   - `realtime` arrived in Phase 9 and `match` in Phase 14, neither with a scaffold yet: copy the closest game of the kind (Worm Rush, Cell Clash or Turf Painter for an arena; a match from the table above). Simultaneous choices are turn games with several seats to move (Phase 12).
2. **Manifest** (`manifest.ts`). Fill in players, modes, controls, renderer, minutes, leaderboards and score validation (SPEC §9.3). Use `modes: ["solo"]` for a game with no opponent. The build validates it with Zod.
   - Achievements: each has an id, an icon, a metric from the player's stats in the game (`played`, `wins`, `bestScore`, `bestTime`, `bestStreak` or `rating`) and goals for bronze, silver and gold. Give each one a name and an ICU description (`{count}`, or `{time}` for a best time) under `achievements.<id>` in every `i18n/<locale>.json`. The server unlocks them after each counted game.
3. **Engine** (`engine/index.ts`). Implement `RaceEngine` or `TurnEngine` from `@kefche/game-sdk` as pure functions.
   - No DOM, no `Date.now()` and no `Math.random()`. The engine's tsconfig has no DOM types, so browser globals don't compile.
   - Randomness comes from `Rng`/`seedRng`, with its state in the game state. Time comes in as actions; Snake's clock is a stream of `tick` actions.
   - Return the same state object for an illegal action. `result()` returns `null` while the game runs.
4. **Renderer** (`renderer/mount.ts` and friends). `index.ts` exports `game: GameModule`, whose `mount(container, context)` returns `pause`, `resume`, `restart(seed)` and `destroy`.
   - The site's player provides the chrome: full screen, Pause/Resume, New game, results, mute and wake lock. Don't build these again.
   - Use `context.t` for every string, `context.storage` for best scores and saved games, and `context.report()` for `start`, `score` and `finish`.
   - Use the SDK helpers from `@kefche/game-sdk/browser`: `createLoop`, `createCanvasStage`, `onDirectionKeys`, `onSwipe`, `createStopwatch`, `runInWorker`, `vibrate`.
   - `destroy()` removes every listener, timer, worker and React root.
   - **React kit** (`@kefche/game-sdk/react`): `useGridFocus` gives a board roving focus and arrow keys (HTML or SVG cells, with a custom `step` for boards that aren't grids), `useTurnFeedback` plays sounds and haptics for each move and the result, `seatStyle` colours a seat, and `KIT_CSS` styles the HUD, chips and buttons.
   - **Puzzles** (kind `race`): `mountPuzzle` and `usePuzzle` give the menu, the clock that follows pause, the log for the server's replay, best times and the finish; a race starts at once on the room's choice. `PuzzleMenu` lists the sizes or difficulties with their best times.
   - **Options** (manifest `options`, any kind): each one's values form the engine config, and the first is the default. A race or a room offers them to its host; a turn game's setup sheet offers them too, and they reach the game as `context.match.config`. Mark an option `rooms: false` when only the game's own menu picks it (rooms then play its first value). The server refuses a game played with settings the manifest doesn't offer.
   - **Speed games** (`speed` in `@kefche/game-sdk` and its React kit; Phase 13):
     - **Timing:** stamp a stimulus with `useStimulus(key)` (the time of the animation frame that draws it), and take presses on a `SpeedPad` (pointerdown, Space or Enter, timed by the event's own timestamp). Put each measured time in its action, read with `measuredMs`, and return it from `actionMs` so the server checks the claimed time.
     - **Human limits are rules** in the engine (`HUMAN`: a reaction under 100 ms is a guess, taps under 50 ms apart don't count), so the server's replay applies them too.
     - **Boards:** a board of times measured on the player's device says `device: true`. A score where lower is better needs a board sorted `"asc"` and the game in `private.lower_scores` (a migration); `pnpm functions:engines` checks the two agree.
     - **Flashes:** no more than three a second (WCAG 2.3.1), and never colour alone for what changes.
   - **Physics** (`physics.ts` in `@kefche/game-sdk`; ADR-0054): balls and walls (segments with a thickness, circles), friction that spins balls, substeps and a swept move so nothing tunnels, sleeping, `castCircle` for aiming lines and bots, and a `ForceHook` for a game's own forces (a hook, slopes, sand, a net). A world is plain data: `cloneWorld` before stepping one that sits in a state. Engines use only + − × ÷, `Math.sqrt`, rounding and det-math (`detSin`, `detCos`, `detAtan2`), never `Math.sin`, `Math.cos`, `Math.atan2`, `Math.pow` or `**`, which differ between browsers. A move is the shot's numbers (angle, power, spin) in whole units, and the engine plays it; a turn game's renderer rolls the same move again (the engine's exported `roll` or `play` with frames recorded) to draw it, queuing moves that arrive while one plays (`store.subscribe`) and letting the person act only once the drawing has caught up.
   - **Ghosts and other racers' frames** (manifest `raceRelay: true`; ADR-0055): a race in a room gets `context.race.relay` (send small JSON frames, listen to the others'), passed through the arena server and never recorded. `createGhosts` draws the others a little behind, between their frames. Anything that changes a racer's game (Falling Blocks' garbage) must also be recorded as that racer's action, so the replay sees it.
   - **Steering** (`createSteering`, `canTilt`, `askTilt`): one level from −2 to 2 from arrow keys, a held side of the board, or the device's tilt. iOS asks permission from a click, and some devices have no sensor, so always offer touch too; record only changes of level, and repeat held input in the engine rather than in the log.
   - **Real-time matches** (kind `match`, Phase 14; ADR-0056): fixed seats, a start, an end and placings, stepped at a fixed tick rate.
     - **Engine** (`MatchEngine`): `createWorld(config, seats, seed)`, `step(world, inputs)` in place, `over`, `placings` (1 is first; seats level or on a team share a place), `snapshot` (small, plain JSON: what every player draws), an input codec, `maxTicks`, and `teamOf` for sides (which may follow an option). Rotations use fixed cosines and sines, never `Math.sin`. A co-op game places everyone first when they win together and second when they lose.
     - **Bots** (`MatchBot`: `thinkEvery` and `steer(world, seat, { rng })`) keep no memory: anything a bot needs for the whole match (a grudge between seats, a lane, a phase) is drawn into the world at the start. Never break ties or time behaviour by seat number; check wins by seat in self-play.
     - **Renderer:** `createMatchSession(context, { engine, bots, config, onFrame })` runs the match in the page or connects to the arena server, and `frame()` gives the snapshots either side of now to draw between; `createSplitControls` gives each of two people on one device half the board and their own keys. Send inputs as they change (the session sends at most ten a second online) and put them through the codec in the page as well, so the replay reads what the page played.
     - **Layout:** size the board with `calc(100dvh - var(--gk-chrome, 15.5rem))` (plus anything extra the game shows above or below it), and give the hint under the board the class `gk-hint`: on a phone on its side the player shrinks `--gk-chrome` and hides hints, so the board grows.
     - **Online:** add the game to `apps/arena/src/matches.ts` and its package to `apps/arena/package.json`.
   - **Options for rooms only:** mark an option `solo: false` when it only makes sense against other people (garbage from other racers). Rooms offer it; a game alone plays its first value, and the server refuses another value from a game played alone.
   - **Generators:** the server replays every game from its seed and config, so making the puzzle must be deterministic and quick (tens of milliseconds). When proving a puzzle takes longer (Pipe Link's solver at 9 × 9), generate a bank in advance with a script (`scripts/<id>-bank.mjs`, into `engine/bank.gen.ts`, which Prettier skips) and let the seed pick and transform one.
5. **Turn-based games and bots.** `--kind=turn` scaffolds a working two-player game, with bots and a worker, to replace piece by piece.
   - **Manifest:** list `modes: ["solo-bots", "hotseat"]`, the bot difficulties and the timer presets. The first preset is the default; per-move presets say what happens on expiry (`random-move`, `pass` or `loss`). The site's setup screen offers them.
   - **Engine:** `currentSeats()` decides who moves next, which covers extra turns, passes and skipped seats.
   - **Bots** (`bots/index.ts`, isomorphic): one `Bot` per difficulty. `searchBestAction` gives alpha-beta search against the bot's deadline; pass it an `evaluate` and, for speed, an `order`. `renderer/bots.worker.ts` calls `serveBots(bots)`.
   - **Renderer:** `mount()` returns `runTurnGame(context, { engine, createBotWorker, allowUndo, render, dispose })`. Read views from the store (`useSyncExternalStore(store.subscribe, store.get)`) and send the person's moves with `session.act(view.humanSeat, action)`. The player draws the HUD (seats, turns, clocks) and the results; the game draws the board, an undo button against bots (`view.canUndo`) and its own announcements, using `context.match.names`.
   - **Pieces:** colour pieces with `var(--player-<seat + 1>)` and draw the seat's shape from `SHAPE_PATHS[seatShape(seat)]`.
   - **Hidden information** (manifest `hiddenInformation: true`; ADR-0047): hands, roles, fleets, or randomness nobody may know ahead (dice, shuffles). Give the engine `view(state, seat)`, the state as `seat` may see it in the same shape (others' secrets and the Rng blanked; `null` for spectators), and `viewAction` for moves others mustn't see. Renderers and bots get only views, so a view must answer `legalActions` for its own seat exactly as the state does. Online these games play on a table on the arena server: register it in `apps/arena/src/tables.ts`, add the package to `apps/arena/package.json`, and run a match with one and two accounts. On one device the player covers the screen between people when the next one's view holds a secret, now or after a move that leaves them at the device.
   - **Simultaneous choices:** list every seat still to choose in `currentSeats` and hide pending choices in views. If who moves would itself give a secret away (roles at night), make everyone act.
   - **Moves that can't be listed** (a typed word): give the engine `accepts(state, seat, action)`, as strict as `applyAction`, and list in `legalActions` only what a clock or a stand-in may choose (ADR-0048). Moves that don't move the game on (moving a placed ship) are side actions; a table allows each seat 200.
   - **Moves from anyone, at any time** (Draw & Guess's guesses; ADR-0051): give the engine `acceptsSide(state, seat, action)` for typed moves that don't wait their turn, leave the clocks alone and needn't have seen the latest move. Give `tables.ts` a `sideActions` budget when 200 a seat won't do.
   - **A relay** (ADR-0051), for what a game streams but never records (Draw & Guess's strokes): give `tables.ts` a `relay` function returning the key the state allows now (the turn), or `null`; the table drops any other. The renderer sends and listens with `session.relay`; a table that sleeps forgets what it relayed.
   - **Cards and dice:** tag the manifest "cards" or "dice" to get the kits' screen-reader strings; use `PlayingCard`, `Hand`, `CardTable`, `TrickArea` and `Die` from `@kefche/game-sdk/react`.
   - **Names in strings:** a player's name may be "You" (or "Du", "Ти"), so write labels ("Takes the trick: {name}"), never "{name} takes the trick" or "{name}'s hand".
   - **Numbers in `ui` strings:** they fill `{placeholders}` but not ICU plurals (only achievements' descriptions and the site's own strings take plurals), so write "Gates missed: {missed}", never "{missed} gates missed".
6. **Sounds, music and haptics.** Map the game's moments to designs in `SOUND_DESIGNS` with `createSoundService(designs, () => context.settings.volume)`, so the player's volume sliders apply. Call `preload()` on mount and `dispose()` on destroy. A new sound goes into the shared palette in `packages/game-sdk/src/browser/synth.ts` (ADR-0015). Buzz with `vibrate(HAPTICS.x, context.settings.haptics)`; the player buzzes a win or a loss at the end by itself, unless the game just did. Background music comes from the category's mood (`CATEGORY_MOOD`), so a game does nothing for it.
7. **Text** (`i18n/<locale>.json`, all 11 locales). Fill in name, tagline, description, about, how to play, controls, tips, FAQ, and the `ui` strings the renderer uses. `pnpm i18n:check` lists every remaining `TODO(new-game)`, and fails on any string left in English in another locale (allowed exceptions: `scripts/i18n-same.json`). Write each language's text for its readers, by its glossary (`docs/i18n/<locale>.md`): the form of address, punctuation, and tips that work in that language. Then run `pnpm functions:push`: push notifications name the game.
   - **Content packs** (words a game plays with; ADR-0049; adding a language to one: `ADDING_A_LANGUAGE.md`, "Games that play in a language"): put them in `content/<locale>.json`, list the locales in the manifest's `contentPacks`, and offer the pack as an option whose values carry `defaultIn`. The game is offered only in those languages; the engine should know the words by number. Record each pack's source and licence in `CREDITS.md`.
     - **Loaded per language** (ADR-0060): when the packs are more than a few kilobytes, keep them out of the engine chunk. The engine declares `CONTENT = contentPacks<Pack, Data>(id, { en: () => import("../content/en.json"), … })` and reads `CONTENT.of(pack)`; `engine/all-content.ts` exports `provideAllContent()` with static imports for the servers (the Edge Functions bundle calls it by itself; an arena table imports it). In the browser, `await CONTENT.load(pack)` before the engine starts: a puzzle's `create`, a turn game's `ready`, and its bot worker.
   - **Word games** (Phase 13): tag the manifest "words" for the kit's strings. Letters and folding come from `@kefche/game-sdk` (`foldWord`, `wordOf`, `lettersOf`), so engines, bots and the server read a word the same way. The React kit has `LetterKeyboard` and `LayoutSwitch` (QWERTY, and Bulgarian's phonetic and БДС layouts), `useTypedKeys` for a physical keyboard, `WordInput` (safe with a phone keyboard's composition, kept in view above it) and `LetterTile`.
   - **Dictionaries** (ADR-0050): name the lists the engine reads in the manifest's `lexicons` (`all`, `common`, `blocked`), and read them with `lexiconOf(lang, name)`. Answers, prompts and bots' plays never come from `blocked`.
     - **In the browser:** a turn game passes `runTurnGame` `ready: () => loadLexicons(config.pack, manifest.lexicons)` and a `waiting` that renders `WordsWaiting` (loading, or failed with a retry); its bot worker calls `serveBots(bots, (state) => loadLexicons(state.config.pack, manifest.lexicons))`, so only the game's language loads. A puzzle loads them itself and says it's loading.
     - **On the server and the table:** `readyLexicons` loads the generated copy. `pnpm words:build` makes the hashed files; never delete one, since old matches replay with it.
   - **Daily puzzles in each language** (Word of the Day, the Mini Crossword): the manifest's `dailyPuzzle` and `context.daily` (today's puzzle, finishing it, the streak in `daily_streaks`), a schedule of days filled well ahead by a migration, an admin override for a coming day, and `submit-match` checking a daily play against that day's puzzle. The owner reviews daily content before its day.
8. **Art** (`assets/art.mjs`). Draw the sticker emblem with the kit in `scripts/game-art/kit.mjs`, then run `pnpm art:generate` and commit both SVGs.
9. **Credits** (`CREDITS.md`). List every third-party asset and content source with its licence, or write "No third-party assets."
10. **Server replay.** The server checks results by replaying them with the game's own engine.
    - Add a fixture policy for the game in `scripts/functions-engines.mjs`: a config, plus a plausible next action for a race game, and for a turn game that isn't played by two, its usual seat count in `turnSeats`.
    - Run `pnpm functions:engines --fixtures` and commit the bundle and `engines.fixtures.json`.
    - The Deno tests fail until every game has a fixture.
    - A real-time match (kind `match`) needs a policy in `matchPolicies`: its config, its seats (`null` for the person, a difficulty for each bot) and the person's input at a tick.
    - A real-time game (kind `realtime`, Phase 9) needs an input policy in `arenaInputs` (the player's input every 10 ticks, from the tick and the world), and its engine module exports `bots` and `arenaHost` (how its arenas fill) beside `engine`. Its fixture is a solo life recorded as the page records one: the input in effect at each tick, as hex (`arena-log.ts` in the SDK; `replayArena` in `_shared/engines.ts`). Its solo lives count through `context.lives` (Worm Rush's `renderer/mount.ts` shows how), judged by `_shared/arena-solo.ts`.
11. **Check it.** Run the green checks from `CLAUDE.md`, then play it in `pnpm dev` (see "Verify" below).

## Checklist

Tick every item before the game ships (SPEC §20). Items marked _(later)_ apply once their phase exists.

**Rules and determinism**

- [ ] Rules complete: legal moves, illegal moves ignored, win, loss, draw and end detection, scoring
- [ ] Pure engine: all randomness from the SDK `Rng`, time only through actions
- [ ] Same seed and actions give the same state (`replay()`); `scoreValidation` matches what Phase 7 can check
- [ ] A fixture in `engines.fixtures.json` (`pnpm functions:engines --fixtures`), replayed by the server's Deno tests
- [ ] Manifest players, modes, timers and controls match what the game supports

**Play**

- [ ] Works with touch (swipe or tap, 44 px targets) and keyboard; swipes don't scroll or zoom the page
- [ ] Pause stops everything (timers, loop, input), including when the tab is hidden; Resume continues
- [ ] `restart(seed)` starts a fresh game; `destroy()` leaves nothing running
- [ ] Results are reported with `context.report({ type: "finish", result })`
- [ ] Best scores and unfinished games use `context.storage` and are validated when read back
- [ ] Bots for each declared difficulty, in a Web Worker within the time budget (150/400/900 ms), and stronger at each level in self-play
- [ ] Bots always take a win and, from medium up, block an immediate loss
- [ ] Hotseat works for every player count; mixed people and bots work; timers expire as the manifest says
- [ ] Hidden information: no view shows another seat's secrets or the Rng (an engine check over many games), the cover comes when it should on one device, and a table match ends and is recorded with one and two accounts
- [ ] Leaderboards and achievements defined in the manifest, with each achievement's name and description in every locale
- [ ] A single-player game joins the daily challenge through a migration that adds it to `private.daily_rotation`, with the settings it is played with that day
- [ ] Words: the lists named in `lexicons`; no answer, prompt or bot play from the blocklist; the same folding in the engine, bots and server
- [ ] Speed: human limits as engine rules, times from the frame that draws a stimulus, `actionMs` for the server's time check
- [ ] Physics: no `Math.sin`, `cos`, `atan2`, `pow` or `**` in the engine; the fixtures end in the same state in Chromium, Firefox and WebKit as in Node and Deno; nothing tunnels through a wall at the fastest shot; every simulation ends (a step cap, sleeping)
- [ ] A real cost of time for a penalty: a result's claimed time can't exceed the time the play took, so a penalty must be time spent (Downhill Ski's hold), not time added
- [ ] Ghosts and garbage through the race relay only in rooms; what changes a racer's game is recorded as their action; an option that needs other people is `solo: false`
- [ ] Bots always have a legal move (with the cue ball in hand, any position the engine allows), checked against random play
- [ ] Real-time matches: bots draw what they need for a match into the world (never keyed to the seat), wins by seat about even in self-play, each difficulty clearly stronger than the one below; a match always ends (`maxTicks`)
- [ ] Real-time games: a new life or player doesn't start somewhere it can lose in the first second (a margin from edges, a moment to look, no hunting the newly arrived)

**Layout and accessibility**

- [ ] Board fits the screen at 360, 768 and 1280 px, in portrait and landscape, with no page scroll; a real-time board sizes with `--gk-chrome` and its hint has `gk-hint`, so a phone on its side (844 × 390) gets a usable board
- [ ] Light and dark themes, colours from tokens (`var(--surface)`, `var(--text)`)
- [ ] Arabic: the page is right-to-left, the board and direction pads stay left-to-right (`direction: ltr` on both)
- [ ] Keyboard: focus visible, every action reachable; screen-reader labels on the board and controls
- [ ] Colour is never the only signal; motion respects `context.settings.reducedMotion`; no more than three flashes a second (something blinking while it can't be hit too, and still with reduced motion)
- [ ] A score table that scrolls sideways on a phone is a focusable region with a label (axe's `scrollable-region-focusable`)
- [ ] Tilt controls have a touch and keyboard alternative, and say so when motion is refused or missing
- [ ] Typed answers work with a phone's keyboard (composition) and the on-screen keyboard, whose keys fit at 360 px
- [ ] axe (WCAG 2.2 AA) clean on the game page and in the open player

**Content and assets**

- [ ] Text in all 11 locales; no hard-coded strings in the renderer
- [ ] SEO content: about, how to play, controls, tips, FAQ (250–600 words per locale; English and Bulgarian now, the rest in Phase 15)
- [ ] The texts make no offline claims (ADR-0014)
- [ ] Card art drawn in `assets/art.mjs` in the sticker style; `pnpm art:generate` run and both SVGs committed (CI fails on stale art)
- [ ] No trademarked names, characters, logos or art (SPEC §19); `CREDITS.md` complete

**Performance**

- [ ] Game code loads only on Play, in its own chunk (check the network tab)
- [ ] 60 fps on a mid-range phone; canvases through `createCanvasStage` (DPR capped at 2)
- [ ] Heavy work (generators, bots, solvers) in a Web Worker
- [ ] Word lists: only the game's language loads, once a page and once a worker, with a loading message and a retry
- [ ] Heavy libraries (PixiJS, Matter.js) only in the game's chunk, with an ADR when first added

## Verify

- **Green checks:** `pnpm format:check && pnpm lint && pnpm check:contrast && pnpm i18n:check && pnpm typecheck && pnpm build`. The build fails on an invalid manifest, missing translations or missing art.
- **Play it:** `pnpm dev`, then open `/en/games/<id>/` and `/ar/games/<id>/`. Play a full game on a phone-sized window with touch emulation, then with the keyboard at desktop width, in both themes.
- **Size:** Play should add only the game's own chunk. Phase 3's games add 4–10 KB gzip on top of the page's 100 KB; a turn match adds 8–9 KB plus its bot worker.
- **Bots:** play a few self-play matches between difficulties, and time the hard bot with the CPU slowed down (DevTools, Performance, 4× slowdown).
