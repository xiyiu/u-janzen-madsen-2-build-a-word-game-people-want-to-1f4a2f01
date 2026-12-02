// The screenshot scenes behind ?shot=start|play|combo|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (find the best word on the board, trace it, repeat),
// so every frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 20;
const COMBO_SECONDS = 60;
const END_LIMIT_SECONDS = 600;

/** Step the world forward by `seconds`, tracing one found word every
 * `pace` seconds when `play` is set (a human pace, not a machine-gun one). */
function simulate(world, seconds, play) {
  const steps = Math.round(seconds / STEP);
  const pace = 2.5;
  let timer = 0;
  for (let i = 0; i < steps; i += 1) {
    if (play) {
      timer += STEP;
      if (timer >= pace) {
        timer = 0;
        const path = world.findWord();
        if (path) {
          world.startTrace(path[0].r, path[0].c);
          for (let j = 1; j < path.length; j += 1) world.extendTrace(path[j].r, path[j].c);
          world.submitTrace();
        }
      }
    }
    if (world.step(STEP) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. The play scene leaves a word half-traced so the
 * shot shows the glowing path; the combo scene freezes right after a combo
 * word clears, while its score popup is still alive.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'combo' && name !== 'end') {
    simulate(world, START_SECONDS, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // Play a real game first, then stop tracing and let the well fill, so
    // the game-over screen shows a score instead of a blank run.
    simulate(world, 25, true);
    simulate(world, END_LIMIT_SECONDS, false);
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'combo') {
    const limit = Math.round(COMBO_SECONDS / STEP);
    let timer = 0;
    for (let i = 0; i < limit; i += 1) {
      timer += STEP;
      if (timer >= 2.5) {
        timer = 0;
        const path = world.findWord();
        if (path) {
          world.startTrace(path[0].r, path[0].c);
          for (let j = 1; j < path.length; j += 1) world.extendTrace(path[j].r, path[j].c);
          const result = world.submitTrace();
          if (result.ok && world.state.combo >= 2) {
            world.step(0.3);
            return { screen: SCREEN_PLAY, best: world.state.score };
          }
        }
      }
      if (world.step(STEP) & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // Play: build up a real game, then leave one word half-traced.
  simulate(world, PLAY_SECONDS, true);
  // If the board is too bare for a word, let more tiles fall in first.
  let path = null;
  for (let i = 0; i < 10 && !path; i += 1) {
    path = world.findWord();
    if (!path) simulate(world, 3, false);
  }
  if (path) {
    world.startTrace(path[0].r, path[0].c);
    for (let j = 1; j < path.length; j += 1) world.extendTrace(path[j].r, path[j].c);
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
