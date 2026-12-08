// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot, so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { PITCH } from './config.js';
import { makeWorld, updateWorld, startMatch } from './world.js';

const STEP = 1 / 60;

/** Drive the controlled home player: chase the ball, shoot in range.
 *  It is a competent attacker — it runs at the goal and shoots from inside
 *  330 — so the frames look like a real short game with both teams scoring. */
function autopilot(world) {
  const controlled = world.players.find((p) => p.controlled);
  const ball = world.ball;
  const input = { move: { x: 0, y: 0 }, sprint: false };
  const pressed = { shoot: false, pass: false, passFromClick: false, restart: false };
  if (!controlled) return { input, pressed };
  const gx = PITCH.x + PITCH.width;
  const gy = PITCH.y + PITCH.height / 2;
  if (ball.owner === controlled) {
    const distGoal = Math.hypot(gx - controlled.x, gy - controlled.y);
    if (distGoal < 330) {
      pressed.shoot = true;
    } else {
      const dx = gx - controlled.x;
      const dy = gy + (controlled.y < gy ? -30 : 30) - controlled.y;
      const len = Math.hypot(dx, dy) || 1;
      input.move.x = dx / len;
      input.move.y = dy / len;
      input.sprint = controlled.stamina > 40;
    }
  } else {
    const dx = ball.x - controlled.x;
    const dy = ball.y - controlled.y;
    const len = Math.hypot(dx, dy) || 1;
    input.move.x = dx / len;
    input.move.y = dy / len;
  }
  return { input, pressed };
}

function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.mode === 'fulltime') break;
    const { input, pressed } = autopilot(world);
    updateWorld(world, input, pressed, STEP);
  }
}

/** A goal on demand: put the ball in front of the away goal, keeper out of the way. */
function forceGoal(world) {
  const gx = PITCH.x + PITCH.width;
  const gy = PITCH.y + PITCH.height / 2;
  const keeper = world.players.find((p) => p.team === 'away' && p.role === 'keeper');
  if (keeper) {
    keeper.y = PITCH.y + 60;
    keeper.vy = 0;
  }
  const ball = world.ball;
  ball.owner = null;
  ball.x = gx - 150;
  ball.y = gy + 20;
  ball.z = 0;
  ball.vx = 700;
  ball.vy = -30;
  ball.vz = 60;
  const input = { move: { x: 0, y: 0 }, sprint: false };
  const pressed = { shoot: false, pass: false, passFromClick: false, restart: false };
  for (let i = 0; i < 180; i += 1) {
    updateWorld(world, input, pressed, STEP);
    if (world.mode === 'goal') break;
  }
  return world.mode === 'goal';
}

/** Build the world for one screenshot. `seed` fixes the frame. */
export function buildShotScene(name, seed = 7) {
  if (name === 'start') {
    // Title over the kick-off shape; the clock reads a full match.
    return makeWorld(seed);
  }
  if (name === 'play') {
    const world = makeWorld(seed);
    startMatch(world);
    simulate(world, 42);
    return world;
  }
  if (name === 'goal') {
    const world = makeWorld(seed);
    startMatch(world);
    simulate(world, 20);
    if (!forceGoal(world)) {
      // Second try from another angle.
      const world2 = makeWorld(seed + 3);
      startMatch(world2);
      simulate(world2, 26);
      forceGoal(world2);
      return world2;
    }
    // Let the celebration run for a second so the banner and confetti show.
    const input = { move: { x: 0, y: 0 }, sprint: false };
    const pressed = { shoot: false, pass: false, passFromClick: false, restart: false };
    for (let i = 0; i < 60; i += 1) updateWorld(world, input, pressed, STEP);
    return world;
  }
  // end: a whole match, played out to the final whistle, so the full-time
  // score is real. Goal celebrations pause the clock, so a fixed step count
  // can stop short; run until the world says fulltime. Seed 18 plays out
  // to a close 5-3, which is what a competitive match looks like.
  const world = makeWorld(18);
  startMatch(world);
  for (let i = 0; i < 60 * 600 && world.mode !== 'fulltime'; i += 1) {
    const { input, pressed } = autopilot(world);
    updateWorld(world, input, pressed, STEP);
  }
  return world;
}
