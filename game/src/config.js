// Wordfall's tuning: the well, the falling tiles, the scoring and the flood.
// One file, one job: every number the game balances lives here, so a change
// to the feel of the game is a change to this file alone.
export const COLS = 6;
export const ROWS = 9;
export const MIN_WORD = 3;
export const MAX_WORD = 8;

/** The fixed simulation step, in seconds (60 steps a second). */
export const STEP = 1 / 60;

/** A traced word must be at least this long to count. */
export const TILE = 66;
export const GAP = 5;

/** The design canvas the renderer lays out in (scaled to the window). */
export const DESIGN_W = 1120;
export const DESIGN_H = 720;

/** Well position in design coordinates. */
export const WELL_X = 300;
export const WELL_Y = 20;

/** How many cleared words between one flood row and the next. */
export const FLOOD_EVERY = 4;

/** How many cleared words between one BOSS word and the next. */
export const BOSS_EVERY = 10;

/** How many BOSS words you must spell to win the game. */
export const BOSS_TOTAL = 3;

/** Seconds a chain of quick words keeps its combo alive. */
export const COMBO_WINDOW = 4;

/** The combo multiplier stops growing here (combo 8 is x2.75). */
export const COMBO_MAX = 8;

/** A new tile falls in every spawn interval; the level shortens it. */
export function spawnInterval(level) {
  return Math.max(0.9, 2.4 - 0.18 * (level - 1));
}

/** One level per this many cleared words. */
export const WORDS_PER_LEVEL = 6;

/** Score multiplier step per combo level (combo 2 is x1.25, combo 3 x1.5, ...). */
export const COMBO_STEP = 0.25;

/** Seconds a cleared word's score popup stays on screen. */
export const POPUP_TTL = 1.4;

/** Seconds the "not a word" shake lasts. */
export const SHAKE_TTL = 0.45;

/** Letter values (Scrabble-like) and how often each letter falls. */
export const LETTER_VALUE = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};
export const LETTER_WEIGHT = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2,
  N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1,
};

/** Rarity tier of a letter, by its value: 0 common, 1 uncommon, 2 rare, 3 epic. */
export function letterTier(letter) {
  const v = LETTER_VALUE[letter] ?? 1;
  if (v >= 8) return 3;
  if (v >= 4) return 2;
  if (v >= 2) return 1;
  return 0;
}

/** Tile face colours per tier: common teal, uncommon blue, rare amber, epic violet. */
export const TIER_COLORS = ['#2f9e7e', '#3b82c4', '#d97706', '#7c3aed'];
export const TIER_GLOW = ['#5eead4', '#93c5fd', '#fcd34d', '#c4b5fd'];
