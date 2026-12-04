// Wordfall's board: the well, the falling tiles, the trace, the scoring,
// the flood, the BOSS words and the win condition. It knows nothing about
// the screen or the keyboard: input hands it tile coordinates, and it
// answers with what happened.
//
// The game in one sentence: a falling-letter well where you trace touching
// letters to spell real words. The win condition: spell 3 BOSS words. Every
// 10 words you clear, a long BOSS word (8 letters) appears as gold tiles in
// the well; spell it to beat it and pick an upgrade. Spell all 3 and you
// win. If the well fills to the top first, you lose — unless a LIFE saves
// you, clearing the top two rows instead.
import {
  COLS, ROWS, MIN_WORD, MAX_WORD, FLOOD_EVERY, BOSS_EVERY, BOSS_TOTAL,
  COMBO_WINDOW, COMBO_STEP, COMBO_MAX,
  WORDS_PER_LEVEL, POPUP_TTL, SHAKE_TTL, LETTER_VALUE, LETTER_WEIGHT,
  letterTier, spawnInterval,
} from './config.js';
import { WORDS } from './words.js';
import { bossWordFor, bossPathCells } from './boss.js';
import { upgradeById } from './upgrades.js';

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
    won: false,
    bossesBeaten: 0,
    boss: { active: false, word: '', path: [] },
    upgradePending: false,
    lives: 0,
    slowFactor: 1,
    scoreMult: 1,
    spawnTimer: 1.2,
    time: 0,
  };

  function newTile(letter) {
    return {
      id: nextId += 1,
      letter,
      value: LETTER_VALUE[letter] ?? 1,
      tier: letterTier(letter),
      boss: false,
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

  /** Spend a LIFE to survive a filled well: the top two rows clear instead
   * of losing. Returns true when a life was spent, false when there is none. */
  function useLife() {
    if (state.lives <= 0) return false;
    state.lives -= 1;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < COLS; c += 1) state.grid[r][c] = null;
    }
    settle();
    state.popups.push({ text: 'LIFE SAVED YOU!', sub: '', ttl: POPUP_TTL });
    return true;
  }

  /** One tile falls into a column; a full column ends the game (or a LIFE). */
  function spawnTile() {
    const heights = [];
    for (let c = 0; c < COLS; c += 1) heights.push(columnHeight(c));
    const least = Math.min(...heights);
    const candidates = [];
    for (let c = 0; c < COLS; c += 1) if (heights[c] <= least + 1) candidates.push(c);
    const col = random.pick(candidates);
    let row = landingRow(col);
    if (row < 0) {
      if (!useLife()) return endGame('The well filled to the top.');
      row = landingRow(col);
      if (row < 0) return endGame('The well filled to the top.');
    }
    const tile = newTile(random.weighted(LETTER_WEIGHT));
    tile.row = row;
    state.grid[row][col] = tile;
    return 0;
  }

  /** Every few cleared words a new row floods in from the top: one fresh
   * tile lands on top of each column's stack. A column that is already
   * full has nowhere for its tile to go, and the well is lost (or a LIFE). */
  function flood() {
    for (let c = 0; c < COLS; c += 1) {
      if (landingRow(c) < 0) {
        if (!useLife()) return endGame('The flood pushed the well over the top.');
        break;
      }
    }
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
    return Math.round(base * word.length * (1 + COMBO_STEP * (state.combo - 1)) * state.scoreMult);
  }

  function clearTrace(path) {
    for (const cell of path) {
      const tile = state.grid[cell.r][cell.c];
      if (tile) state.pops.push({ r: cell.r, c: cell.c, letter: tile.letter, tier: tile.tier, ttl: 0.5 });
      state.grid[cell.r][cell.c] = null;
    }
    settle();
  }

  /** Seed the next BOSS word into the well as gold tiles on the snake path.
   * Replaces the letters of the tiles already there (or places a tile where
   * the well is empty), so seeding never adds height and can never end the
   * game by itself. */
  function activateBoss() {
    const word = bossWordFor(state.bossesBeaten);
    const path = bossPathCells();
    for (let i = 0; i < path.length; i += 1) {
      const { r, c } = path[i];
      let tile = state.grid[r][c];
      if (!tile) {
        tile = newTile(word[i]);
        tile.row = r;
        tile.y = r;
        state.grid[r][c] = tile;
      }
      tile.letter = word[i];
      tile.value = LETTER_VALUE[word[i]] ?? 1;
      tile.tier = letterTier(word[i]);
      tile.boss = true;
    }
    state.boss = { active: true, word, path };
    state.popups.push({ text: `BOSS WORD: ${word}`, sub: 'spell it to win an upgrade!', ttl: POPUP_TTL });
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
      state.won = false;
      state.bossesBeaten = 0;
      state.boss = { active: false, word: '', path: [] };
      state.upgradePending = false;
      state.lives = 0;
      state.slowFactor = 1;
      state.scoreMult = 1;
      state.spawnTimer = 1.2;
      state.time = 0;
      // The well opens a third full, so there is always a word to find.
      for (let i = 0; i < 18; i += 1) spawnTile();
    },

    /** Advance timers, spawns and tile motion by dt seconds; returns events. */
    step(dt) {
      let events = 0;
      if (state.over || state.won || state.upgradePending) return events;
      state.time += dt;
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer += spawnInterval(state.level) * state.slowFactor;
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

    /** How many of each letter (A–Z) are in the well right now, for the
     * letter inventory strip. BOSS tiles count: they are letters in the well. */
    letterCounts() {
      const counts = Array(26).fill(0);
      for (const tile of state.grid.flat()) {
        if (!tile) continue;
        const code = tile.letter.charCodeAt(0) - 65;
        if (code >= 0 && code < 26) counts[code] += 1;
      }
      return counts;
    },

    startTrace(r, c) {
      if (state.over || state.won || state.upgradePending || !state.grid[r][c]) return false;
      state.trace = [{ r, c }];
      return true;
    },

    /** Extend the trace to an adjacent tile, or step back onto the tile before
     * the last one. Returns 'extend', 'backtrack' or 'ignore'. A trace can
     * never mix BOSS tiles with normal tiles: BOSS tiles only spell the
     * BOSS word, so extending between the two kinds is refused. */
    extendTrace(r, c) {
      if (state.over || state.won || state.upgradePending || state.trace.length === 0) return 'ignore';
      const last = state.trace[state.trace.length - 1];
      if (r === last.r && c === last.c) return 'ignore';
      const before = state.trace[state.trace.length - 2];
      if (before && r === before.r && c === before.c) {
        state.trace.pop();
        return 'backtrack';
      }
      const target = state.grid[r]?.[c];
      if (!target) return 'ignore';
      const traceHasBoss = state.trace.some((cell) => state.grid[cell.r][cell.c]?.boss);
      if (!!target.boss !== traceHasBoss) return 'ignore';
      if (!adjacent(last, { r, c }) || this.inTrace(r, c)) return 'ignore';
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
      return Math.round(base * word.length * (1 + COMBO_STEP * (combo - 1)) * state.scoreMult);
    },

    submitTrace() {
      const path = state.trace;
      if (path.length === 0) return { ok: false, reason: 'empty' };
      const word = traceWord();
      const hasBoss = path.some((cell) => state.grid[cell.r][cell.c]?.boss);
      if (hasBoss) {
        // BOSS tiles only spell the BOSS word itself. A shorter real word
        // made of BOSS tiles (like QUEST out of QUESTION) is refused, so the
        // BOSS word stays spellable until you beat it.
        if (!state.boss.active || word !== state.boss.word.toLowerCase()) {
          state.trace = [];
          state.clickMode = false;
          state.shake = SHAKE_TTL;
          state.invalidWord = word;
          return { ok: false, reason: 'boss', word };
        }
      }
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
      if (state.lastWords.length > 4) state.lastWords.pop();
      state.popups.push({ text: `+${points}`, sub: state.combo > 1 ? `COMBO x${state.combo}` : '', ttl: POPUP_TTL });
      clearTrace(path);
      state.floodIn -= 1;
      let events = EVENT_CLEAR;
      if (state.floodIn <= 0) events |= flood();
      let bossBeaten = false;
      let won = false;
      if (hasBoss) {
        // The BOSS word is beaten: clear it from the board, count it, and
        // either offer an upgrade or win the game on the third one.
        state.boss = { active: false, word: '', path: [] };
        state.bossesBeaten += 1;
        bossBeaten = true;
        state.popups.push({
          text: 'BOSS DOWN!',
          sub: state.bossesBeaten >= BOSS_TOTAL ? 'You win!' : 'Pick an upgrade!',
          ttl: POPUP_TTL,
        });
        if (state.bossesBeaten >= BOSS_TOTAL) {
          state.won = true;
          won = true;
        } else {
          state.upgradePending = true;
        }
      }
      // A new BOSS word appears every 10 cleared words, while any remain.
      if (!won && !state.boss.active && state.bossesBeaten < BOSS_TOTAL
        && state.wordsCleared >= (state.bossesBeaten + 1) * BOSS_EVERY) {
        activateBoss();
      }
      return { ok: true, word, points, events, bossBeaten, won };
    },

    /** Apply a picked upgrade (after a BOSS word) and resume the game.
     * Returns the upgrade, or null when no upgrade is pending / bad id. */
    applyUpgrade(id) {
      if (!state.upgradePending) return null;
      const upgrade = upgradeById(id);
      if (!upgrade) return null;
      upgrade.apply(state);
      state.upgradePending = false;
      state.popups.push({ text: upgrade.name, sub: 'upgrade applied!', ttl: POPUP_TTL });
      return upgrade;
    },

    /** The best valid word on the board right now, as a trace path, or null.
     * Depth-first search with prefix pruning, capped by a node budget.
     * BOSS tiles are skipped: they only spell the BOSS word, never a
     * normal word. */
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
              if (!state.grid[nr][nc] || state.grid[nr][nc].boss) continue;
              dfs(nr, nc, next);
            }
          }
        }
        path.pop();
        seen.delete(key);
      };
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          if (state.grid[r][c] && !state.grid[r][c].boss) dfs(r, c, '');
          if (budget <= 0) break;
        }
        if (budget <= 0) break;
      }
      return best.path;
    },

    /** The BOSS word's tile path, in spelling order, while a BOSS word is
     * active — or null. The path is the seeded snake; BOSS tiles never move,
     * so it stays valid until the BOSS word is beaten. */
    findBossPath() {
      if (!state.boss.active) return null;
      for (const cell of state.boss.path) {
        const tile = state.grid[cell.r]?.[cell.c];
        if (!tile || !tile.boss) return null;
      }
      return [...state.boss.path];
    },
  };
  return world;
}
