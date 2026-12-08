# Dockside Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sore-gustian/makefun-best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sore-gustian/makefun-best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A six-a-side soccer game for the desktop browser, built for make.fun's
"Make the best soccer game" bounty ([the bounty page on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600)). Harbour Athletic (teal) take on Ember
Works (orange) on a harbour pitch where the walls are in play: three minutes
on the clock, and if the scores are level at the whistle, the next goal wins
it.

## Play it

```
node serve.ts          # serves game/ at http://localhost:8080
```

Open the page in desktop Chrome. There is no build step and the game loads
nothing from the network: every file it needs is in `game/`.

- **Move:** WASD or the arrow keys
- **Sprint:** hold Shift — it drains the stamina bar under your player
- **Pass:** J or X, or right-click (aim with the mouse to pick a teammate)
- **Shoot:** hold Space or the left mouse button to charge, release to fire;
  the mouse aims the shot along the goal
- **Switch player:** K or Q
- **Kick off / play again:** Enter or click

You control the Harbour player wearing the gold ring; control switches to the
receiver of a pass and to your closest player when the other side has the
ball. The Ember side is run by the game's AI: it presses the carrier, covers
goal-side, works the ball forward with passes, and its goalkeeper tracks the
ball, dives at shots and parries what it cannot hold.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged.
- `serve.ts` — a small static server for playing locally.
- `game/index.html` — the page.
- `game/src/config.js` — every tuning number, the pitch, the teams.
- `game/src/random.js` — a seeded random generator, so staged scenes replay.
- `game/src/input.js` — keyboard and mouse, read as a plain intent object.
- `game/src/audio.js` — WebAudio sound: boots, whistle, crowd, all synthesized.
- `game/src/world.js` — the match simulation: players, ball, AI and rules.
- `game/src/render.js` — canvas drawing: pitch, players, scoreboard, screens.
- `game/src/shots.js` — the deterministic `?shot=` scenes used for screenshots.
- `game/src/main.js` — boot and the frame loop.
- `screenshots/` — renders of the game taken with its own `?shot=` scenes.
- `shots.json` — the scene list those screenshots were captured from.

MIT licensed — see `LICENSE`.
