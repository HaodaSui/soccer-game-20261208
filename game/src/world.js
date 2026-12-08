// The match itself: kick-off, the clock, goals, full time, and the crowd's
// reaction. Everything here runs on a fixed step so a scripted scene replays.
import { PITCH, MATCH_SECONDS, TEAMS, CROWD_COLOURS } from './config.js';
import { createRandom, range, clamp } from './random.js';
import { makeBall, updateBall } from './ball.js';
import { makeTeams, updatePlayers, keeperBlocks } from './teams.js';
import { pitchCentre } from './pitch.js';

export function makeWorld(seed) {
  const random = createRandom(seed);
  const centre = pitchCentre();
  const world = {
    random,
    seed,
    mode: 'title', // title | play | goal | fulltime
    time: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players: makeTeams(),
    ball: makeBall(centre.x, centre.y),
    goalBanner: 0,
    goalTeam: null,
    excitement: 0,
    confetti: [],
    sounds: [],
    kickoffTeam: 'home',
    seenQueue: [], // the ball as the keeper saw it: he reacts a beat late
  };
  resetPositions(world, 'home');
  world.players.find((p) => p.team === 'home' && p.role === 'field').controlled = true;
  return world;
}

/** Line both teams up for a kick-off; `team` takes the ball at the centre. */
export function resetPositions(world, team) {
  const { players } = world;
  const centre = pitchCentre();
  for (const player of players) {
    const spots = player.team === 'home'
      ? [[0.06, 0.5], [0.3, 0.3], [0.3, 0.7]]
      : [[0.94, 0.5], [0.7, 0.3], [0.7, 0.7]];
    const spot = spots[player.role === 'keeper' ? 0 : player.number - (player.team === 'home' ? 1 : 4)];
    player.x = PITCH.x + PITCH.width * spot[0];
    player.y = PITCH.y + PITCH.height * spot[1];
    player.vx = 0;
    player.vy = 0;
    player.stamina = 100;
    player.controlled = false;
    player.dive = 0;
  }
  const taker = players.find((p) => p.team === team && p.role === 'field');
  world.ball.x = centre.x;
  world.ball.y = centre.y;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = taker;
  world.ball.lastTouch = taker;
  world.ball.trail = [];
  const first = players.find((p) => p.team === 'home' && p.role === 'field');
  if (first) first.controlled = true;
}

export function startMatch(world) {
  world.mode = 'play';
  world.clock = MATCH_SECONDS;
  world.score = { home: 0, away: 0 };
  world.time = 0;
  world.kickoffTeam = 'home';
  resetPositions(world, 'home');
}

function burstConfetti(world, x, y) {
  for (let i = 0; i < 90; i += 1) {
    world.confetti.push({
      x, y,
      vx: range(world.random, -160, 160),
      vy: range(world.random, -260, -40),
      colour: CROWD_COLOURS[Math.floor(world.random() * CROWD_COLOURS.length)],
      size: range(world.random, 3, 6),
      life: range(world.random, 1.2, 2.2),
      spin: range(world.random, -6, 6),
    });
  }
}

function onGoal(world, side) {
  const scoring = side === 'home-goal' ? 'home' : 'away';
  world.score[scoring] += 1;
  world.mode = 'goal';
  world.goalBanner = 2.6;
  world.goalTeam = scoring;
  world.excitement = 2.6;
  const gx = scoring === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  burstConfetti(world, gx, PITCH.y + PITCH.height / 2);
  world.sounds.push('goal');
  world.kickoffTeam = scoring === 'home' ? 'away' : 'home';
}

function updateConfetti(world, dt) {
  for (const piece of world.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 420 * dt;
    piece.life -= dt;
  }
  world.confetti = world.confetti.filter((p) => p.life > 0 && p.y < 720);
}

/**
 * One fixed step. `pressed` carries this frame's edge-triggered input
 * (shoot / pass / restart, and the click point for a click-pass).
 */
export function updateWorld(world, input, pressed, dt) {
  world.time += dt;
  if (world.excitement > 0) world.excitement -= dt;
  updateConfetti(world, dt);

  if (world.mode === 'title') {
    // Idle sway behind the title: players hold their kick-off shape.
    return;
  }
  if (world.mode === 'fulltime') {
    if (pressed.restart) startMatch(world);
    return;
  }
  if (world.mode === 'goal') {
    world.goalBanner -= dt;
    if (world.goalBanner <= 0) {
      world.mode = 'play';
      resetPositions(world, world.kickoffTeam);
    }
    return;
  }

  // Play: the clock runs, the players move, the ball moves.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.mode = 'fulltime';
    world.sounds.push('whistle');
    return;
  }
  // A click passes toward the click point: find the best teammate that way.
  if (pressed.pass && pressed.passFromClick) {
    const owner = world.ball.owner;
    if (owner && owner.team === 'home') {
      const mates = world.players.filter((p) => p.team === 'home' && p !== owner);
      let best = null;
      let bestScore = Infinity;
      for (const mate of mates) {
        const toClick = Math.hypot(pressed.clickX - mate.x, pressed.clickY - mate.y);
        const fromOwner = Math.hypot(mate.x - owner.x, mate.y - owner.y);
        const score = toClick + fromOwner * 0.3;
        if (score < bestScore) {
          bestScore = score;
          best = mate;
        }
      }
      if (best) {
        const dx = best.x - owner.x;
        const dy = best.y - owner.y;
        const len = Math.hypot(dx, dy) || 1;
        world.ball.vx = (dx / len) * 520;
        world.ball.vy = (dy / len) * 520;
        world.ball.vz = 0;
        world.ball.owner = null;
        world.ball.grace = 0.3;
        world.ball.lastTouch = owner;
        world.sounds.push('kick');
      }
      // A click-pass consumes the pass; keyboard pass is handled in teams.js.
      pressed.pass = false;
    }
  }
  updatePlayers(world, input, pressed, dt);
  const result = updateBall(world.ball, dt);
  keeperBlocks(world);
  // The keeper sees the ball a beat late: a keeper who reads a shot the
  // instant it is struck saves everything, and one a step behind concedes
  // the well-placed finish.
  world.seenQueue.push({ x: world.ball.x, y: world.ball.y });
  if (world.seenQueue.length > 7) world.seenQueue.shift();
  if (result) onGoal(world, result);
}

export function matchTitle(score) {
  if (score.home > score.away) return 'HARBOR BLUES WIN';
  if (score.away > score.home) return 'DOCKSIDE REDS WIN';
  return 'A HARBOUR DERBY DRAW';
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export { clamp };
