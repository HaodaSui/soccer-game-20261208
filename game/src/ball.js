// The ball: rolling, bouncing, rising off a shot, and crossing the line.
import { BALL, PITCH } from './config.js';
import { clamp, distance } from './random.js';

export function makeBall(x, y) {
  return {
    x, y, z: 0, vz: 0, vx: 0, vy: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null,
    grace: 0, // seconds after a kick during which nobody may pick it up
    trail: [],
  };
}

export function kickBall(ball, fromX, fromY, targetX, targetY, power, lift) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * power;
  ball.vy = (dy / len) * power;
  ball.vz = lift;
  ball.owner = null;
  // A kicked ball needs room to leave the kicker's feet: without this the
  // kicker picks his own shot straight back up.
  ball.grace = 0.3;
}

/** A pass leads the receiver: aim where they will be, not where they are. */
export function passBall(ball, passer, receiver) {
  const lead = 0.45;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  kickBall(ball, passer.x, passer.y, tx, ty, 520, 0);
  ball.lastTouch = passer;
}

/**
 * Step the ball one frame. Returns 'home-goal' | 'away-goal' | null.
 * The ball bounces off the touchlines and the wall behind each goal, and
 * only crosses the line inside the goal mouth.
 */
export function updateBall(ball, dt) {
  const { x, y, width, height, goalMouth } = PITCH;
  const top = y;
  const bottom = y + height;
  const left = x;
  const right = x + width;
  const mouthTop = y + (height - goalMouth) / 2;
  const mouthBottom = y + (height + goalMouth) / 2;
  const r = BALL.radius;

  if (ball.owner) {
    // Dribble: the ball sits a step ahead of its owner's feet.
    const owner = ball.owner;
    const ox = owner.x + owner.faceX * (PLAYER_RADIUS + r + 2);
    const oy = owner.y + owner.faceY * (PLAYER_RADIUS + r + 2);
    ball.x = ox;
    ball.y = oy;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    if (ball.grace > 0) ball.grace -= dt;
    if (ball.z > 0) ball.vz -= 520 * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = 0;
    }
    const drag = Math.exp(-BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 9) ball.trail.shift();

  // Goal mouths: the ball may cross the line there, and only there — and
  // only as a loose ball. A dribbled ball at a carrier's feet never counts:
  // you have to shoot it or pass it in, past a keeper who can stop it.
  if (ball.owner === null && ball.x - r <= left && ball.y > mouthTop && ball.y < mouthBottom && ball.z < 40) {
    return 'away-goal'; // into the home (left) goal: away scores
  }
  if (ball.owner === null && ball.x + r >= right && ball.y > mouthTop && ball.y < mouthBottom && ball.z < 40) {
    return 'home-goal';
  }
  // Walls: bounce off the touchlines, and off the back wall behind each goal.
  if (ball.y - r < top) {
    ball.y = top + r;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + r > bottom) {
    ball.y = bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  if (ball.x - r < left - PITCH.goalDepth) {
    ball.x = left - PITCH.goalDepth + r;
    ball.vx = Math.abs(ball.vx) * 0.5;
  }
  if (ball.x + r > right + PITCH.goalDepth) {
    ball.x = right + PITCH.goalDepth - r;
    ball.vx = -Math.abs(ball.vx) * 0.5;
  }
  // Goal posts at the mouth corners knock the ball back.
  for (const py of [mouthTop, mouthBottom]) {
    for (const px of [left, right]) {
      const d = distance(ball.x, ball.y, px, py);
      if (d < r + 4 && d > 0) {
        const nx = (ball.x - px) / d;
        const ny = (ball.y - py) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
        }
        ball.x = px + nx * (r + 4);
        ball.y = py + ny * (r + 4);
      }
    }
  }
  return null;
}

/** The ball is on the ground and close enough for a player to take it. */
export function ballReachable(ball, player) {
  if (ball.z > 26) return false;
  return distance(ball.x, ball.y, player.x, player.y) < PLAYER_RADIUS + BALL.radius + 12;
}

const PLAYER_RADIUS = 15;

/** Draw the ball: shadow on the grass, then the ball itself, higher when rising. */
export function drawBall(ctx, ball) {
  const lift = ball.z;
  const scale = 1 + lift / 260;
  // Speed trail while the ball flies.
  for (let i = 0; i < ball.trail.length; i += 1) {
    const t = ball.trail[i];
    const alpha = (i / ball.trail.length) * 0.22;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.9, BALL.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the grass and shrinks as the ball rises.
  const shadow = clamp(1 - lift / 220, 0.25, 1);
  ctx.fillStyle = `rgba(0,0,0,${(0.35 * shadow).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL.radius * shadow + 2, (BALL.radius * shadow + 2) * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball: white with a dark patch, so it reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift * 0.9, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(ball.x - 2 * scale, ball.y - lift * 0.9 - 1 * scale, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3 * scale, ball.y - lift * 0.9 + 2 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
}
