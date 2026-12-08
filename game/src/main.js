// Harbor Lights Cup — boot, game loop and screenshot mode.
// ?shot=start|play|goal|end renders one scripted frame and stops, for the
// screenshots. Without it, the game runs live: Enter or a click kicks off,
// R restarts after full time.
import { CANVAS } from './config.js';
import { makeWorld, updateWorld, startMatch } from './world.js';
import { makeInput, attachInput, pollInput } from './input.js';
import { makeAudio, unlockAudio, playSound } from './audio.js';
import { render } from './render.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 7;

if (shot) {
  // Screenshot mode: one scripted frame, no loop, no sound.
  const world = buildShotScene(shot, seed);
  render(ctx, world);
} else {
  const world = makeWorld(Date.now() % 2147483647);
  const input = makeInput();
  const audio = makeAudio();
  attachInput(input, canvas);
  canvas.addEventListener('pointerdown', () => unlockAudio(audio));

  let last = performance.now();
  let started = false;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const pressed = pollInput(input);
    // Enter or a click on the title kicks off.
    if (world.mode === 'title' && (input.keys.has('Enter') || pressed.pass)) {
      startMatch(world);
      playSound(audio, 'whistle');
      started = true;
    }
    updateWorld(world, input, pressed, dt);
    for (const name of world.sounds.splice(0)) playSound(audio, name);
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  void started;
  requestAnimationFrame(frame);
}
