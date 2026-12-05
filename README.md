[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ldj241269779/starlight-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ldj241269779/starlight-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starlight Drift — Echoes of the Veil

A tiny space exploration game, entered in make.fun's **“Make the best space
exploration game”** competition.

The Veil swallowed seven survey sites a generation ago. Pilot the little
survey ship *Pale Moth* out of Lantern Dock, chart all 7 sites, mind your
fuel, and dock back home before the dark minds you instead.

## Play

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open http://localhost:8080 in a desktop browser. No build step, no
network: `game/` is plain static files and everything is drawn and
synthesised in code (canvas art, WebAudio sounds).

- **W / ↑** thrust · **A D / ← →** turn · **S / ↓** brake · **Shift** boost
- **Mouse** aim · **Click / Space** fire blaster
- **E** scan a site (or dock at Lantern Dock) when its ring lights up
- **P** pause · **M** mute

Shoot the grey tumblers for salvage fuel, pick up yellow canisters, and
stay out of the purple Murmuring Nebula — it chews hull.

## Layout

- `game/` — the game itself (`index.html`, `style.css`, `game.js`)
- `screenshots/` — three screenshots of the game, listed in `shots.json`
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library
- `vendor/makefun-game.ts` — the make.fun kit's library, unchanged
- `serve.ts` — a tiny local static server for `game/`

MIT licensed (see `LICENSE`).
