# Harbor Lights Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/HaodaSui/soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/HaodaSui/soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A 3v3 street-soccer derby under the harbour floodlights, built for the [make.fun bounty](https://make.fun/bounty/best-soccer-game-20261207-1600) **“Make the best soccer game”**.

## The match

Night falls on Marrow Bay harbour ground, and the Harbor Blues host the
Dockside Reds in a three-minute derby. Pass it around, sprint into space,
shoot rising past the keeper — and mind the clock, because the match ends
at full time.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). No network, no build step.

- **Move** with WASD or the arrow keys. The white ring marks the Blue you control — it switches to the Blue nearest the ball.
- **Shift** sprints and drains stamina (the green bar under your player); ease off to get it back.
- **Space** shoots at the Reds' goal; a rising shot beats a keeper who stays on his line.
- **X or a click** passes — a click passes toward the teammate nearest where you clicked.
- **Tackle** by running into the ball carrier; the nearest Red presses you the same way.
- A goal brings the crowd to its feet, confetti over the goalmouth, and a kick-off the other way. At 00:00 the whistle goes: press **R** to play it again.

## Layout

- `main.ts` — the hand-in program (Node 22, standard library only): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` — the page.
- `game/src/config.js` — pitch, teams, tuning.
- `game/src/pitch.js` — the floodlit ground: stands, crowd, striped pitch, goals.
- `game/src/ball.js` — the ball: rolling, bouncing, rising shots, goal detection.
- `game/src/teams.js` — the players: control, stamina, tackling, keeper dives, team AI.
- `game/src/world.js` — the match: kick-off, the clock, goals, full time.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — whistle, boot, tackle and crowd, made with WebAudio.
- `game/src/render.js` — scoreboard, clock, banners, title and full-time screens.
- `game/src/shots.js` — the four scripted screenshot scenes, played from a fixed seed.
- `game/src/main.js` — boot and game loop.
- `screenshots/` — four real renders of the game (`?shot=start|play|goal|end`).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE). Original idea, art, sounds and names.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
