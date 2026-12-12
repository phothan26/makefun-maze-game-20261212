# TIDELINE — The Drowned Hedge

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/phothan26/makefun-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/phothan26/makefun-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A maze game where the maze will not sit still. You are the lantern-keeper's
apprentice crossing three living mangrove groves at dusk to light each
tide-beacon before full dark.

Four mechanics rewrite the route while you walk it:

- **The tide rewrites the maze.** At ebb, mudflat shortcuts are walkable and
  the deep channels are dry ditches. At flood the mudflats drown and close,
  but the channels fill and become wadeable routes with a current that
  pushes you. The same grove has two different correct routes — and the run
  timer keeps counting while you wait for the water.
- **Echo ping navigation.** Ring the keeper's hand-bell and an echo rolls
  through the hedge, lighting walls, revealing hidden tide-shells and
  glinting toward the beacon. Each ping burns lantern oil; firefly jars in
  risky dead ends refill it.
- **The hedge is alive.** Vine gates grow shut and wither open on a slow
  cycle, telegraphed by rustling leaves, a warning creak and a
  leaf-countdown. A route you used a minute ago may be grown over.
- **The map fills as you go.** A parchment minimap inks every corridor you
  walk; unexplored grove stays fogged. Plan the flood route on the inked
  map while the mud route drowns.

Mud-crabs patrol the channels and shove wading keepers back to the last dry
bank. Every run is timed and counted — timer, steps, shells, pings, score —
across three groves that get harder for a reason, ending in a dawn screen
with your rank title.

## How to play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts
# then open http://localhost:8080
```

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Space / mouse click | Echo ping (burns lantern oil) |
| Shift | Hurry (drains oil, attracts crabs) |
| E | Light the beacon when beside it |
| P | Pause |
| M | Mute |
| R | Restart the grove |

On-screen buttons handle pause, mute, restart, grove select and the next
grove. Grove 3's beacon needs 3 tide-shells carried to light.

## Structure

Static files under `game/` only — `game/index.html` plus ES modules under
`game/src/`, split by job: config, seeded random, maze generation, tide
cycle, hedge gates, echo ping, crabs, minimap, world rendering, HUD,
audio, input, game state and screenshot staging. No build step, no network
request at runtime, no external library; all art is procedural canvas and
all sound is synthesised WebAudio.

`main.ts` (Node 22+) copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
