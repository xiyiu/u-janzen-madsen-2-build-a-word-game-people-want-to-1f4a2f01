// Wordfall's painter: the well, the tiles, the traced path and the screens
// (title, play, paused, upgrade, win, game over). One file, one job: it
// draws what the world holds, and nothing else decides how the game looks.
// The side panels and the letter inventory strip live in hud.js; this file
// paints the board itself and the full-screen overlays.
import {
  COLS, ROWS, TILE, GAP, DESIGN_W, DESIGN_H, WELL_X, WELL_Y,
  TIER_COLORS, TIER_GLOW, BOSS_TOTAL,
} from './config.js';
import { UPGRADES } from './upgrades.js';
import { SPELL_BTN, PAUSE_BTN, UPGRADE_CARDS, createHud } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const WELL_W = COLS * TILE + (COLS - 1) * GAP;
const WELL_H = ROWS * TILE + (ROWS - 1) * GAP;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const hud = createHud(ctx);
  let scale = 1;
  let ox = 0;
  let oy = 0;
  let currentScreen = SCREEN_TITLE;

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
    if (tile.boss) {
      // BOSS tiles are gold with dark letters and a star, so the BOSS word
      // reads at a glance in the well and in screenshots.
      ctx.fillStyle = '#fbbf24';
      roundRect(ctx, x, y, TILE, TILE, 12);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      roundRect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 10);
      ctx.stroke();
      ctx.fillStyle = '#1c1005';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tile.letter, cx, cy - 4);
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('★', x + 6, y + 4);
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(tile.value), x + TILE - 8, y + TILE - 6);
      if (traced) {
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(index + 1), x + 26, y + 6);
      }
      ctx.restore();
      return;
    }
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

  function drawBoard(state, screen) {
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
    // Score popups float above the well — but only while playing. On an
    // overlay screen (upgrade, win, game over) they would show through the
    // dimming and collide with the overlay title, so they are not drawn
    // there. Several popups alive at once stack vertically instead of
    // landing on top of each other.
    if (screen === SCREEN_PLAY) {
      for (let i = 0; i < state.popups.length; i += 1) {
        const popup = state.popups[i];
        const t = 1 - popup.ttl / 1.4;
        ctx.globalAlpha = 1 - t * t;
        const y = WELL_Y + 100 + i * 64 - t * 30;
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(popup.text, WELL_X + WELL_W / 2, y);
        if (popup.sub) {
          ctx.fillStyle = '#f472b6';
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.fillText(popup.sub, WELL_X + WELL_W / 2, y + 38);
        }
        ctx.globalAlpha = 1;
      }
    }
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
      `GOAL: spell ${BOSS_TOTAL} BOSS words to WIN — one appears`,
      'every 10 words. Spell it to pick an upgrade.',
      'Chain words fast for COMBO. Every 4th word floods a new row.',
      'Don’t let the well fill to the top!',
      'Drag, or click tiles and press Enter.',
    ], '#fbbf24');
    ctx.fillStyle = '#f59e0b';
    roundRect(ctx, DESIGN_W / 2 - 130, DESIGN_H / 2 + 108, 260, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#1c1005';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('▶  PLAY', DESIGN_W / 2, DESIGN_H / 2 + 137);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`BOSS 0/${BOSS_TOTAL}   Score: ${state.score}   Best: ${Math.max(best, state.score)}`, DESIGN_W / 2, DESIGN_H / 2 + 178);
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
      `BOSS words beaten: ${state.bossesBeaten}/${BOSS_TOTAL}`,
      state.bestWord ? `Best word: ${state.bestWord.toUpperCase()}  (+${state.bestWordScore})` : 'No words spelled this time.',
      '',
      'Press Space or click to play again.',
    ], '#f87171');
  }

  function drawWin(state, best) {
    const finalBest = Math.max(best, state.score);
    drawOverlay('YOU WIN!', [
      `You spelled all ${BOSS_TOTAL} BOSS words.`,
      '',
      `Score: ${state.score}    Best: ${finalBest}`,
      `Words cleared: ${state.wordsCleared}    Level: ${state.level}`,
      state.bestWord ? `Best word: ${state.bestWord.toUpperCase()}  (+${state.bestWordScore})` : '',
      '',
      'Press Space or click to play again.',
    ], '#4ade80');
  }

  function drawUpgrade(state) {
    ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
    ctx.fillRect(-40, -40, DESIGN_W + 80, DESIGN_H + 80);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('BOSS DOWN!', DESIGN_W / 2, 150);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`BOSS ${state.bossesBeaten}/${BOSS_TOTAL} beaten — pick an upgrade`, DESIGN_W / 2, 196);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Score: ${state.score}    Words: ${state.wordsCleared}`, DESIGN_W / 2, 224);
    UPGRADES.forEach((upgrade, i) => {
      const card = UPGRADE_CARDS[i];
      ctx.fillStyle = '#1a2340';
      roundRect(ctx, card.x, card.y, card.w, card.h, 14);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(upgrade.name, card.x + card.w / 2, card.y + 52);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '16px system-ui, sans-serif';
      const words = upgrade.blurb.split(' ');
      const lines = [];
      let line = '';
      for (const w of words) {
        if ((line + ' ' + w).trim().length > 26) {
          lines.push(line.trim());
          line = w;
        } else {
          line = `${line} ${w}`;
        }
      }
      lines.push(line.trim());
      lines.forEach((l, j) => ctx.fillText(l, card.x + card.w / 2, card.y + 96 + j * 24));
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`press ${i + 1} or click`, card.x + card.w / 2, card.y + card.h - 24);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('One pick — it lasts the rest of the game.', DESIGN_W / 2, 510);
  }

  return {
    draw(world, screen, best) {
      currentScreen = screen;
      fit();
      const state = world.state;
      const word = world.currentWord();
      const preview = world.previewPoints();
      drawBackground();
      hud.drawLeft(state, best);
      drawBoard(state, screen);
      hud.drawRight(state, word, preview);
      hud.drawInventory(world.letterCounts());
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_UPGRADE) drawUpgrade(state);
      else if (screen === SCREEN_WIN) drawWin(state, best);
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

    /** Canvas CSS pixels -> button name or null. On the upgrade screen the
     * three upgrade cards are buttons ('upgrade-0' | 'upgrade-1' |
     * 'upgrade-2'); in play the SPELL IT and PAUSE buttons. */
    buttonAt(x, y) {
      const dx = (x - ox) / scale;
      const dy = (y - oy) / scale;
      const inRect = (b) => dx >= b.x && dx <= b.x + b.w && dy >= b.y && dy <= b.y + b.h;
      if (currentScreen === SCREEN_UPGRADE) {
        for (let i = 0; i < UPGRADE_CARDS.length; i += 1) {
          if (inRect(UPGRADE_CARDS[i])) return `upgrade-${i}`;
        }
        return null;
      }
      if (inRect(SPELL_BTN)) return 'spell';
      if (inRect(PAUSE_BTN)) return 'pause';
      return null;
    },

    /** Design-coordinate centre of an upgrade card (for tests clicking one). */
    upgradeCardCenter(i) {
      const card = UPGRADE_CARDS[i];
      return { x: card.x + card.w / 2, y: card.y + card.h / 2 };
    },
  };
}
