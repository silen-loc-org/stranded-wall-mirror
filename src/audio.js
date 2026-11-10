let ctx = null;
let noise = null;

export function initAudio() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const len = Math.floor(ctx.sampleRate * 0.6);
  noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
}

function burst({ freq, dur, gain, type = 'lowpass', q = 1 }) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  const now = ctx.currentTime;
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(now);
  src.stop(now + dur + 0.05);
}

export function shot(silent, heavy) {
  if (silent) {
    burst({ freq: 700, dur: 0.12, gain: 0.2 });
    return;
  }
  burst({ freq: 1400, dur: 0.35, gain: heavy ? 1.0 : 0.8 });
  burst({ freq: 160, dur: heavy ? 0.7 : 0.45, gain: heavy ? 1.0 : 0.7 });
}

export function reload() {
  burst({ freq: 3000, dur: 0.05, gain: 0.25, type: 'bandpass', q: 4 });
}

export function empty() {
  burst({ freq: 2000, dur: 0.04, gain: 0.2, type: 'bandpass', q: 6 });
}

export function kill() {
  burst({ freq: 350, dur: 0.2, gain: 0.35 });
}

export function impact() {
  burst({ freq: 900, dur: 0.08, gain: 0.12 });
}
