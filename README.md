# Tidewater Vale

An original open-world exploration game for the make.fun "best open world game" bounty.
Cross a 3600x2600 vale on foot or by vale-cart: follow roads between Emberwick Village,
Crossroads Market, Galeheart Windmill, Starfall Observatory, Moonshrine and Saltspire
Lighthouse, talk to five villagers, collect tide crystals, and finish Elder Mara's quest
as day turns to dusk.

## Play
Serve `game/` with any static server and open `index.html`, or run `node serve.ts` if present.
Controls: WASD/arrows move, Shift sprint, E talk, F hop on/off the vale-cart, Enter start, R restart after winning.

## Structure
- `game/src/world.js` — landmarks, NPCs, roads, lake/river, seeded world generation
- `game/src/render.js` — terrain, landmarks, characters, HUD, minimap, day/night
- `game/src/main.js` — game loop, input, quest chain, collecting, discovery
- `main.ts` + `vendor/makefun-game.ts` — make.fun dossier hand-in (kit starter)

![Tidewater Vale](screenshots/2-play.png)
