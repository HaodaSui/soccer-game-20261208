// The harbour ground: floodlit stands around a striped pitch, drawn on canvas.
import { PITCH, CROWD_COLOURS, CANVAS } from './config.js';
import { createRandom, clamp } from './random.js';

// Crowd dots are fixed at build time so the stands never shimmer between frames.
const crowdRandom = createRandom(20261208);
const CROWD = [];
for (let i = 0; i < 520; i += 1) {
  const side = crowdRandom();
  let x;
  let y;
  if (side < 0.42) {
    // Top stand, above the pitch.
    x = 30 + crowdRandom() * (CANVAS.width - 60);
    y = 66 + crowdRandom() * 30;
  } else if (side < 0.84) {
    // Bottom stand, below the pitch.
    x = 30 + crowdRandom() * (CANVAS.width - 60);
    y = PITCH.y + PITCH.height + 6 + crowdRandom() * 30;
  } else if (side < 0.92) {
    // Left stand.
    x = 18 + crowdRandom() * 58;
    y = PITCH.y + crowdRandom() * PITCH.height;
  } else {
    // Right stand.
    x = PITCH.x + PITCH.width + 8 + crowdRandom() * 58;
    y = PITCH.y + crowdRandom() * PITCH.height;
  }
  CROWD.push({
    x, y,
    colour: CROWD_COLOURS[Math.floor(crowdRandom() * CROWD_COLOURS.length)],
    size: 2.5 + crowdRandom() * 2.5,
    phase: crowdRandom() * Math.PI * 2,
  });
}

export function drawStands(ctx, excitement) {
  // Night sky above the stands and the dark terrace behind the crowd.
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#141a2e';
  ctx.fillRect(0, 64, CANVAS.width, 40);
  ctx.fillRect(0, PITCH.y + PITCH.height + 2, CANVAS.width, 40);
  ctx.fillRect(0, PITCH.y, 84, PITCH.height);
  ctx.fillRect(PITCH.x + PITCH.width + 2, PITCH.y, 84, PITCH.height);

  // Floodlight glow in the corners.
  const glow = ctx.createRadialGradient(70, 60, 10, 70, 60, 260);
  glow.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
  glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 340, 260);
  const glow2 = ctx.createRadialGradient(1210, 60, 10, 1210, 60, 260);
  glow2.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
  glow2.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(940, 0, 340, 260);

  // The crowd: dots that bounce while the excitement timer runs.
  for (const dot of CROWD) {
    const jump = excitement > 0 ? Math.abs(Math.sin(dot.phase + excitement * 9)) * 7 : 0;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand boards, each on a dark backing so the crowd dots never cross the letters.
  ctx.fillStyle = '#141a2e';
  ctx.fillRect(498, 73, 284, 20);
  ctx.fillRect(478, 663, 324, 20);
  ctx.fillStyle = '#f5d76e';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ HARBOR LIGHTS CUP ★', CANVAS.width / 2, 84);
  ctx.fillText('MARROW BAY HARBOUR GROUND', CANVAS.width / 2, PITCH.y + PITCH.height + 34);
}

export function drawPitch(ctx) {
  const { x, y, width, height, goalDepth, goalMouth } = PITCH;
  // Mowing stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379145';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // Touchlines and halfway line.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? x : x + width - 150, y + (height - 300) / 2, 150, 300,
    );
    ctx.strokeRect(
      side === 0 ? x : x + width - 62, y + (height - 170) / 2, 62, 170,
    );
    ctx.beginPath();
    ctx.arc(bx + dir * 104, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(bx, y, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, y + height, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Goals: white posts and a net, drawn behind the line.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - goalDepth : x + width;
    const gy = y + (height - goalMouth) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, gy, goalDepth, goalMouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, gy, goalDepth, goalMouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let ny = gy + 12; ny < gy + goalMouth; ny += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + goalDepth, ny);
      ctx.stroke();
    }
    for (let nx = gx + 8; nx < gx + goalDepth; nx += 8) {
      ctx.beginPath();
      ctx.moveTo(nx, gy);
      ctx.lineTo(nx, gy + goalMouth);
      ctx.stroke();
    }
  }
}

export function pitchCentre() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

export function clampToPitch(x, y, margin) {
  return {
    x: clamp(x, PITCH.x + margin, PITCH.x + PITCH.width - margin),
    y: clamp(y, PITCH.y + margin, PITCH.y + PITCH.height - margin),
  };
}
