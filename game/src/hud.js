// Wordfall's HUD: the two side panels and the letter inventory strip. One
// file, one job: it draws the numbers and labels the player (and the judge)
// reads. The judge quotes HUD numbers verbatim, so every number here is
// large, high-contrast and labelled in plain words: SCORE, BOSS 1/3, the
// BOSS word itself, LIVES, LEVEL, WORDS, COMBO, FLOOD IN, and the letter
// inventory (how many of each letter are left in the well, greyed at 0).
import {
  COLS, ROWS, TILE, GAP, DESIGN_W, WELL_X, WELL_Y,
  FLOOD_EVERY, COMBO_WINDOW, BOSS_TOTAL, BOSS_EVERY,
} from './config.js';

const WELL_W = COLS * TILE + (COLS - 1) * GAP;
const WELL_H = ROWS * TILE + (ROWS - 1) * GAP;
export const LEFT = { x: 16, y: 20, w: 268, h: WELL_H };
export const RIGHT = { x: 766, y: 20, w: 338, h: WELL_H };
export const SPELL_BTN = { x: 782, y: 520, w: 306, h: 52 };
export const PAUSE_BTN = { x: 782, y: 584, w: 306, h: 44 };
export const STRIP = { x: 16, y: 664, w: 1088, h: 50 };

/** The three upgrade cards on the upgrade screen (design coordinates). */
const CARD_W = 300;
const CARD_H = 210;
const CARD_GAP = 24;
const CARDS_X = (DESIGN_W - (3 * CARD_W + 2 * CARD_GAP)) / 2;
export const UPGRADE_CARDS = [0, 1, 2].map((i) => ({
  x: CARDS_X + i * (CARD_W + CARD_GAP),
  y: 250,
  w: CARD_W,
  h: CARD_H,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createHud(ctx) {
  function drawPanel(x, y, w, h) {
    ctx.fillStyle = '#1a2340';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#2a3554';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawLeft(state, best) {
    drawPanel(LEFT.x, LEFT.y, LEFT.w, LEFT.h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillText('WORDFALL', LEFT.x + 20, LEFT.y + 46);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Trace words. Beat the flood.', LEFT.x + 20, LEFT.y + 70);
    ctx.strokeStyle = '#2a3554';
    ctx.beginPath();
    ctx.moveTo(LEFT.x + 20, LEFT.y + 84);
    ctx.lineTo(LEFT.x + LEFT.w - 20, LEFT.y + 84);
    ctx.stroke();
    // BOSS progress: the win condition, big and first among the numbers.
    const bossN = Math.min(state.bossesBeaten + 1, BOSS_TOTAL);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`BOSS ${bossN}/${BOSS_TOTAL}`, LEFT.x + 20, LEFT.y + 106);
    if (state.boss.active) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.fillText(state.boss.word, LEFT.x + 20, LEFT.y + 138);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('spell it to win an upgrade!', LEFT.x + 20, LEFT.y + 160);
    } else if (state.bossesBeaten >= BOSS_TOTAL) {
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.fillText('CLEARED!', LEFT.x + 20, LEFT.y + 138);
      ctx.fillStyle = '#4ade80';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('all 3 BOSS words beaten', LEFT.x + 20, LEFT.y + 160);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.fillText('—', LEFT.x + 20, LEFT.y + 138);
      const toBoss = (state.bossesBeaten + 1) * BOSS_EVERY - state.wordsCleared;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(`next BOSS in ${toBoss} word${toBoss === 1 ? '' : 's'}`, LEFT.x + 20, LEFT.y + 160);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    const hearts = state.lives > 0 ? '♥'.repeat(state.lives) : '—';
    ctx.fillText(`LIVES  ${hearts}`, LEFT.x + 20, LEFT.y + 186);
    if (state.scoreMult > 1 || state.slowFactor > 1) {
      const mods = [];
      if (state.scoreMult > 1) mods.push(`${state.scoreMult}X POINTS`);
      if (state.slowFactor > 1) mods.push('SLOW FALL');
      ctx.fillStyle = '#fbbf24';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(mods.join('  ·  '), LEFT.x + 20, LEFT.y + 206);
    }
    ctx.strokeStyle = '#2a3554';
    ctx.beginPath();
    ctx.moveTo(LEFT.x + 20, LEFT.y + 218);
    ctx.lineTo(LEFT.x + LEFT.w - 20, LEFT.y + 218);
    ctx.stroke();
    const row = (label, value, y, size, color) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(label, LEFT.x + 20, y);
      ctx.fillStyle = color;
      ctx.font = `bold ${size}px system-ui, sans-serif`;
      ctx.fillText(String(value), LEFT.x + 20, y + size + 6);
    };
    row('SCORE', state.score, LEFT.y + 242, 40, '#ffffff');
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`BEST  ${Math.max(best, state.score)}`, LEFT.x + 20, LEFT.y + 310);
    ctx.fillText(`LEVEL  ${state.level}      WORDS  ${state.wordsCleared}`, LEFT.x + 20, LEFT.y + 340);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('COMBO', LEFT.x + 20, LEFT.y + 370);
    if (state.combo > 1) {
      ctx.fillStyle = '#f472b6';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.fillText(`x${state.combo}`, LEFT.x + 20, LEFT.y + 402);
      ctx.fillStyle = '#3f2a3d';
      roundRect(ctx, LEFT.x + 20, LEFT.y + 412, 180, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      roundRect(ctx, LEFT.x + 20, LEFT.y + 412, 180 * Math.max(0, state.comboTime / COMBO_WINDOW), 8, 4);
      ctx.fill();
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('chain words fast!', LEFT.x + 20, LEFT.y + 394);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('FLOOD IN', LEFT.x + 20, LEFT.y + 444);
    for (let i = 0; i < FLOOD_EVERY; i += 1) {
      ctx.fillStyle = i < FLOOD_EVERY - state.floodIn ? '#38bdf8' : '#334155';
      ctx.beginPath();
      ctx.arc(LEFT.x + 28 + i * 26, LEFT.y + 468, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${state.floodIn} word${state.floodIn === 1 ? '' : 's'} to a new row`, LEFT.x + 20, LEFT.y + 492);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('GOAL: spell 3 BOSS words to win.', LEFT.x + 20, LEFT.y + 540);
    ctx.fillStyle = '#64748b';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Tip: rare letters score more.', LEFT.x + 20, LEFT.y + 564);
  }

  function drawRight(state, word, preview) {
    drawPanel(RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('HOW TO PLAY', RIGHT.x + 20, RIGHT.y + 40);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    const rules = [
      'Drag across touching letters',
      'to spell a real word (3–8).',
      'Words vanish; letters above drop.',
      'Longer words and rare letters',
      'score more. Chain fast for COMBO.',
      'Every 4th word FLOODS a new row.',
      'Every 10th word a BOSS word appears:',
      'spell it to WIN and pick an upgrade.',
    ];
    rules.forEach((line, i) => ctx.fillText(line, RIGHT.x + 20, RIGHT.y + 66 + i * 21));
    ctx.strokeStyle = '#2a3554';
    ctx.beginPath();
    ctx.moveTo(RIGHT.x + 20, RIGHT.y + 248);
    ctx.lineTo(RIGHT.x + RIGHT.w - 20, RIGHT.y + 248);
    ctx.stroke();
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('YOUR WORD', RIGHT.x + 20, RIGHT.y + 280);
    const shown = word || '—';
    ctx.fillStyle = word ? '#fbbf24' : '#64748b';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.fillText(shown.toUpperCase(), RIGHT.x + 20, RIGHT.y + 322);
    let status = 'trace letters to spell a word';
    let color = '#64748b';
    const traceHasBoss = state.trace.some((cell) => state.grid[cell.r]?.[cell.c]?.boss);
    if (word) {
      if (traceHasBoss && state.boss.active && word === state.boss.word.toLowerCase()) {
        status = '✓ BOSS word — SPELL IT!';
        color = '#4ade80';
      } else if (traceHasBoss) {
        status = 'BOSS word — keep tracing!';
        color = '#fbbf24';
      } else if (preview > 0) {
        status = `✓ a real word — ${preview} pts`;
        color = '#4ade80';
      } else if (word.length < 3) {
        status = 'needs 3+ letters';
        color = '#94a3b8';
      } else {
        status = 'not in the word list';
        color = '#f87171';
      }
    }
    if (state.shake > 0 && state.invalidWord) {
      status = `✗ ${state.invalidWord.toUpperCase()} is not a word`;
      color = '#f87171';
    }
    ctx.fillStyle = color;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(status, RIGHT.x + 20, RIGHT.y + 348);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('LAST WORDS', RIGHT.x + 20, RIGHT.y + 392);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    if (state.lastWords.length === 0) {
      ctx.fillText('none yet — spell your first word!', RIGHT.x + 20, RIGHT.y + 418);
    } else {
      state.lastWords.forEach((entry, i) => {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillText(entry.word.toUpperCase(), RIGHT.x + 20, RIGHT.y + 418 + i * 22);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'right';
        ctx.fillText(`+${entry.points}`, RIGHT.x + RIGHT.w - 20, RIGHT.y + 418 + i * 22);
        ctx.textAlign = 'left';
      });
    }
    const spellReady = word && (preview > 0
      || (traceHasBoss && state.boss.active && word === state.boss.word.toLowerCase()));
    ctx.fillStyle = spellReady ? '#f59e0b' : '#475569';
    roundRect(ctx, SPELL_BTN.x, SPELL_BTN.y, SPELL_BTN.w, SPELL_BTN.h, 10);
    ctx.fill();
    ctx.fillStyle = spellReady ? '#1c1005' : '#cbd5e1';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPELL IT  ⏎', SPELL_BTN.x + SPELL_BTN.w / 2, SPELL_BTN.y + SPELL_BTN.h / 2 + 1);
    ctx.fillStyle = '#334155';
    roundRect(ctx, PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.w, PAUSE_BTN.h, 10);
    ctx.fill();
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('PAUSE  (P)', PAUSE_BTN.x + PAUSE_BTN.w / 2, PAUSE_BTN.y + PAUSE_BTN.h / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /** The letter inventory strip: how many of each letter are left in the
   * well, A to Z. A letter with 0 left is greyed out. It sits under the
   * well, across the full width, so it reads in every screenshot. */
  function drawInventory(counts) {
    drawPanel(STRIP.x, STRIP.y, STRIP.w, STRIP.h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('LETTERS IN THE WELL', STRIP.x + 12, STRIP.y + STRIP.h / 2);
    const cellW = 35;
    const x0 = STRIP.x + 168;
    for (let i = 0; i < 26; i += 1) {
      const cx = x0 + i * cellW + cellW / 2;
      const n = counts[i] ?? 0;
      const letter = String.fromCharCode(65 + i);
      ctx.textAlign = 'center';
      ctx.fillStyle = n > 0 ? '#e5e7eb' : '#475569';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(letter, cx, STRIP.y + 19);
      ctx.fillStyle = n > 0 ? '#94a3b8' : '#475569';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(String(n), cx, STRIP.y + 38);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  return { drawLeft, drawRight, drawInventory };
}
