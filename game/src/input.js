// Keyboard and mouse: arrows or WASD to run, Shift to sprint, Space to
// shoot, X or a click to pass, R to restart after full time.
export function makeInput() {
  return {
    keys: new Set(),
    move: { x: 0, y: 0 },
    sprint: false,
    shootPressed: false,
    passPressed: false,
    passFromClick: false,
    restartPressed: false,
    mouse: { x: 0, y: 0, clicked: false },
  };
}

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Space') {
      input.shootPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyX') input.passPressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.mouse.clicked = true;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.sprint = false;
  });
}

/** Fold the held keys into a move vector each frame; edge presses are consumed. */
export function pollInput(input) {
  let x = 0;
  let y = 0;
  for (const code of input.keys) {
    const dir = MOVE_KEYS[code];
    if (dir) {
      x += dir[0];
      y += dir[1];
    }
  }
  const len = Math.hypot(x, y) || 1;
  input.move.x = x / len;
  input.move.y = y / len;
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    input.passPressed = true; // a click passes toward the click: see world.js
    input.passFromClick = true;
  }
  const pressed = {
    shoot: input.shootPressed,
    pass: input.passPressed,
    passFromClick: input.passFromClick,
    restart: input.restartPressed,
    clickX: input.mouse.x,
    clickY: input.mouse.y,
  };
  input.shootPressed = false;
  input.passPressed = false;
  input.passFromClick = false;
  input.restartPressed = false;
  return pressed;
}
