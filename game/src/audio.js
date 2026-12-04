// Synthesised sound: one job, every beep the game makes, built with the
// Web Audio API — no audio files, nothing fetched. Silent until the pilot
// first interacts, and safe to call when audio is unavailable.
export function createAudio() {
  return { ctx: null, muted: false, hum: null };
}

function ensure(audio) {
  if (audio.ctx || typeof window === 'undefined') return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
  } catch {
    return null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function blip(audio, freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration; never break the game.
  }
}

export function playSound(audio, name) {
  if (!audio || audio.muted) return;
  if (name === 'scan') blip(audio, 880, 0.18, 'sine', 0.08, 1320);
  else if (name === 'discovery') {
    blip(audio, 523, 0.16, 'triangle', 0.12);
    setTimeout(() => blip(audio, 784, 0.22, 'triangle', 0.12), 110);
    setTimeout(() => blip(audio, 1046, 0.3, 'triangle', 0.1), 230);
  } else if (name === 'harvest') blip(audio, 392, 0.25, 'square', 0.05, 523);
  else if (name === 'thud') blip(audio, 140, 0.22, 'sawtooth', 0.14, 70);
  else if (name === 'warp') blip(audio, 220, 0.5, 'sine', 0.12, 1760);
  else if (name === 'click') blip(audio, 660, 0.06, 'square', 0.05);
  else if (name === 'alarm') blip(audio, 330, 0.3, 'sawtooth', 0.09, 220);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
