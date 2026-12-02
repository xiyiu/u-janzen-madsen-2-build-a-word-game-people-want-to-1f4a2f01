// Wordfall's boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|combo|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CLEAR, EVENT_FLOOD, EVENT_INVALID, EVENT_OVER } from './world.js';
import { ACTION_CANCEL, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const BEST_KEY = 'wordfall.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A handle for tests driving the game (mouse traces, screen checks).
window.__wordfall = { world, renderer };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  window.__wordfall.screen = () => screen;
  // The title screen plays the well filling behind it, so the world starts
  // reset (not empty) before the first frame.
  world.reset();

  // Screen readers (and anyone watching the page's text) hear the changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Trace letters to spell words.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function submitCurrentTrace() {
    const result = world.submitTrace();
    if (result.ok) {
      announce(`Word ${result.word}, ${result.points} points. Score ${world.state.score}.`);
      if (result.events & EVENT_OVER) endGame();
    } else if (result.reason === 'not-word' || result.reason === 'short') {
      announce(`${result.word} is not a word.`);
    }
  }

  const input = createInput(canvas, {
    toTile: (x, y) => renderer.toTile(x, y),
    buttonAt: (x, y) => renderer.buttonAt(x, y),
    traceStart: (r, c) => {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen !== SCREEN_PLAY) return;
      world.startTrace(r, c);
    },
    traceExtend: (r, c) => {
      if (screen !== SCREEN_PLAY) return;
      world.extendTrace(r, c);
    },
    traceSubmit: () => {
      if (screen !== SCREEN_PLAY) return;
      if (world.state.trace.length >= 2) submitCurrentTrace();
      else world.cancelTrace();
    },
    traceClick: (r, c) => {
      if (screen !== SCREEN_PLAY) return;
      if (world.state.trace.length > 0) {
        // In click mode: an adjacent tile extends, the tile before the last
        // steps back, any other tile starts a fresh trace there.
        const last = world.state.trace[world.state.trace.length - 1];
        if (r === last.r && c === last.c) return;
        const moved = world.extendTrace(r, c);
        if (moved === 'ignore') world.startTrace(r, c);
      } else {
        world.startTrace(r, c);
      }
    },
    onButton: (name) => {
      if (name === 'spell' && screen === SCREEN_PLAY) submitCurrentTrace();
      else if (name === 'pause' && screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (name === 'pause' && screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    },
    onEmptyClick: () => {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
    },
    onTraceChange: () => {
      renderer.draw(world, screen, best);
    },
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) submitCurrentTrace();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_CANCEL) {
      if (screen === SCREEN_PLAY) world.cancelTrace();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_FLOOD) announce('Flood! A new row pushed in from the top.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    // The screen follows the world: however the well filled, game over shows.
    if (screen === SCREEN_PLAY && world.state.over) endGame();
    if (screen === SCREEN_PAUSED || screen === SCREEN_OVER) accumulator = 0;
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting tiles fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wordfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
