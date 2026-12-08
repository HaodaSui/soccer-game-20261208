// The two teams: who the player controls, and how the rest think.
// Home (Blues) attack right; away (Reds) attack left. Each side has a
// keeper and two outfield players, so a match stays readable at a glance.
import { PLAYER, PITCH, TEAMS, FORMATION, BALL } from './config.js';
import { clamp, distance, range } from './random.js';
import { ballReachable, kickBall, passBall } from './ball.js';

let NEXT_NUMBER = 1;

export function makePlayer(team, role, number, x, y) {
  return {
    team, role, number,
    x, y, vx: 0, vy: 0,
    faceX: team === 'home' ? 1 : -1, faceY: 0,
    stamina: PLAYER.staminaMax,
    tackleCooldown: 0,
    hasBall: false,
    controlled: false,
    dive: 0, // goalkeeper dive timer
  };
}

export function makeTeams() {
  const players = [];
  for (const side of ['home', 'away']) {
    const spots = FORMATION[side];
    spots.forEach((spot, i) => {
      players.push(makePlayer(
        side,
        spot.role,
        side === 'home' ? i + 1 : i + 4,
        PITCH.x + PITCH.width * spot.x,
        PITCH.y + PITCH.height * spot.y,
      ));
    });
  }
  NEXT_NUMBER = 7;
  return players;
}

function goalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

function attackDir(team) {
  return team === 'home' ? 1 : -1;
}

/** The outfield player of `team` nearest the ball. */
export function nearestOutfield(players, team, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role !== 'field') continue;
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function nearestTeammate(players, me, ball) {
  // Prefer an outfield mate: recycling to the keeper kills an attack.
  // Among them prefer one ahead of the ball, so a pass moves the attack
  // forward instead of sideways or back.
  const mates = players.filter((p) => p.team === me.team && p !== me);
  const field = mates.filter((p) => p.role === 'field');
  const pool = field.length > 0 ? field : mates;
  const forward = me.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = Infinity;
  for (const p of pool) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    const progress = (p.x - me.x) * forward;
    const score = d - progress * 0.6;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Where a player should stand when their team does not have the ball. */
function homeSpot(player, ball, players) {
  const base = FORMATION[player.team][player.number - (player.team === 'home' ? 1 : 4)];
  const cx = PITCH.x + PITCH.width * base.x;
  const cy = PITCH.y + PITCH.height * base.y;
  // The whole shape shuffles toward the ball, keepers stay home.
  if (player.role === 'keeper') return { x: cx, y: clamp(ball.y, PITCH.y + 90, PITCH.y + PITCH.height - 90) };
  const pull = 0.28;
  return {
    x: clamp(cx + (ball.x - (PITCH.x + PITCH.width / 2)) * pull, PITCH.x + 40, PITCH.x + PITCH.width - 40),
    y: clamp(cy + (ball.y - (PITCH.y + PITCH.height / 2)) * pull, PITCH.y + 40, PITCH.y + PITCH.height - 40),
  };
}

/** Steer a player toward a point, with acceleration and a speed cap. */
function steer(player, tx, ty, dt, sprint, topOverride) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) {
    player.vx *= Math.exp(-6 * dt);
    player.vy *= Math.exp(-6 * dt);
    return;
  }
  // Dribbling slows a player down: a defender running free catches a
  // carrier who sprints with the ball at his feet.
  const top = topOverride ?? (sprint && player.stamina > 1 ? PLAYER.sprintSpeed : PLAYER.maxSpeed);
  player.vx += (dx / len) * PLAYER.accel * dt;
  player.vy += (dy / len) * PLAYER.accel * dt;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > top) {
    player.vx = (player.vx / speed) * top;
    player.vy = (player.vy / speed) * top;
  }
  player.faceX = dx / len;
  player.faceY = dy / len;
  if (sprint && player.stamina > 0) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
}

function movePlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Keepers stay in their box; outfield players stay on the pitch.
  if (player.role === 'keeper') {
    const gx = goalX(player.team);
    const minX = player.team === 'home' ? gx - 10 : gx - 110;
    const maxX = player.team === 'home' ? gx + 110 : gx + 10;
    player.x = clamp(player.x, minX, maxX);
    player.y = clamp(player.y, PITCH.y + 60, PITCH.y + PITCH.height - 60);
  } else {
    const spot = { x: player.x, y: player.y };
    player.x = clamp(spot.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    player.y = clamp(spot.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  }
  if (player.stamina < PLAYER.staminaMax) {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  if (player.dive > 0) player.dive -= dt;
}

/** The controlled player acts on the human's input; everyone else thinks. */
export function updatePlayers(state, input, pressed, dt) {
  const { players, ball } = state;
  const controlled = players.find((p) => p.controlled);
  for (const player of players) {
    if (player === controlled) {
      updateControlled(state, player, input, pressed, dt);
    } else if (player.role === 'keeper') {
      updateKeeper(state, player, dt);
    } else {
      updateOutfield(state, player, dt);
    }
    movePlayer(player, dt);
  }
  // Pick up a loose ball, and steal one from an opponent's feet.
  for (const player of players) {
    if (ball.owner) {
      if (ball.owner.team !== player.team && ball.owner !== player
        && player.tackleCooldown <= 0
        && distance(player.x, player.y, ball.x, ball.y) < PLAYER.tackleRange + 6) {
        const owner = ball.owner;
        player.tackleCooldown = PLAYER.tackleCooldown;
        // A tackle is a gamble, not a guarantee: two times in three the
        // carrier is stopped, so an attack has to beat a defender to shoot.
        if (state.random() < 0.65) {
          ball.owner = null;
          ball.grace = 0.25; // the tackled ball must get away, not be re-caught
          // A hard knock: the ball has to leave the tackled player's feet,
          // or the nearest player picks it straight back up and play stalls.
          ball.vx = (player.x - owner.x) * 4 + (player.team === 'home' ? 220 : -220);
          ball.vy = (player.y - owner.y) * 4;
          if (owner.role === 'keeper') owner.smotherCooldown = 1.2;
          state.sounds.push('tackle');
        } else {
          const dx = player.x - owner.x;
          const dy = player.y - owner.y;
          const len = Math.hypot(dx, dy) || 1;
          player.vx = (dx / len) * 260;
          player.vy = (dy / len) * 260;
        }
      }
      continue;
    }
    if (ball.grace <= 0 && ballReachable(ball, player)) {
      // Keepers do not pick the ball up here: they have their own smother
      // rule in updateKeeper, with a cooldown after being tackled off it.
      // Letting them use this loop lets a tackled keeper re-collect the
      // ball at once, and play stalls on his gloves.
      if (player.role === 'keeper') continue;
      ball.owner = player;
      ball.lastTouch = player;
    }
  }
  // The controlled shirt always goes to the home player nearest the ball.
  if (!ball.owner || ball.owner.team !== 'home') {
    const next = nearestOutfield(players, 'home', ball);
    if (next && next !== controlled) {
      if (controlled) controlled.controlled = false;
      next.controlled = true;
    }
  } else if (ball.owner.team === 'home' && ball.owner !== controlled) {
    if (controlled) controlled.controlled = false;
    ball.owner.controlled = true;
  }
}

function updateControlled(state, player, input, pressed, dt) {
  const { ball } = state;
  const dir = input.move;
  const sprint = input.sprint && player.stamina > 1;
  if (dir.x !== 0 || dir.y !== 0) {
    const len = Math.hypot(dir.x, dir.y);
    // With the ball at his feet the controlled player sprints slower, so a
    // defender running free can catch him.
    const top = ball.owner === player && sprint ? 265 : undefined;
    steer(player, player.x + (dir.x / len) * 60, player.y + (dir.y / len) * 60, dt, sprint, top);
  } else {
    player.vx *= Math.exp(-6 * dt);
    player.vy *= Math.exp(-6 * dt);
  }
  if (pressed.shoot && ball.owner === player) {
    const gx = goalX('away');
    const gy = PITCH.y + PITCH.height / 2;
    // Finish into the far corner: the keeper sets himself for the middle,
    // so a shot at the post beats him where a central one does not.
    const corner = player.y < gy ? 1 : -1;
    const aimY = gy + corner * range(state.random, 30, 90);
    kickBall(ball, player.x, player.y, gx, aimY, PLAYER.kickPower, 150);
    ball.lastTouch = player;
    state.sounds.push('kick');
    player.hasBall = false;
  }
  if (pressed.pass && ball.owner === player) {
    const mate = nearestTeammate(state.players, player, ball);
    if (mate) {
      passBall(ball, player, mate);
      state.sounds.push('kick');
    }
  }
}

function updateKeeper(state, keeper, dt) {
  const { ball } = state;
  const gx = goalX(keeper.team);
  const dir = attackDir(keeper.team);
  const gy = PITCH.y + PITCH.height / 2;
  const kx = gx + dir * 26; // where the keeper stands on his line
  // The keeper plays the ball as he saw it a beat ago, not as it is now.
  const seen = state.seenQueue && state.seenQueue.length > 0 ? state.seenQueue[0] : ball;
  // Stand in the shooting lane: where the line from the seen ball to the
  // centre of the goal crosses the keeper's line. That keeps him between
  // the ball and the goal whatever the angle, instead of chasing the ball's y.
  const denom = gx - seen.x;
  const laneY = Math.abs(denom) < 1
    ? gy
    : seen.y + (gy - seen.y) * ((kx - seen.x) / denom);
  const targetY = clamp(laneY, PITCH.y + 90, PITCH.y + PITCH.height - 90);
  // Dive only when a fast ball is closing on the goal and the keeper is off
  // its line. He commits while the ball is still a way out: a dive started
  // at the line cannot reach a corner in time.
  const incoming = ball.owner === null
    && Math.abs(ball.vx) > 420
    && Math.sign(ball.vx) === -dir
    && distance(ball.x, ball.y, gx, targetY) < 200
    && Math.abs(seen.y - keeper.y) > 25;
  if (incoming && keeper.dive <= 0) {
    keeper.dive = 0.25;
    // Dive at where the shot will cross the line, not where the ball is
    // now: a diagonal shot is still moving across, so diving at its current
    // height sends the keeper the wrong way. Project the ball's line to the
    // goal line and dive at that crossing point.
    const tCross = Math.abs(ball.vx) > 1 ? (gx - ball.x) / ball.vx : 0;
    const crossY = clamp(
      ball.y + ball.vy * Math.max(0, tCross),
      PITCH.y + 80, PITCH.y + PITCH.height - 80,
    );
    keeper.vy = clamp((crossY - keeper.y) * 6, -300, 300);
    keeper.vx = dir * 30;
  } else if (keeper.dive <= 0) {
    // A loose ball flying at the goal means a shot is already in: hold the
    // dive position instead of shuffling back to the lane, or the corner he
    // just covered opens up again before the ball arrives.
    const shotIncoming = ball.owner === null
      && Math.abs(ball.x - gx) < 250
      && Math.hypot(ball.vx, ball.vy) > 240;
    if (shotIncoming) {
      keeper.vx *= 0.8;
      keeper.vy *= 0.8;
    } else {
      steer(keeper, kx, targetY, dt, false);
      const speed = Math.hypot(keeper.vx, keeper.vy);
      if (speed > 300) {
        keeper.vx = (keeper.vx / speed) * 300;
        keeper.vy = (keeper.vy / speed) * 300;
      }
    }
  }
  // A keeper smothers a slow ball at his feet — unless he was just tackled
  // off it, in which case he has to let it go.
  if (keeper.smotherCooldown > 0) keeper.smotherCooldown -= dt;
  if (ball.owner === null && ball.grace <= 0 && (keeper.smotherCooldown || 0) <= 0
    && ballReachable(ball, keeper) && Math.hypot(ball.vx, ball.vy) < 300) {
    ball.owner = keeper;
    ball.lastTouch = keeper;
  }
  // A keeper who has held the ball clears it upfield to a teammate, so
  // play never stalls on his gloves.
  if (ball.owner === keeper) {
    keeper.holdTime = (keeper.holdTime || 0) + dt;
    if (keeper.holdTime > 0.5) {
      const mates = state.players.filter((p) => p.team === keeper.team && p.role === 'field');
      mates.sort((a, b) => (b.x - a.x) * attackDir(keeper.team) - (a.x - b.x) * attackDir(keeper.team));
      const target = mates[0] || state.players.find((p) => p.team === keeper.team && p !== keeper);
      if (target) {
        passBall(ball, keeper, target);
        state.sounds.push('kick');
      }
      keeper.holdTime = 0;
    }
  } else {
    keeper.holdTime = 0;
  }
}

function updateOutfield(state, player, dt) {
  const { ball, players, random } = state;
  const myTeamHasIt = ball.owner && ball.owner.team === player.team;
  const loose = ball.owner === null;
  if (myTeamHasIt && ball.owner === player) {
    // Carry it upfield, then shoot from range or slip a pass.
    const gx = goalX(player.team === 'home' ? 'away' : 'home'); // the goal we attack
    const gy = PITCH.y + PITCH.height / 2;
    const distGoal = distance(player.x, player.y, gx, gy);
    const mate = nearestTeammate(players, player, ball);
    // A defender who wins the ball deep clears it first: dribbling out of
    // your own box hands the attacker a point-blank second try.
    const ownGoalX = goalX(player.team);
    const distOwnGoal = distance(player.x, player.y, ownGoalX, gy);
    if (distOwnGoal < 320) {
      const target = mate || player;
      const tx = PITCH.x + PITCH.width * (player.team === 'home' ? 0.75 : 0.25);
      const ty = PITCH.y + PITCH.height * (target === player ? 0.5 : (target.y < gy ? 0.25 : 0.75));
      kickBall(ball, player.x, player.y, tx, ty, 700, 110);
      ball.lastTouch = player;
      state.sounds.push('kick');
      return;
    }
    // Sprint when there is space: no opponent within a step.
    let nearestFoe = Infinity;
    for (const other of players) {
      if (other.team === player.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(player.x, player.y, other.x, other.y));
    }
    const sprint = nearestFoe > 40 && player.stamina > 20;
    if (distGoal < 330) {
      // Finish into the far corner: the keeper sets himself for the middle,
      // so a shot at the post beats him where a central one does not.
      const corner = player.y < gy ? 1 : -1;
      const aimY = gy + corner * range(random, 30, 90);
      kickBall(ball, player.x, player.y, gx, aimY, PLAYER.kickPower * 0.95, 130);
      ball.lastTouch = player;
      state.sounds.push('kick');
    } else if (mate && random() < 0.015) {
      passBall(ball, player, mate);
      state.sounds.push('kick');
    } else {
      steer(player, gx, gy + (player.number % 2 === 0 ? -40 : 40), dt, sprint, sprint ? 265 : undefined);
    }
    return;
  }
  if (myTeamHasIt || loose) {
    // Chase the ball when nearest, otherwise find space upfield.
    const nearest = nearestOutfield(players, player.team, ball);
    if (nearest === player || loose) {
      steer(player, ball.x, ball.y, dt, false);
    } else {
      const spot = homeSpot(player, ball, players);
      steer(player, spot.x + attackDir(player.team) * 60, spot.y, dt, false);
    }
    return;
  }
  // Defending: the nearest presses, the other steps up between the carrier
  // and the goal instead of standing off, so a straight dribble at the goal
  // runs into a body.
  const nearest = nearestOutfield(players, player.team, ball);
  if (nearest === player) {
    steer(player, ball.x, ball.y, dt, true);
  } else if (ball.owner && ball.owner.team !== player.team) {
    const myGoalX = goalX(player.team);
    const myGoalY = PITCH.y + PITCH.height / 2;
    const distCarrierGoal = distance(ball.owner.x, ball.owner.y, myGoalX, myGoalY);
    if (distCarrierGoal < 380) {
      // Charge the carrier head-on: standing on the midpoint lets him run
      // around you, meeting him stops the shot before it happens.
      steer(player, ball.owner.x, ball.owner.y, dt, true);
    } else {
      const spot = homeSpot(player, ball, players);
      steer(player, spot.x - attackDir(player.team) * 40, spot.y, dt, false);
    }
  } else {
    const spot = homeSpot(player, ball, players);
    steer(player, spot.x - attackDir(player.team) * 40, spot.y, dt, false);
  }
}

/** A keeper's body stops a shot: a fast loose ball that reaches him is parried away. */
export function keeperBlocks(state) {
  const { ball } = state;
  // No grace check here on purpose: the kick grace keeps the kicker from
  // re-catching his own shot, but a keeper's body still stops a ball that
  // reaches him while the grace runs.
  if (ball.owner) return;
  for (const keeper of state.players) {
    if (keeper.role !== 'keeper') continue;
    const d = distance(ball.x, ball.y, keeper.x, keeper.y);
    // The keeper's body stops what actually reaches him: a near miss is a
    // goal, so the block is only the ball touching him, not a wide aura.
    if (d < PLAYER.radius + BALL.radius + 7 && Math.hypot(ball.vx, ball.vy) > 240) {
      const dir = keeper.team === 'home' ? 1 : -1;
      const gy = PITCH.y + PITCH.height / 2;
      // Parry it hard, high and WIDE, out of the danger zone: a parry back
      // down the middle drops the ball at the shooter's feet for a tap-in.
      ball.vx = dir * (Math.abs(ball.vx) * 0.5 + 260);
      ball.vy = (ball.y < gy ? -1 : 1) * range(state.random, 180, 320);
      ball.vz = 130;
      ball.grace = 0.25;
      ball.x = keeper.x + dir * (PLAYER.radius + BALL.radius + 8);
      state.sounds.push('tackle');
    }
  }
}
export function drawPlayers(ctx, players, time) {
  for (const player of players) {
    const team = TEAMS[player.team];
    const colour = player.role === 'keeper' ? team.keeperColour : team.colour;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled ring, gently pulsing.
    if (player.controlled) {
      ctx.strokeStyle = `rgba(255,255,255,${(0.65 + 0.25 * Math.sin(time * 5)).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Shirt.
    ctx.fillStyle = colour;
    ctx.strokeStyle = '#10202e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * 11, player.y + player.faceY * 11);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Stamina bar under the controlled player.
    if (player.controlled) {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 6, w, 5);
      ctx.fillStyle = player.stamina > 30 ? '#7ee081' : '#ffb020';
      ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 6, w * (player.stamina / PLAYER.staminaMax), 5);
    }
  }
}
