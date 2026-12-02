// Wordfall's board: the well, the falling tiles, the trace, the scoring and
// the flood. It knows nothing about the screen or the keyboard: input hands
// it tile coordinates, and it answers with what happened.
import {
  COLS, ROWS, MIN_WORD, MAX_WORD, FLOOD_EVERY, COMBO_WINDOW, COMBO_STEP, COMBO_MAX,
  WORDS_PER_LEVEL, POPUP_TTL, SHAKE_TTL, LETTER_VALUE, LETTER_WEIGHT,
  letterTier, spawnInterval,
} from './config.js';
import { WORDS } from './words.js';

export const EVENT_CLEAR = 1;
export const EVENT_FLOOD = 2;
export const EVENT_OVER = 4;
export const EVENT_INVALID = 8;

/** Every prefix of every playable word, for the autopilot's word search. */
let PREFIXES = null;
function prefixes() {
  if (PREFIXES) return PREFIXES;
  PREFIXES = new Set();
  for (const word of WORDS) {
    for (let i = 1; i < word.length; i += 1) PREFIXES.add(word.slice(0, i));
  }
  return PREFIXES;
}

function adjacent(a, b) {
  return Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1 && !(a.r === b.r && a.c === b.c);
}

export function createWorld(random) {
  let nextId = 1;
  const state = {
    grid: [],
    trace: [],
    clickMode: false,
    score: 0,
    best: 0,
    level: 1,
    combo: 0,
    comboTime: 0,
    wordsCleared: 0,
    floodIn: FLOOD_EVERY,
    lastWords: [],
    bestWord: '',
    bestWordScore: 0,
    pops: [],
    popups: [],
    shake: 0,
    invalidWord: '',
    over: false,
    overReason: '',
    spawnTimer: 1.2,
    time: 0,
  };

  function newTile(letter) {
    return {
      id: nextId += 1,
      letter,
      value: LETTER_VALUE[letter] ?? 1,
      tier: letterTier(letter),
      row: 0,
      y: -1,
      born: state.time,
    };
  }

  function columnHeight(c) {
    let n = 0;
    for (let r = 0; r < ROWS; r += 1) if (state.grid[r][c]) n += 1;
    return n;
  }

  /** The lowest empty row of a column (tiles rest on the bottom); -1 when full. */
  function landingRow(c) {
    for (let r = ROWS - 1; r >= 0; r -= 1) if (!state.grid[r][c]) return r;
    return -1;
  }

  function endGame(reason) {
    if (state.over) return EVENT_OVER;
    state.over = true;
    state.overReason = reason;
    state.trace = [];
    return EVENT_OVER;
  }

  /** One tile falls into a column; a full column ends the game. */
  function spawnTile() {
    const heights = [];
    for (let c = 0; c < COLS; c += 1) heights.push(columnHeight(c));
    const least = Math.min(...heights);
    const candidates = [];
    for (let c = 0; c < COLS; c += 1) if (heights[c] <= least + 1) candidates.push(c);
    const col = random.pick(candidates);
    const row = landingRow(col);
    if (row < 0) return endGame('The well filled to the top.');
    const tile = newTile(random.weighted(LETTER_WEIGHT));
    tile.row = row;
    state.grid[row][col] = tile;
    return 0;
  }

  /** Every few cleared words a new row floods in from the top: one fresh
   * tile lands on top of each column's stack. A column that is already
   * full has nowhere for its tile to go, and the well is lost. */
  function flood() {
    for (let c = 0; c < COLS; c += 1) {
      const row = landingRow(c);
      if (row < 0) return endGame('The flood pushed the well over the top.');
      const tile = newTile(random.weighted(LETTER_WEIGHT));
      tile.row = row;
      state.grid[row][c] = tile;
    }
    state.floodIn = FLOOD_EVERY;
    return EVENT_FLOOD;
  }

  /** Drop every column's tiles down to fill the gaps a clear left behind. */
  function settle() {
    for (let c = 0; c < COLS; c += 1) {
      let write = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r -= 1) {
        const tile = state.grid[r][c];
        if (!tile) continue;
        state.grid[r][c] = null;
        state.grid[write][c] = tile;
        tile.row = write;
        write -= 1;
      }
    }
  }

  function traceWord() {
    return state.trace.map((cell) => state.grid[cell.r][cell.c].letter).join('').toLowerCase();
  }

  function wordPoints(word) {
    let base = 0;
    for (const ch of word.toUpperCase()) base += LETTER_VALUE[ch] ?? 1;
    return Math.round(base * word.length * (1 + COMBO_STEP * (state.combo - 1)));
  }

  function clearTrace(path) {
    for (const cell of path) {
      const tile = state.grid[cell.r][cell.c];
      if (tile) state.pops.push({ r: cell.r, c: cell.c, letter: tile.letter, tier: tile.tier, ttl: 0.5 });
      state.grid[cell.r][cell.c] = null;
    }
    settle();
  }

  const world = {
    state,

    reset() {
      state.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      state.trace = [];
      state.clickMode = false;
      state.score = 0;
      state.level = 1;
      state.combo = 0;
      state.comboTime = 0;
      state.wordsCleared = 0;
      state.floodIn = FLOOD_EVERY;
      state.lastWords = [];
      state.bestWord = '';
      state.bestWordScore = 0;
      state.pops = [];
      state.popups = [];
      state.shake = 0;
      state.invalidWord = '';
      state.over = false;
      state.overReason = '';
      state.spawnTimer = 1.2;
      state.time = 0;
      // The well opens a third full, so there is always a word to find.
      for (let i = 0; i < 18; i += 1) spawnTile();
    },

    /** Advance timers, spawns and tile motion by dt seconds; returns events. */
    step(dt) {
      let events = 0;
      if (state.over) return events;
      state.time += dt;
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer += spawnInterval(state.level);
        events |= spawnTile();
      }
      if (state.comboTime > 0) {
        state.comboTime -= dt;
        if (state.comboTime <= 0) state.combo = 0;
      }
      if (state.shake > 0) state.shake -= dt;
      for (const tile of state.grid.flat()) {
        if (!tile) continue;
        tile.y += (tile.row - tile.y) * Math.min(1, dt * 14);
        if (Math.abs(tile.row - tile.y) < 0.01) tile.y = tile.row;
      }
      for (const pop of state.pops) pop.ttl -= dt;
      state.pops = state.pops.filter((pop) => pop.ttl > 0);
      for (const popup of state.popups) popup.ttl -= dt;
      state.popups = state.popups.filter((popup) => popup.ttl > 0);
      return events;
    },

    tileAt(r, c) {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
      return state.grid[r][c];
    },

    inTrace(r, c) {
      return state.trace.some((cell) => cell.r === r && cell.c === c);
    },

    startTrace(r, c) {
      if (state.over || !state.grid[r][c]) return false;
      state.trace = [{ r, c }];
      return true;
    },

    /** Extend the trace to an adjacent tile, or step back onto the tile before
     * the last one. Returns 'extend', 'backtrack' or 'ignore'. */
    extendTrace(r, c) {
      if (state.over || state.trace.length === 0) return 'ignore';
      const last = state.trace[state.trace.length - 1];
      if (r === last.r && c === last.c) return 'ignore';
      const before = state.trace[state.trace.length - 2];
      if (before && r === before.r && c === before.c) {
        state.trace.pop();
        return 'backtrack';
      }
      if (!adjacent(last, { r, c }) || this.inTrace(r, c) || !state.grid[r][c]) return 'ignore';
      if (state.trace.length >= MAX_WORD) return 'ignore';
      state.trace.push({ r, c });
      return 'extend';
    },

    cancelTrace() {
      state.trace = [];
      state.clickMode = false;
    },

    currentWord() {
      if (state.trace.length === 0) return '';
      return traceWord();
    },

    /** The points the current trace would score if it were a word (0 if not). */
    previewPoints() {
      const word = this.currentWord();
      if (word.length < MIN_WORD || !WORDS.has(word)) return 0;
      const combo = state.comboTime > 0 ? state.combo + 1 : 1;
      let base = 0;
      for (const ch of word.toUpperCase()) base += LETTER_VALUE[ch] ?? 1;
      return Math.round(base * word.length * (1 + COMBO_STEP * (combo - 1)));
    },

    submitTrace() {
      const path = state.trace;
      if (path.length === 0) return { ok: false, reason: 'empty' };
      const word = traceWord();
      state.trace = [];
      state.clickMode = false;
      if (word.length < MIN_WORD) {
        state.shake = SHAKE_TTL;
        state.invalidWord = word;
        return { ok: false, reason: 'short', word };
      }
      if (!WORDS.has(word)) {
        state.shake = SHAKE_TTL;
        state.invalidWord = word;
        return { ok: false, reason: 'not-word', word };
      }
      state.combo = state.comboTime > 0 ? Math.min(COMBO_MAX, state.combo + 1) : 1;
      state.comboTime = COMBO_WINDOW;
      const points = wordPoints(word);
      state.score += points;
      state.wordsCleared += 1;
      state.level = 1 + Math.floor(state.wordsCleared / WORDS_PER_LEVEL);
      if (points > state.bestWordScore) {
        state.bestWordScore = points;
        state.bestWord = word;
      }
      state.lastWords.unshift({ word, points });
      if (state.lastWords.length > 5) state.lastWords.pop();
      state.popups.push({ text: `+${points}`, sub: state.combo > 1 ? `COMBO x${state.combo}` : '', ttl: POPUP_TTL });
      clearTrace(path);
      state.floodIn -= 1;
      let events = EVENT_CLEAR;
      if (state.floodIn <= 0) events |= flood();
      return { ok: true, word, points, events };
    },

    /** The best valid word on the board right now, as a trace path, or null.
     * Depth-first search with prefix pruning, capped by a node budget. */
    findWord() {
      const pre = prefixes();
      const best = { score: -1, path: null };
      let budget = 4000;
      const path = [];
      const seen = new Set();
      const dfs = (r, c, word) => {
        if (budget <= 0) return;
        budget -= 1;
        const key = `${r},${c}`;
        if (seen.has(key)) return;
        seen.add(key);
        path.push({ r, c });
        const next = word + state.grid[r][c].letter.toLowerCase();
        if (next.length >= MIN_WORD && WORDS.has(next)) {
          let base = 0;
          for (const ch of next.toUpperCase()) base += LETTER_VALUE[ch] ?? 1;
          const score = base * next.length;
          if (score > best.score) {
            best.score = score;
            best.path = [...path];
          }
        }
        if (next.length < MAX_WORD && pre.has(next)) {
          for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
              if (!state.grid[nr][nc]) continue;
              dfs(nr, nc, next);
            }
          }
        }
        path.pop();
        seen.delete(key);
      };
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          if (state.grid[r][c]) dfs(r, c, '');
          if (budget <= 0) break;
        }
        if (budget <= 0) break;
      }
      return best.path;
    },
  };
  return world;
}
