// Sound with no audio files: a whistle, a boot on the ball, a tackle thud
// and a crowd roar, all made with the Web Audio API.
export function makeAudio() {
  return { ctx: null, enabled: true };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
  } catch {
    audio.ctx = null;
  }
  return audio.ctx;
}

/** Call from a user gesture once, so the browser lets sound play. */
export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(audio, freq, dur, type, gain, when = 0) {
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime + when);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + when);
  osc.stop(ctx.currentTime + when + dur);
}

function noise(audio, dur, gain, filterFreq) {
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start();
}

export function playSound(audio, name) {
  if (!audio.enabled) return;
  if (name === 'kick') {
    tone(audio, 140, 0.09, 'sine', 0.5);
    noise(audio, 0.06, 0.25, 900);
  } else if (name === 'tackle') {
    tone(audio, 90, 0.12, 'triangle', 0.4);
  } else if (name === 'whistle') {
    tone(audio, 2200, 0.28, 'square', 0.12);
    tone(audio, 2200, 0.4, 'square', 0.12, 0.32);
  } else if (name === 'goal') {
    tone(audio, 2200, 0.5, 'square', 0.1);
    noise(audio, 1.6, 0.5, 1200);
    tone(audio, 523, 0.5, 'sine', 0.2, 0.1);
    tone(audio, 659, 0.5, 'sine', 0.2, 0.25);
    tone(audio, 784, 0.8, 'sine', 0.22, 0.4);
  }
}
