// Wordfall's BOSS words: the win condition, in one file.
//
// The game is a falling-letter well where you trace touching letters to
// spell real words. Every 10 words you clear, a long BOSS word appears.
// Spell the BOSS word to beat it and pick an upgrade. Spell all 3 BOSS
// words and you WIN the game. If the well fills to the top first, you lose.
// That is the whole win condition: 3 BOSS words, no endless survival.
//
// A BOSS word is 8 letters long, always a word in the embedded dictionary,
// so it can be traced and submitted like any other word. Its letters are
// seeded into the well as gold BOSS tiles on a connected snake path along
// the bottom row, so the word is always spellable the moment it appears.
// BOSS tiles can only be traced as the BOSS word itself: a trace that mixes
// BOSS tiles with normal tiles, or spells a shorter word out of BOSS tiles,
// is refused. That keeps the BOSS word spellable until you beat it.
import { COLS, ROWS } from './config.js';

/** The BOSS words, in order. All 8 letters, all in the dictionary. */
export const BOSS_WORDS = [
  'STRENGTH',
  'MOUNTAIN',
  'QUESTION',
  'BUILDING',
  'FRIENDLY',
  'KEYBOARD',
];

/** The BOSS word for the nth boss (0-based), cycling the list. */
export function bossWordFor(n) {
  return BOSS_WORDS[n % BOSS_WORDS.length];
}

/**
 * The cells a BOSS word's letters are seeded into: a connected snake along
 * the bottom row of the well, then one step up the right side. Eight cells,
 * each adjacent to the next, so the word can be traced in order. Derived
 * from COLS and ROWS, so it stays right if the well ever changes size.
 */
export function bossPathCells() {
  const bottom = ROWS - 1;
  const path = [];
  for (let c = 0; c < COLS; c += 1) path.push({ r: bottom, c });
  path.push({ r: bottom - 1, c: COLS - 1 });
  path.push({ r: bottom - 1, c: COLS - 2 });
  return path;
}
