// Wordfall's painter: the well, the tiles, the traced path, the panels and
// the title / paused / game-over screens. One file, one job: it draws what
// the world holds, and nothing else decides how the game looks.
import {
  COLS, ROWS, TILE, GAP, DESIGN_W, DESIGN_H, WELL_X, WELL_Y,
  TIER_COLORS, TIER_GLOW, FLOOD_EVERY, COMBO_WINDOW,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const WELL_W = COLS * TILE + (COLS - 1) * GAP;
const WELL_H = ROWS * TILE + (ROWS - 1) * GAP;
const LEFT = { x: 16, y: 20, w: 268, h: WELL_H };
const RIGHT = { x: 766, y: 20, w: 338, h: WELL_H };
const SPELL_BTN = { x: 782, y: 520, w: 306, h: 52 };
const PAUSE_BTN = { x: 782, y: 584, w: 306, h: 44 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let ox = 0;
  let oy = 0;

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    scale = Math.min(w / DESIGN_W, h / DESIGN_H);
    ox = (w - DESIGN_W * scale) / 2;
    oy = (h - DESIGN_H * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  }

  function tileXY(r, c) {
    return { x: WELL_X + c * (TILE + GAP), y: WELL_Y + r * (TILE + GAP) };
  }

  function tileCenter(r, c) {
    const p = tileXY(r, c);
    return { x: p.x + TILE / 2, y: p.y + TILE / 2 };
  }

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, DESIGN_H);
    g.addColorStop(0, '#171e33');
    g.addColorStop(1, '#0b0f1c');
    ctx.fillStyle = g;
    ctx.fillRect(-ox / scale - 10, -oy / scale - 10, DESIGN_W + 40, DESIGN_H + 40);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
    const dots = [[90, 60], [1050, 90], [60, 660], [1090, 620], [560, 40], [30, 350], [1095, 350]];
    for (const [x, y] of dots) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPanel(x, y, w, h) {
    ctx.fillStyle = '#1a2340';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#2a3554';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawTile(tile, x, y, traced, index) {
    const s = traced ? 1.04 : 1;
    const cx = x + TILE / 2;
    const cy = y + TILE / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = TIER_COLORS[tile.tier];
    roundRect(ctx, x, y, TILE, TILE, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, x, y, TILE, TILE / 2, 12);
    ctx.fill();
    if (traced) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 16;
      roundRect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 10);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.letter, cx, cy - 4);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(String(tile.value), x + TILE - 8, y + TILE - 6);
    if (traced) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(index + 1), x + 8, y + 6);
    }
    ctx.restore();
  }

  function drawBoard(state) {
    drawPanel(WELL_X - 10, WELL_Y - 10, WELL_W + 20, WELL_H + 20);
    ctx.save();
    if (state.shake > 0) ctx.translate(Math.sin(state.time * 55) * 5, 0);
    // Danger tint on the top row: tiles here mean the well is nearly full.
    ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
    roundRect(ctx, WELL_X, WELL_Y, WELL_W, TILE, 10);
    ctx.fill();
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const tile = state.grid[r][c];
        if (!tile) continue;
        const p = tileXY(r, c);
        const tracedAt = state.trace.findIndex((cell) => cell.r === r && cell.c === c);
        const y = WELL_Y + tile.y * (TILE + GAP);
        drawTile(tile, p.x, y, tracedAt >= 0, tracedAt);
      }
    }
    // The traced path: a glowing line through the traced tiles.
    if (state.trace.length > 0) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      state.trace.forEach((cell, i) => {
        const p = tileCenter(cell.r, cell.c);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // Cleared-tile pops: a ring and the letter rising.
    for (const pop of state.pops) {
      const p = tileCenter(pop.r, pop.c);
      const t = 1 - pop.ttl / 0.5;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = TIER_GLOW[pop.tier];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - t * 18, 20 + t * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pop.letter, p.x, p.y - t * 18);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // Score popups float above the well.
    for (const popup of state.popups) {
      const t = 1 - popup.ttl / 1.4;
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, WELL_X + WELL_W / 2, WELL_Y + 120 - t * 70);
      if (popup.sub) {
        ctx.fillStyle = '#f472b6';
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.fillText(popup.sub, WELL_X + WELL_W / 2, WELL_Y + 158 - t * 70);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawLeft(state, best) {
    drawPanel(LEFT.x, LEFT.y, LEFT.w, LEFT.h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('WORD', LEFT.x + 20, LEFT.y + 58);
    ctx.fillStyle = '#5eead4';
    ctx.fillText('FALL', LEFT.x + 20, LEFT.y + 100);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Trace words. Beat the flood.', LEFT.x + 20, LEFT.y + 128);
    ctx.strokeStyle = '#2a3554';
    ctx.beginPath();
    ctx.moveTo(LEFT.x + 20, LEFT.y + 146);
    ctx.lineTo(LEFT.x + LEFT.w - 20, LEFT.y + 146);
    ctx.stroke();
    const row = (label, value, y, size, color) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(label, LEFT.x + 20, y);
      ctx.fillStyle = color;
      ctx.font = `bold ${size}px system-ui, sans-serif`;
      ctx.fillText(String(value), LEFT.x + 20, y + size + 6);
    };
    row('SCORE', state.score, LEFT.y + 172, 44, '#ffffff');
    row('BEST', Math.max(best, state.score), LEFT.y + 258, 22, '#e5e7eb');
    row('LEVEL', state.level, LEFT.y + 312, 22, '#e5e7eb');
    row('WORDS CLEARED', state.wordsCleared, LEFT.y + 366, 22, '#e5e7eb');
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('COMBO', LEFT.x + 20, LEFT.y + 436);
    if (state.combo > 1) {
      ctx.fillStyle = '#f472b6';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(`x${state.combo}`, LEFT.x + 20, LEFT.y + 470);
      ctx.fillStyle = '#3f2a3d';
      roundRect(ctx, LEFT.x + 20, LEFT.y + 482, 180, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      roundRect(ctx, LEFT.x + 20, LEFT.y + 482, 180 * Math.max(0, state.comboTime / COMBO_WINDOW), 8, 4);
      ctx.fill();
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('chain words fast!', LEFT.x + 20, LEFT.y + 462);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('FLOOD IN', LEFT.x + 20, LEFT.y + 528);
    for (let i = 0; i < FLOOD_EVERY; i += 1) {
      ctx.fillStyle = i < FLOOD_EVERY - state.floodIn ? '#38bdf8' : '#334155';
      ctx.beginPath();
      ctx.arc(LEFT.x + 28 + i * 26, LEFT.y + 552, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${state.floodIn} word${state.floodIn === 1 ? '' : 's'} to a new row`, LEFT.x + 20, LEFT.y + 580);
    ctx.fillStyle = '#64748b';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Tip: rare letters score more.', LEFT.x + 20, LEFT.y + 640);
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
      'Words vanish; letters above',
      'drop down. Longer words and',
      'rare letters score more.',
      'Chain words fast for COMBO.',
      'Every 4th word FLOODS a',
      'new row from the top.',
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
    if (word) {
      if (preview > 0) {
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
    const spellReady = word && preview > 0;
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

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
    ctx.fillRect(-40, -40, DESIGN_W + 80, DESIGN_H + 80);
    drawPanel(DESIGN_W / 2 - 300, DESIGN_H / 2 - 190, 600, 380);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = accent;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(title, DESIGN_W / 2, DESIGN_H / 2 - 110);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '17px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, DESIGN_W / 2, DESIGN_H / 2 - 58 + i * 28));
  }

  function drawTitle(state, best) {
    drawOverlay('WORDFALL', [
      'Trace touching letters to spell real words.',
      'Words vanish — longer words and rare letters score more.',
      'Chain words fast for COMBO. Every 4th word floods a new row.',
      'Don’t let the well fill to the top!',
      '',
      'Drag with the mouse, or click tiles and press Enter.',
    ], '#fbbf24');
    ctx.fillStyle = '#f59e0b';
    roundRect(ctx, DESIGN_W / 2 - 130, DESIGN_H / 2 + 108, 260, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#1c1005';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('▶  PLAY', DESIGN_W / 2, DESIGN_H / 2 + 137);
    ctx.textBaseline = 'alphabetic';
    if (best > 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, DESIGN_W / 2, DESIGN_H / 2 + 178);
    }
  }

  function drawPaused() {
    drawOverlay('PAUSED', ['Take a breath. The letters will wait.', '', 'Press P or click PAUSE to keep playing.'], '#5eead4');
  }

  function drawOver(state, best) {
    const finalBest = Math.max(best, state.score);
    drawOverlay('GAME OVER', [
      state.overReason || 'The well filled to the top.',
      '',
      `Score: ${state.score}    Best: ${finalBest}`,
      `Words cleared: ${state.wordsCleared}    Level: ${state.level}`,
      state.bestWord ? `Best word: ${state.bestWord.toUpperCase()}  (+${state.bestWordScore})` : 'No words spelled this time.',
      '',
      'Press Space or click to play again.',
    ], '#f87171');
  }

  return {
    draw(world, screen, best) {
      fit();
      const state = world.state;
      const word = world.currentWord();
      const preview = world.previewPoints();
      drawBackground();
      drawLeft(state, best);
      drawBoard(state);
      drawRight(state, word, preview);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
    },

    /** Design-coordinate centre of a board cell. */
    tileCenter,

    /** Design coordinates -> canvas CSS pixels (for tests driving the mouse). */
    toClient(x, y) {
      return { x: ox + x * scale, y: oy + y * scale };
    },

    /** Canvas CSS pixels -> board cell {r, c} or null (also null in the gaps). */
    toTile(x, y) {
      const dx = (x - ox) / scale;
      const dy = (y - oy) / scale;
      const c = Math.floor((dx - WELL_X) / (TILE + GAP));
      const r = Math.floor((dy - WELL_Y) / (TILE + GAP));
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
      const px = WELL_X + c * (TILE + GAP);
      const py = WELL_Y + r * (TILE + GAP);
      if (dx < px || dx > px + TILE || dy < py || dy > py + TILE) return null;
      return { r, c };
    },

    /** Canvas CSS pixels -> button name ('spell' | 'pause') or null. */
    buttonAt(x, y) {
      const dx = (x - ox) / scale;
      const dy = (y - oy) / scale;
      const inRect = (b) => dx >= b.x && dx <= b.x + b.w && dy >= b.y && dy <= b.y + b.h;
      if (inRect(SPELL_BTN)) return 'spell';
      if (inRect(PAUSE_BTN)) return 'pause';
      return null;
    },
  };
}
