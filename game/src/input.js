// Pointer and keyboard input for Wordfall: drag across tiles to trace a word,
// or click tiles one by one (click mode) and press Enter or the SPELL button.
// One file, one job: it turns browser events into game actions.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CANCEL = 4;

/**
 * `hooks` carries what the game does with a pointer:
 * - toTile(x, y): pointer position (canvas pixels) -> board cell {r, c} or null
 * - buttonAt(x, y): pointer position -> 'spell' | 'pause' | null
 * - traceStart(r, c), traceExtend(r, c), traceSubmit(), traceClick(r, c)
 * - onButton(name), onEmptyClick()
 * - onTraceChange(): repaint after the traced path changes
 * - onDigit(n): keys 1/2/3 on the upgrade screen pick upgrade n
 * Actions (confirm / pause / cancel) are queued and taken with takeActions.
 */
export function createInput(canvas, hooks) {
  let actions = 0;
  let dragging = false;
  let moved = false;
  let downTile = null;

  function queue(action) {
    actions |= action;
  }

  function tileFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return hooks.toTile(event.clientX - rect.left, event.clientY - rect.top);
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    // Buttons first: on the upgrade screen the three cards sit over the
    // well, so a card click must reach the button before the tile under it.
    const button = hooks.buttonAt ? hooks.buttonAt(x, y) : null;
    if (button) {
      hooks.onButton(button);
      return;
    }
    const cell = hooks.toTile(x, y);
    if (!cell) {
      hooks.onEmptyClick();
      return;
    }
    dragging = true;
    moved = false;
    downTile = cell;
    hooks.traceStart(cell.r, cell.c);
    hooks.onTraceChange();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const cell = tileFromEvent(event);
    if (!cell) return;
    if (downTile && (cell.r !== downTile.r || cell.c !== downTile.c)) moved = true;
    hooks.traceExtend(cell.r, cell.c);
    hooks.onTraceChange();
  });

  canvas.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    if (moved) {
      // A real drag spells the word on release.
      hooks.traceSubmit();
    } else if (downTile) {
      // A single click keeps the tile selected: click mode, Enter to spell.
      hooks.traceClick(downTile.r, downTile.c);
    }
    downTile = null;
    hooks.onTraceChange();
  });

  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    downTile = null;
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    queue(ACTION_CANCEL);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      event.preventDefault();
      queue(ACTION_CONFIRM);
    } else if (key === 'p' || key === 'P' || key === 'Escape') {
      queue(ACTION_PAUSE);
    } else if (key === 'Backspace' || key === 'Delete') {
      queue(ACTION_CANCEL);
    } else if (key === '1' || key === '2' || key === '3') {
      if (hooks.onDigit) hooks.onDigit(Number(key) - 1);
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
