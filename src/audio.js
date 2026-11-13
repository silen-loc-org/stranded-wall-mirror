let ctx = null;
let noise = null;
let bus = null;
let verb = null;
let lastGroan = 0;
let alarmT = 40;
let volume = 0.9;

const rand = (a, b) => a + Math.random() * (b - a);

// Master volume, 0 to 1. Takes effect right away and again when audio starts.
export function setVolume(v) {
  volume = v * 0.9;
  if (bus) bus.gain.value = volume;
}

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();

  const len = Math.floor(ctx.sampleRate * 0.6);
  noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  // Shared output: everything goes through a light compressor so loud shots
  // don't clip when a dozen zombies groan at once.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 3;
  comp.connect(ctx.destination);
  bus = ctx.createGain();
  bus.gain.value = volume;
  bus.connect(comp);

  // Room-style reverb. Shots and impacts send a share of their signal into it,
  // so each gunshot rolls off across the streets instead of stopping dead.
  verb = ctx.createConvolver();
  verb.buffer = impulse(2.8, 3);
  const wet = ctx.createGain();
  wet.gain.value = 0.6;
  verb.connect(wet).connect(comp);

  startWind();
}

function impulse(seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function burst({ freq, dur, gain, type = 'lowpass', q = 1, delay = 0, wet = 0.25 }) {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(g).connect(bus);
  if (wet > 0) {
    const send = ctx.createGain();
    send.gain.value = wet;
    g.connect(send).connect(verb);
  }
  src.start(start);
  src.stop(start + dur + 0.05);
}

function sweep({ type = 'sine', f0, f1, dur, gain, delay = 0, wet = 0.2 }) {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, start);
  osc.frequency.exponentialRampToValueAtTime(f1, start + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(bus);
  if (wet > 0) {
    const send = ctx.createGain();
    send.gain.value = wet;
    g.connect(send).connect(verb);
  }
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

export function shot({ silent, heavy, rail }) {
  if (rail) {
    // Capacitor discharge: a falling whine and a sharp crack.
    sweep({ type: 'sawtooth', f0: 2400, f1: 120, dur: 0.45, gain: 0.12, wet: 0.3 });
    burst({ freq: 6000, dur: 0.08, gain: 0.45, type: 'highpass', wet: 0.35 });
    burst({ freq: 180, dur: 0.6, gain: 0.8, wet: 0.45 });
    return;
  }
  if (silent) {
    burst({ freq: 700, dur: 0.12, gain: 0.2, wet: 0.05 });
    burst({ freq: 2200, dur: 0.03, gain: 0.06, type: 'bandpass', q: 3, wet: 0 });
    return;
  }
  burst({ freq: 1400, dur: 0.35, gain: heavy ? 1.0 : 0.8, wet: 0.35 });
  burst({ freq: 160, dur: heavy ? 0.7 : 0.45, gain: heavy ? 1.0 : 0.7, wet: 0.45 });
}

// Bolt-action cycling: the bolt lifts, then slams home a moment later.
export function bolt(delay = 0) {
  burst({ freq: 1900, dur: 0.05, gain: 0.22, type: 'bandpass', q: 2, delay, wet: 0 });
  burst({ freq: 420, dur: 0.09, gain: 0.18, delay: delay + 0.04, wet: 0.05 });
}

// A spent case hitting the ground.
export function casing(delay = 0) {
  burst({ freq: rand(3600, 5400), dur: 0.03, gain: 0.07, type: 'bandpass', q: 5, delay, wet: 0.12 });
}

// Magazine release at the start of a reload.
export function reload() {
  burst({ freq: 900, dur: 0.06, gain: 0.3, type: 'bandpass', q: 3, wet: 0 });
}

// Magazine seated when the reload finishes.
export function magIn() {
  burst({ freq: 1200, dur: 0.05, gain: 0.3, type: 'bandpass', q: 4, wet: 0.05 });
  burst({ freq: 300, dur: 0.12, gain: 0.35, delay: 0.06, wet: 0.1 });
}

export function empty() {
  burst({ freq: 2000, dur: 0.04, gain: 0.2, type: 'bandpass', q: 6, wet: 0 });
}

// A body dropping: low thump and a short, dull fall after it.
export function kill() {
  burst({ freq: 350, dur: 0.2, gain: 0.35, wet: 0.15 });
  burst({ freq: 140, dur: 0.22, gain: 0.4, delay: 0.12, wet: 0.2 });
}

// Solid surface hit: brick, glass and steel all ring a little differently.
export function impact() {
  burst({ freq: rand(700, 1600), dur: 0.07, gain: 0.14, type: 'bandpass', q: 1.2, wet: 0.2 });
}

// Bullet hitting a body: a wet thud, not a crack.
export function thud() {
  burst({ freq: 260, dur: 0.14, gain: 0.45, wet: 0.1 });
  burst({ freq: 1800, dur: 0.025, gain: 0.08, type: 'highpass', wet: 0 });
}

// A zombie moaning. Louder when close, panned to where it is relative to you
// (pan: -1 left, 1 right). Rate-limited so a crowd does not turn into noise.
export function groan(dist, pan = 0, loud = 1) {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (now - lastGroan < 0.5) return;
  lastGroan = now;
  const level = loud * 0.3 * Math.max(0.05, 1 - dist / 160);
  if (level < 0.005) return;

  const base = rand(85, 125);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(base * 0.8, now);
  osc.frequency.linearRampToValueAtTime(base * 1.45, now + 0.4);
  osc.frequency.linearRampToValueAtTime(base * 0.9, now + 1.2);

  // Vibrato that makes it sound throaty rather than like a synth tone.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rand(4.5, 6.5);
  const lfoAmt = ctx.createGain();
  lfoAmt.gain.value = base * 0.04;
  lfo.connect(lfoAmt).connect(osc.frequency);

  // Band-pass in the vowel region so it reads as a voice.
  const vowel = ctx.createBiquadFilter();
  vowel.type = 'bandpass';
  vowel.frequency.value = rand(450, 650);
  vowel.Q.value = 2.2;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.exponentialRampToValueAtTime(level, now + 0.18);
  env.gain.setValueAtTime(level * 0.8, now + 0.7);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);

  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));

  osc.connect(vowel).connect(env).connect(panner).connect(bus);
  const send = ctx.createGain();
  send.gain.value = 0.25;
  panner.connect(send).connect(verb);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + 1.4);
  lfo.stop(now + 1.4);
}

// Hot, close kill: a short grunt that sits in front of you.
export function deathMoan() {
  groan(0, 0, 1.4);
}

function startWind() {
  const seconds = 4;
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // Brown noise, with fades at both ends so the loop point does not click.
  let last = 0;
  const fade = Math.floor(ctx.sampleRate * 0.25);
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    const edge = Math.min(1, i / fade, (len - i) / fade);
    d[i] = last * 3.5 * edge;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 650;
  lp.Q.value = 0.5;
  const g = ctx.createGain();
  g.gain.value = 0.11;
  src.connect(lp).connect(g).connect(bus);

  // Gusts: slow swells in volume and in how much high end gets through.
  const gust = ctx.createOscillator();
  gust.frequency.value = 0.06;
  const gustAmt = ctx.createGain();
  gustAmt.gain.value = 0.05;
  gust.connect(gustAmt).connect(g.gain);
  const tone = ctx.createOscillator();
  tone.frequency.value = 0.037;
  const toneAmt = ctx.createGain();
  toneAmt.gain.value = 260;
  tone.connect(toneAmt).connect(lp.frequency);

  src.start();
  gust.start();
  tone.start();
}

// Called every frame. Occasionally a car alarm goes off somewhere far away.
export function tickAmbient(dt) {
  if (!ctx) return;
  alarmT -= dt;
  if (alarmT > 0) return;
  alarmT = rand(50, 120);
  carAlarm();
}

function carAlarm() {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1100;
  const sweeps = 7;
  for (let i = 0; i < sweeps; i++) {
    const t = now + i * 0.42;
    osc.frequency.setValueAtTime(820, t);
    osc.frequency.linearRampToValueAtTime(1280, t + 0.4);
  }
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.035, now + 0.4);
  g.gain.setValueAtTime(0.035, now + sweeps * 0.42 - 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, now + sweeps * 0.42);
  osc.connect(lp).connect(g);
  g.connect(bus);
  const send = ctx.createGain();
  send.gain.value = 0.6;
  g.connect(send).connect(verb);
  osc.start(now);
  osc.stop(now + sweeps * 0.42 + 0.05);
}
