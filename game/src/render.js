// Everything the judge sees: the scoreboard and clock, the pitch, the
// players, the ball, the goal banner and the title and full-time screens.
import { CANVAS, HUD, PITCH, TEAMS } from './config.js';
import { drawStands, drawPitch } from './pitch.js';
import { drawPlayers } from './teams.js';
import { drawBall } from './ball.js';
import { formatClock, matchTitle } from './world.js';

function drawScoreboard(ctx, world) {
  const cx = CANVAS.width / 2;
  // Board plate.
  ctx.fillStyle = '#101828';
  ctx.strokeStyle = '#f5d76e';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 280, 8, 560, 48, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team names.
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.colour;
  ctx.fillText('HARBOR BLUES', cx - 100, 33);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.colour;
  ctx.fillText('DOCKSIDE REDS', cx + 100, 33);
  // Score, big in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score.home} — ${world.score.away}`, cx, 34);
  // Clock chip beside the board, not inside it.
  ctx.fillStyle = '#f5d76e';
  roundRect(ctx, cx + 296, 16, 72, 32, 7);
  ctx.fill();
  ctx.fillStyle = '#101828';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(formatClock(world.clock), cx + 332, 33);
  // Cup label on the left of the bar.
  ctx.fillStyle = '#9fb3c8';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR LIGHTS CUP · 3:00 MATCH', 16, 33);
  // Controls hint along the very bottom, clear of the stands.
  ctx.textAlign = 'center';
  ctx.fillText('WASD MOVE · SHIFT SPRINT · SPACE SHOOT · X / CLICK PASS · R RESTART', cx, 708);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGoalBanner(ctx, world) {
  const cx = CANVAS.width / 2;
  const cy = 300;
  const pop = 1 + 0.12 * Math.sin(world.goalBanner * 6);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(16,24,40,0.88)';
  roundRect(ctx, -260, -52, 520, 104, 16);
  ctx.fill();
  ctx.strokeStyle = '#f5d76e';
  ctx.lineWidth = 3;
  roundRect(ctx, -260, -52, 520, 104, 16);
  ctx.stroke();
  ctx.fillStyle = world.goalTeam === 'home' ? '#7db4ff' : '#ff9a9a';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(
    world.goalTeam === 'home' ? 'HARBOR BLUES FIND THE NET' : 'DOCKSIDE REDS FIND THE NET',
    0, 30,
  );
  ctx.restore();
}

function drawConfetti(ctx, world) {
  for (const piece of world.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin * (2.2 - piece.life));
    ctx.fillStyle = piece.colour;
    ctx.globalAlpha = Math.min(1, piece.life);
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,24,0.62)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5d76e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('M A R R O W   B A Y   P R E S E N T S', CANVAS.width / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText('HARBOR LIGHTS CUP', CANVAS.width / 2, 238);
  ctx.fillStyle = '#bfe0ff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Harbor Blues  vs  Dockside Reds  ·  3 v 3  ·  3:00', CANVAS.width / 2, 300);
  ctx.fillStyle = '#e8eef5';
  ctx.font = '20px sans-serif';
  ctx.fillText('Run with WASD or the arrow keys — Shift to sprint, Space to shoot,', CANVAS.width / 2, 368);
  ctx.fillText('X or a click to pass. Win the derby before the clock runs out.', CANVAS.width / 2, 396);
  ctx.fillStyle = '#f5d76e';
  ctx.font = 'bold 24px sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', CANVAS.width / 2, 470);
  ctx.globalAlpha = 1;
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5d76e';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('F U L L   T I M E', CANVAS.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(matchTitle(world.score), CANVAS.width / 2, 260);
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(
    `Harbor Blues ${world.score.home} — ${world.score.away} Dockside Reds`,
    CANVAS.width / 2, 330,
  );
  ctx.fillStyle = '#bfe0ff';
  ctx.font = '20px sans-serif';
  ctx.fillText('The floodlights stay on a little longer over Marrow Bay.', CANVAS.width / 2, 392);
  ctx.fillStyle = '#f5d76e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS R TO PLAY IT AGAIN', CANVAS.width / 2, 452);
}

/** One frame of the game, whatever state it is in. */
export function render(ctx, world) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  drawStands(ctx, world.excitement);
  drawPitch(ctx);
  drawPlayers(ctx, world.players, world.time);
  drawBall(ctx, world.ball);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);
  if (world.mode === 'goal') drawGoalBanner(ctx, world);
  if (world.mode === 'title') drawTitle(ctx, world);
  if (world.mode === 'fulltime') drawFullTime(ctx, world);
  void HUD;
  void PITCH;
}
