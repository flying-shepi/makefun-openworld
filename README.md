[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/flying-shepi/makefun-openworld/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/flying-shepi/makefun-openworld/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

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

## Chapter Two & extras
After the lighthouse ending, Chapter Two begins: light the Starfall star-chart, gather 3 stardust shards, mend the Galeheart windmill sails, and return to Saltspire for a fireworks celebration. Gloom sprites roam the vale — swing with Space/J to disperse them. Collect 6 Vale Codex specimens, unlock achievements, and press Tab for the codex panel. Ambient fireflies, petals, cloud shadows and water sparkle drift across the world.
