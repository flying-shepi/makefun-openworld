[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/flying-shepi/makefun-openworld/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/flying-shepi/makefun-openworld/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# AURELIA: Tides of Dawn

A hand-built, storybook open-world fable that runs entirely offline in a desktop browser. The beacon on Dawnspire has dimmed and the dawn is late; take up a lantern, cross the meadows, market squares and shores of a 3600 × 2600 isle, wake twelve sleeping sunstones, carry five of them to Keeper Tavian, and light the coast again.

## The four screenshots (and how to see those exact moments)

All four are real 1280 × 720 renders captured from the running game with Playwright (`?shot=` presets select a real state of the same live game; they still animate and accept controls).

| File | Preset URL (relative to `game/`) | What it shows |
| --- | --- | --- |
| `screenshots/1-title.png` | `index.html?shot=title` | Title screen over the golden-hour village, windmill and Larkspur Market |
| `screenshots/2-play.png` | `index.html?shot=play` | Emberwick + Larkspur Market + Galecrest Mill, `phase="gather"`, `crystalsFound=2`, near the Millrace Gleam sunstone |
| `screenshots/3-coast.png` | `index.html?shot=coast` | Dawnspire Lighthouse at dusk, `phase="to_lighthouse"`, `crystalsFound=5`, Keeper Tavian at the door |
| `screenshots/4-map.png` | `index.html?shot=map` | The full "Chart of Aurelia" overlay open (paused game, midday) |

After the fact the browser PNGs only received a conventional 256-colour palette quantization with Pillow (MEDIANCUT, no dither, no resize, no crop) so each is a 1280 × 720 palette PNG of 64–114 KiB. See *Local run and test* below to recapture them.

## Features

- **One seamless island, 3600 × 2600 world units**: Emberwick Village, Larkspur Market, Galecrest Mill, Celestia Observatory, Whispering Shrine and Dawnspire Lighthouse, linked by dirt lanes, stone roads and shore piers—every place named in the world and on the chart.
- **A full quest chain** with live state: Elder Elowen → gather 5 sunstones → Keeper Tavian → return to the Elder → "Dawn Restored" → optional free roam.
- **12 sunstone crystals** (`crystal-01` … `crystal-12`), dormant until the quest is accepted, one per region, one on the lake islet reachable only by boat; any five count.
- **Five named, interactive keepers** with distinct hand-drawn sprites, portraits and state-aware dialogue.
- **The Petrel**, a small sailboat: board at the north-shore pier on Mirror Mere, row only on water, step ashore on any reachable bank or the islet.
- **Living day/night cycle**: about four real minutes per full day; continuous warm dawn → day → golden dusk → aubergine night with lit windows, lanterns, fireflies, stars on the observatory dome and the sweeping lighthouse beam. HUD shows a clock and the current period (Dawn 05–07, Day 07–17, Dusk 17–20, Night 20–05).
- **HUD**: quest card with objective, five beacon pips, twelve-sunstone tracker, clock, region indicator, round minimap with quest/crystal/keeper markers and a north badge, compact control legend, contextual prompts and toasts.
- **"Chart of Aurelia"**: a parchment sea-chart overlay (`M`, `Tab`, `Esc` closes) with the whole island, compass rose, rhumb lines, landmark icons and labels, all twelve numbered sunstones in both "waiting" and "gathered" states, a quest ring, the Petrel, the player marker, a legend and a twelve-name checklist. Time and movement pause while it is open.
- **Title, dialogue, victory and free-roam states** with custom typography; no frameworks, no external fonts, images, audio or network requests.

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` or arrow keys | Walk (normalized diagonals, smooth acceleration, soft collision with water, buildings, trunks, rocks and the world edge) |
| `Shift` (hold) | Sprint (clearly faster; also speeds up rowing) |
| `E` | Talk to the nearest keeper, gather the nearest sunstone, advance/close dialogue; dismisses the victory overlay |
| `Enter` / `Space` | Start from the title; advance dialogue; close the chart; dismiss the victory overlay |
| `F` | Board the Petrel when near it on foot; step ashore when rowing near a reachable bank (refused in open water with a toast) |
| `M` or `Tab` | Open / close the Chart of Aurelia (pauses movement and the clock) |
| `Esc` | Close the chart |
| Mouse | Title button, dialogue "Continue/Close" button, victory "Continue exploring" button, clicking the dialogue backdrop also advances |

`E` prefers whichever interactable (keeper or crystal) is proportionally nearest. On foot next to the moored Petrel both `E` and `F` prompts may be shown.

## Quest walkthrough

1. **Title** → `Enter` or the button starts a new game: `phase="meet_elder"`, `crystalsFound=0`, on foot on Emberwick green at (700, 748), 16:36 in-game. The HUD objective points to Elder Elowen; sunstones are dormant and cannot be gathered (a prompt explains this).
2. **Meet Elder Elowen** at (770, 642) on the green: press `E` near her and read four lines. On closing the last line the quest is accepted: `phase="gather"`, `crystalsActive=true`, objective "Recover sunstone crystals for the beacon — at least 5 are needed." Gather crystals anywhere, in any order, with `E` within 68 units; each unique crystal raises `crystalsFound` by one and cannot be counted twice. The moment the fifth is gathered, `phase="to_lighthouse"` and the objective sends the player to Keeper Tavian.
3. **Keeper Tavian** at (2862, 1908) by Dawnspire Lighthouse. Before five crystals he only gives a hint (no advance). With five or more in `to_lighthouse`, his three lines recognize the sunstones; closing them sets `phase="return"` and the lighthouse beam brightens. The HUD objective becomes "Return to Elder Elowen in Emberwick Village."
4. **Return to Elder Elowen** in `return`: her two lines end with the screen bursting into the **"Dawn Restored"** victory overlay (`phase="victory"`, `victoryOpen=true`) with the sunstone tally, journey time, landmarks visited and keepers met. `Enter`, `E`, a click or the button dismisses it into `phase="free_roam"` (`victoryOpen=false`), leaving the isle open for the remaining sunstones; talking to the Elder again never re-arms the quest or re-opens the overlay.

Other keepers are state-aware and never advance the phase by accident. Presets are the only shortcut: `?shot=play` starts in `gather` with two collected, `?shot=coast` in `to_lighthouse` with five, `?shot=map` in `gather` with three and the chart open. Once a preset has started play, `Enter` does not reset it.

## Keepers

| Keeper | Role | Where (x, y) | What they offer |
| --- | --- | --- | --- |
| Elder Elowen | Village Elder of Emberwick | (770, 642) | Gives the quest, tracks progress, receives the five sunstones at the end |
| Mira | Keeper of Larkspur Market | (1234, 858) | Market news and hints for the Market Lantern and the Millrace Gleam |
| Orin | Astronomer of Celestia | (2438, 566) | Hints for Starlight Crown and explains how to reach the Islet Star with the Petrel |
| Hana | Keeper of the Whispering Shrine | (2504, 1248) | Blessing, hints for Petal Offering and the Eastwood Grove crystal |
| Keeper Tavian | Keeper of Dawnspire Lighthouse | (2862, 1908) | Hint before five crystals; kindles the beacon at five; sends the player back to the Elder |

## The Twelve Sunstones

| # | ID | Name | Region | Coordinates (x, y) | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | `crystal-01` | Hearthglow | Emberwick Village | (632, 728) | Beside the village green and well |
| 2 | `crystal-02` | Market Lantern | Larkspur Market | (1290, 905) | South side of the market square |
| 3 | `crystal-03` | Millrace Gleam | Galecrest Mill | (985, 600) | Meadow between the wheat field and the mill lane |
| 4 | `crystal-04` | Meadow Whisper | Wildflower Meadow | (400, 310) | At the end of the north-west trail |
| 5 | `crystal-05` | Starlight Crown | Celestia Hill | (2470, 400) | Behind the observatory dome |
| 6 | `crystal-06` | Pilgrim's Rest | Old Observatory Road | (1850, 662) | Just south of the road between market and observatory |
| 7 | `crystal-07` | Petal Offering | Whispering Shrine | (2598, 1188) | Between the torii court and the still pool |
| 8 | `crystal-08` | Grove's Secret | Eastwood Grove | (2880, 1080) | Hidden among the eastern blossom woods |
| 9 | `crystal-09` | Reedlight | Mirror Mere Shore | (1040, 1500) | North-west bank of the lake, off the trail |
| 10 | `crystal-10` | Islet Star | Mirror Mere Islet | (1500, 1720) | **Boat only**: land on the islet with the Petrel, then gather on foot; optional for the five |
| 11 | `crystal-11` | Beacon Tear | Dawnspire Headland | (2780, 1800) | On the rocky headland west of the lighthouse |
| 12 | `crystal-12` | Tidepool Spark | Sands of Aurelia | (610, 2136) | On the western beach at the end of the shore trail |

Every crystal except #10 is walkable on foot without crossing deep water or passing through collision; #10 is never required for the quest.

## Landmarks

| Place | Centre (x, y) | Highlights |
| --- | --- | --- |
| Emberwick Village | (700, 660) | Lantern-lit green with well, five cottages, Elder Elowen, Hearthglow |
| Larkspur Market | (1250, 825) | Cobbled plaza, four striped stalls with produce, signs, Mira, Market Lantern |
| Galecrest Mill | (1120, 435) | Rotating four-sail windmill on a golden rise, wheat fields, lavender rows, Millrace Gleam |
| Celestia Observatory | (2380, 520) | Hilltop domed observatory with brass telescope, star motifs, orrery, Orin, Starlight Crown |
| Whispering Shrine | (2545, 1215) | Vermilion torii, small pavilion, four stone lanterns, still pool with lily pads, drifting petals, Hana, Petal Offering |
| Dawnspire Lighthouse | (2915, 1860) | Striped lighthouse on the rocky headland, rotating radiant beam, Keeper Tavian, Beacon Tear |
| Mirror Mere | (1370, 1700) | Large lake (420 × 250 radius), north-shore pier, the Petrel, Islet Star |
| Dawnspire Harbor | (3080, 1820) | Bay, long wooden pier and harbor hut east of the lighthouse |

Natural detail: 288 trees (oak, pine, blossom and willow), 47 rocks, reeds, lily pads, wildflower drifts, wheat and lavender fields, foam lines, piers, signposts, crates and hundreds of collidable props in total.

## Day/night and exploration notes

- A full 24-hour day lasts 240 real seconds (0.1 h/s). New games begin at 16:36 (`16.6 h`) in warm late afternoon; the title backdrop drifts very slowly around golden hour (`17.5 h`).
- Periods: **Dawn** 05:00–06:59, **Day** 07:00–16:59, **Dusk** 17:00–19:59, **Night** 20:00–04:59. The HUD period label and the debug `period` always agree with the hour.
- Lighting blends keyframed multiply/wash tints; windows, street lanterns, stall lamps, the shrine, the observatory dome, crystal halos, the player's lamp, the Petrel's stern lantern and the lighthouse beam brighten as night falls; fireflies drift over the dark meadows and the beam becomes stronger once Tavian kindles the beacon.
- Row the Petrel with `WASD`/arrows: it only moves through navigable lake water (inside Mirror Mere, clear of the islet and never the sea). `F` in open water shows "Too deep to step off — row closer to the bank." Near a reachable bank (within ~86 units) `F` places the walker on the nearest valid land and leaves the boat where it floated. The moored boat is always drawn at its last water position.
- The lake islet is reached by rowing north of it (its north shore is kept clear of rocks). Teleporting on foot into water snaps to the nearest walkable point.

## Technical notes

- **Rendering**: Canvas 2D only. Terrain (banded gouache wash, fields, plazas, roads, piers, foam, flowers, reeds) is pre-rendered once into an offscreen 3600 × 2600 canvas at load; per frame the visible slice is drawn, then y-sorted sprites (houses, stalls, trees, rocks, keepers, crystals, player/boat), a multiply/wash ambient pass, an additive light pass (flat stepped halos), name plates and drifting petals/butterflies/fireflies. HUD, dialogue, chart, title and victory are DOM/CSS over the canvas; the chart base is rasterised at the actual canvas resolution and cached.
- **Fixed logical framing**: the camera is computed against a 1280 × 720 design view and cover-scaled, so 1280 × 720 is pixel-exact 1:1; devicePixelRatio is capped at 2. `dt` is clamped to 0.05 s.
- **Determinism**: world dressing (trees, rocks) uses a seeded mulberry32 PRNG, so every run paints the same island.
- **Collision**: a 10-unit grid (360 × 260) marks water, world-edge margin and all rect/circle obstacles; walkers use a radius-11 circle with axis-separated sliding, the boat tests navigable lake water analytically.
- **No external resources**: no CDN, no fetch, no images, no audio, no web fonts; favicon is an inline `data:` SVG; system fonts only.

### File map (inside `entry/`)

| Path | Purpose |
| --- | --- |
| `game/index.html` | Page shell, all CSS, HUD/dialogue/chart/victory/title DOM, inline favicon, module entry |
| `game/src/main.js` | Boot, keyboard input, animation loop, `?shot=` presets, `window.__aureliaDebug` bridge |
| `game/src/core.js` | Math helpers, seeded PRNG, hour→period mapping, keyframed ambience, formatting |
| `game/src/world.js` | World constants, coast/lake/islet/pool functions, landmarks, keepers, crystals, houses, stalls, fields, roads, trees/rocks generation, collision grid, `canStand`, `nearestWalkable`, `isBoatWater`, `regionAt` |
| `game/src/renderer.js` | Terrain wash + detail painter, every sprite painter (buildings, trees, keepers, player, boat, Petrel, lighthouse, windmill, observatory, shrine, torii…), lighting, particles, labels, dialogue portrait, victory illustration |
| `game/src/map.js` | Island atlas overview, round minimap, and the full "Chart of Aurelia" (base + live markers, legend, checklist) |
| `game/src/ui.js` | HUD sync, quest card/pips/clock, prompts and toasts, dialogue card, chart & victory visibility, minimap host |
| `game/src/game.js` | State machine, dialogue scripts, quest effects, walking/rowing physics, interaction priority, gather/board logic, presets, `getState`/`teleport`/`setTime` |
| `main.ts` | Node 22+ hand-in: copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (default `/output`), then writes `dossier.json` via `buildDossier` |
| `vendor/makefun-game.ts` | The kit's vendor library, byte-for-byte identical to `tools/makefun-kit/vendor-reference/makefun-game.ts` |
| `LICENSE` | MIT license text |
| `.makefun/owner.json` | Project metadata with the owner wallet `4RkqDaP8jMjpSPQrr3Y8ssZojAFoEh5MV4Xs1SeDkvP8` |
| `screenshots/1-title.png` … `4-map.png` | The four 1280 × 720 final renders |

### Debug bridge (`window.__aureliaDebug`)

Available once the page has initialised (`ready: true`): `getState()` returns a fresh plain object with `{ phase, crystalsFound, required, player:{x,y,onFoot}, mounted, vehicle:{x,y}, hour, period, mapOpen, victoryOpen, dialogue:{open,npcId}, npcs:[{id,name,x,y}], crystals:[{id,x,y,collected}] }` plus extra fields `screen`, `region`, `objective`, `crystalsActive`, `interactTarget`. Also `teleport(x,y)` (on foot, snaps to valid walkable land), `setTime(hours)`, `toggleMap()`, `interactTarget()`, `presets`, and read-only QA handles `_renderer`, `_game`, `_mapView`. Normal play never depends on the bridge.

## Local run and test

Everything needed to play is static; serve `entry/game/` over HTTP (ES modules need HTTP, not `file://`):

```powershell
# from the repository root (the folder holding main.ts, game/, screenshots/ ... i.e. submission/entry)
node work/qa/serve.mjs                 # http://127.0.0.1:8123/  (PORT env overrides)
# optional plain Node one-liner, from entry/:
# node -e "const h=require('http'),f=require('fs'),p=require('path');const m={'.html':'text/html','.js':'text/javascript'};h.createServer((q,s)=>{let u=q.url.split('?')[0];if(u==='/')u='/index.html';const k=p.join('game',u);f.readFile(k,(e,b)=>{if(e){s.writeHead(404);s.end();}else{s.writeHead(200,{'Content-Type':m[p.extname(k)]||'application/octet-stream'});s.end(b);}});}).listen(8123);"
```

Open `http://127.0.0.1:8123/` for the title, or `/?shot=title`, `/?shot=play`, `/?shot=coast`, `/?shot=map`.

QA helpers live under `work/qa/` (outside the entry; never shipped inside `entry/`):

- `node work/qa/playthrough.mjs` — real Chromium (Playwright) playthrough in four fresh pages: title → `meet_elder` → dormant crystal check → accept → five crystals → Tavian hint/kindle → Elder → victory → free roam; movement, sprint, normalized diagonals, arrows, lake-edge and world-bound collision; map open/pause/close incl. `Esc` and `Tab`; all five keeper dialogues opened with `E` and closed cleanly; clock/period/brightness checks and live clock advance; boarding, open-water refusal, landing, boat persistence, islet landing and gathering all 12 crystals; preset checks; console/network clean and rendered-text audit. Report: `work/qa/playthrough-report.json` (latest run: 97/97 checks passed, 0 console warnings/errors, 0 external/failed requests).
- `node work/qa/serve.mjs` — tiny static server with proper MIME types.
- `node work/qa/capture.mjs` — recaptures the four 1280 × 720 Playwright screenshots straight to `submission/entry/screenshots/` and then runs `work/qa/quantize.py` (Pillow, 256-colour palette, no resize) on those four files. `--only title,play` and `--no-quantize` are available.
- `work/qa/quantize.py` — the final palette step (MEDIANCUT preferred when comfortably under 262144 bytes, otherwise the smaller of MEDIANCUT/FASTOCTREE), verifies 1280 × 720 and the byte cap.
- Other `probe*.mjs` files are one-off diagnostics used while tuning image size; they are not needed to run or verify the game.

### Packaging (`main.ts`)

From `submission/entry/` (Node 22.18+; tested on Node 24.19):

```powershell
$env:MAKEFUN_OUTPUT_DIR = '..\..\work\main-out'   # or leave unset for /output in the grader container
node main.ts
```

`main.ts` resolves paths from its own file URL, creates the output directory, replaces `game/` and `screenshots/` there with copies of the entry's folders, then calls `buildDossier` with the kit caps `{ text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000 }` and writes `dossier.json`. It imports only `node:fs`, `node:path`, `node:url` and `./vendor/makefun-game.ts`.

## Credits and license

Design, code, art, dialogue and map by the author of this entry, built from scratch in one session for the make.fun open-world game brief. MIT licensed — see `LICENSE` (Copyright (c) 2026 Aurelia: Tides of Dawn contributors). The vendored `vendor/makefun-game.ts` is the competition kit's hand-in library, included unmodified. No third-party art, audio, fonts or services are used.
