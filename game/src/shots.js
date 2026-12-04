// The screenshot scenes behind ?shot=start|play|upgrade|win|end. Each one
// plays the real rules forward from a fresh world, steered by a simple
// autopilot (find the best word on the board, trace it, repeat; spell a
// BOSS word when one is active; pick the first upgrade when offered), so
// every frame is what a short game really looks like and the same seed
// always gives the same frame. Nothing here is staged or faked: the shots
// are the game playing itself.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_UPGRADE, SCREEN_WIN,
} from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 600;

/** Trace a path of cells and submit it as one word. Returns the result. */
function tracePath(world, path) {
  world.startTrace(path[0].r, path[0].c);
  for (let j = 1; j < path.length; j += 1) world.extendTrace(path[j].r, path[j].c);
  return world.submitTrace();
}

/** One autopilot move: spell the BOSS word when one is active, else the
 * best normal word on the board. Returns true when a word was spelled. */
function autopilotMove(world) {
  if (world.state.boss.active) {
    const path = world.findBossPath();
    if (path) {
      const result = tracePath(world, path);
      if (result.ok && result.bossBeaten && !result.won) world.applyUpgrade('slow');
      return result.ok;
    }
  }
  const path = world.findWord();
  if (!path) return false;
  return tracePath(world, path).ok;
}

/** Step the world forward by `seconds`, making one autopilot move every
 * `pace` seconds when `play` is set (a human pace, not a machine-gun one).
 * Stops early when the game ends or is won. */
function simulate(world, seconds, play, pace = 2.5) {
  const steps = Math.round(seconds / STEP);
  let timer = 0;
  for (let i = 0; i < steps; i += 1) {
    if (play) {
      timer += STEP;
      if (timer >= pace) {
        timer = 0;
        autopilotMove(world);
      }
    }
    if (world.step(STEP) & EVENT_OVER) break;
    if (world.state.won) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. The play scene leaves a word half-traced so the
 * shot shows the glowing path; the upgrade scene freezes on the upgrade
 * screen right after the first BOSS word is beaten; the win scene plays
 * until all 3 BOSS words are beaten.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'upgrade' && name !== 'win' && name !== 'end') {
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
  if (name === 'win') {
    // Play at a brisk pace (1.5 s a word) so the well stays low: 30 words
    // plus 3 BOSS words, with an upgrade picked after each of the first two.
    const limit = Math.round(400 / STEP);
    let timer = 0;
    for (let i = 0; i < limit; i += 1) {
      timer += STEP;
      if (timer >= 1.5) {
        timer = 0;
        autopilotMove(world);
      }
      if (world.step(STEP) & EVENT_OVER) break;
      if (world.state.won) break;
    }
    return { screen: world.state.won ? SCREEN_WIN : SCREEN_OVER, best: world.state.score };
  }
  if (name === 'upgrade') {
    // Play until the first BOSS word is beaten and the upgrade screen opens.
    const limit = Math.round(300 / STEP);
    let timer = 0;
    for (let i = 0; i < limit; i += 1) {
      timer += STEP;
      if (timer >= 2.5) {
        timer = 0;
        // Spell the BOSS word when it is active, else a normal word — but
        // do not pick the upgrade: the shot freezes on the choice.
        if (world.state.boss.active) {
          const path = world.findBossPath();
          if (path) tracePath(world, path);
        } else {
          const path = world.findWord();
          if (path) tracePath(world, path);
        }
      }
      if (world.step(STEP) & EVENT_OVER) break;
      if (world.state.upgradePending) break;
    }
    return { screen: world.state.upgradePending ? SCREEN_UPGRADE : SCREEN_PLAY, best: world.state.score };
  }
  // Play: build up a real game until the first BOSS word is active, then
  // leave one word half-traced so the shot shows the glowing path, the gold
  // BOSS tiles and the BOSS word in the HUD.
  const limit = Math.round(200 / STEP);
  let timer = 0;
  for (let i = 0; i < limit; i += 1) {
    timer += STEP;
    if (timer >= 2.5) {
      timer = 0;
      autopilotMove(world);
    }
    if (world.step(STEP) & EVENT_OVER) break;
    if (world.state.boss.active) break;
  }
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
