// Wordfall's upgrades: the three choices after every BOSS word.
//
// Beat a BOSS word and the game pauses on an upgrade screen with three
// cards. Pick one and it applies for the rest of the game. The three
// choices are deliberately different: slow the fall, survive a filled
// well once, or double every future word's points. There is no wrong pick,
// only a different game after it. The last BOSS word wins the game outright,
// so no upgrade is offered after it.
export const UPGRADES = [
  {
    id: 'slow',
    name: 'SLOW FALL',
    blurb: 'Tiles fall 50% slower for the rest of the game.',
    apply(state) {
      state.slowFactor *= 1.5;
    },
  },
  {
    id: 'life',
    name: '+1 LIFE',
    blurb: 'Survive a filled well once: the top two rows clear instead of losing.',
    apply(state) {
      state.lives += 1;
    },
  },
  {
    id: 'points',
    name: '2X POINTS',
    blurb: 'Every word scores double for the rest of the game.',
    apply(state) {
      state.scoreMult *= 2;
    },
  },
];

/** Find an upgrade by id, or null. */
export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id) ?? null;
}
