[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/xiyiu/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/xiyiu/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Wordfall — trace words, beat the flood

A small, complete, original browser word game. No install, no network:
serve `game/` with any static server and open `game/index.html` in desktop
Chrome (or open the file directly).

## The wordplay

Letter tiles fall into a 6×9 well and stack up, Tetris-style. You **trace a
chain of touching letters** — drag across them, or click them one by one and
press Enter — to spell a real English word (3–8 letters, checked against an
embedded list of 3,500 common words). The word vanishes, the letters above
drop down, and you score by **word length × letter rarity**: a Q or Z is
worth ten times an E. Chain words quickly for a **COMBO multiplier**, and
every 4th word you clear **FLOODS a new row in from the top**, landing a
fresh tile on every column — so the better you play, the faster the well fills. The game ends
when a tile can no longer fit. The tension is the twist: clearing words is
both how you score and how you hasten the flood.

## Controls

- **Drag** across adjacent letters (including diagonals) to trace a word;
  release to spell it. Drag back onto the previous tile to step back.
- **Click** tiles one by one instead (click mode), then press **Enter** or the
  **SPELL IT** button. **Esc** / right-click cancels the trace.
- **Space** starts a game and restarts after game over. **P** pauses.
- Buttons on screen: SPELL IT and PAUSE.

## Scoring

Each letter has a Scrabble-like value (E = 1, Q/Z = 10). A word scores
(sum of its letters) × (its length) × (1 + 0.25 per combo level).
Best word, best score, level and combo are shown live.

## Files

- `game/index.html` — the page; `game/src/` — one file per job:
  `config.js` (tuning), `words.js` (dictionary), `random.js` (seeded RNG),
  `world.js` (board, trace, scoring, flood), `input.js` (pointer/keys),
  `render.js` (canvas painter), `shots.js` (staged screenshots),
  `main.js` (boot and loop).
- `screenshots/` — 1-start (title/how-to), 2-play (mid-game trace),
  3-combo (combo moment), 4-end (game over).
- `main.ts` — hands `game/` and `screenshots/` in and writes `dossier.json`.

## Screenshots

The four screenshots are real renders of this code in headless Chromium at
1280×800, staged deterministically with `?shot=start|play|combo|end&seed=7`
(see `shots.js`); nothing in them is edited or composited.
