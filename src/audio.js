let ctx = null;
let noise = null;
let bus = null;
let verb = null;
let echo = null;
let lastGroan = 0;
let alarmT = 40;
let volume = 0.7;

const rand = (a, b) => a + Math.random() * (b - a);

// Master volume, 0 to 1. Takes effect right away and again when audio starts.
export function setVolume(v) {
  volume = v * 0.7;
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

  // Long white-noise buffer. Each burst reads it from a random spot (see burst),
  // so no two shots or impacts share the same noise.
  const len = Math.floor(ctx.sampleRate * 2);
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

  // Shared echo for distant sounds. Repeats fade out and get duller each time,
  // like sound bouncing off buildings a long way off.
  echo = ctx.createDelay(1);
  echo.delayTime.value = 0.27;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.4;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 1800;
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.5;
  echo.connect(echoTone);
  echoTone.connect(feedback).connect(echo);
  echoTone.connect(echoOut).connect(verb);
  echoOut.connect(bus);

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
  // Random start point and a little pitch wobble, so repeated sounds differ.
  src.playbackRate.value = rand(0.92, 1.08);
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
  src.start(start, rand(0, noise.duration - 1));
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
  const level = loud * 0.2 * Math.max(0.05, 1 - dist / 160);
  if (level < 0.005) return;

  // Every moan gets its own length, pitch contour, vibrato and vowel.
  const dur = rand(0.9, 1.6);
  const peak = now + dur * rand(0.25, 0.5);
  const base = rand(80, 130);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(base * rand(0.7, 0.85), now);
  osc.frequency.linearRampToValueAtTime(base * rand(1.3, 1.55), peak);
  osc.frequency.linearRampToValueAtTime(base * rand(0.8, 1), now + dur);

  // Vibrato that makes it sound throaty rather than like a synth tone.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rand(4, 7);
  const lfoAmt = ctx.createGain();
  lfoAmt.gain.value = base * rand(0.02, 0.07);
  lfo.connect(lfoAmt).connect(osc.frequency);

  // Two band-passes in the vowel region so it reads as a voice. Their centres
  // are random, so one moan can sound like "oo" and the next like "ah".
  const vowel = ctx.createBiquadFilter();
  vowel.type = 'bandpass';
  vowel.frequency.value = rand(400, 650);
  vowel.Q.value = rand(1.8, 2.8);
  const formant = ctx.createBiquadFilter();
  formant.type = 'bandpass';
  formant.frequency.value = rand(900, 1400);
  formant.Q.value = 3;
  const formantAmt = ctx.createGain();
  formantAmt.gain.value = rand(0.2, 0.5);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.exponentialRampToValueAtTime(level, now + 0.15 + dur * 0.1);
  env.gain.setValueAtTime(level * 0.8, now + dur * 0.55);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));

  osc.connect(vowel).connect(env);
  osc.connect(formant).connect(formantAmt).connect(env);
  env.connect(panner).connect(bus);
  const send = ctx.createGain();
  send.gain.value = 0.25;
  panner.connect(send).connect(verb);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + dur + 0.1);
  lfo.stop(now + dur + 0.1);
}

// Hot, close kill: a short grunt that sits in front of you.
export function deathMoan() {
  groan(0, 0, 1.4);
}

function brownBuffer(seconds) {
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
  return buf;
}

// One wind layer. Its loop length and gust rate are set apart from the other
// layer's, so the combined sound takes a long time to line up with itself.
function windLayer(seconds, level, gustHz, toneHz) {
  const src = ctx.createBufferSource();
  src.buffer = brownBuffer(seconds);
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 650;
  lp.Q.value = 0.5;
  const g = ctx.createGain();
  g.gain.value = level;
  src.connect(lp).connect(g).connect(bus);

  // Gusts: slow swells in volume and in how much high end gets through.
  // Each starts at a random point in its cycle.
  const gust = ctx.createOscillator();
  gust.frequency.value = gustHz;
  const gustAmt = ctx.createGain();
  gustAmt.gain.value = level * 0.45;
  gust.connect(gustAmt).connect(g.gain);
  const tone = ctx.createOscillator();
  tone.frequency.value = toneHz;
  const toneAmt = ctx.createGain();
  toneAmt.gain.value = 220;
  tone.connect(toneAmt).connect(lp.frequency);

  src.start();
  gust.start(ctx.currentTime + rand(0, 1 / gustHz));
  tone.start(ctx.currentTime + rand(0, 1 / toneHz));
}

function startWind() {
  windLayer(11.3, 0.06, 0.06, 0.037);
  windLayer(7.7, 0.04, 0.047, 0.023);
}

// Called every frame. Occasionally a car alarm goes off somewhere far away.
export function tickAmbient(dt) {
  if (!ctx) return;
  alarmT -= dt;
  if (alarmT > 0) return;
  alarmT = rand(50, 120);
  carAlarm();
}

// A siren a long way off: quiet, dulled by distance, with echo and room sound
// and no direct edge. Pitch and length change a little each time.
function carAlarm() {
  const now = ctx.currentTime;
  const sweeps = Math.floor(rand(6, 9));
  const period = rand(0.38, 0.46);
  const total = sweeps * period;
  const lo = rand(760, 880);
  const hi = lo * rand(1.4, 1.6);
  const osc = ctx.createOscillator();
  osc.type = 'square';
  for (let i = 0; i < sweeps; i++) {
    const t = now + i * period;
    osc.frequency.setValueAtTime(lo, t);
    osc.frequency.linearRampToValueAtTime(hi, t + period * 0.95);
  }
  // Air soaks up the top end, so the lowpass sits well below the tone.
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 600;
  lp.Q.value = 0.8;
  const g = ctx.createGain();
  const level = 0.012;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(level, now + 1.2);
  g.gain.setValueAtTime(level, now + total - 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, now + total);
  osc.connect(lp).connect(g);
  g.connect(bus);
  const room = ctx.createGain();
  room.gain.value = 1.1;
  g.connect(room).connect(verb);
  const echoSend = ctx.createGain();
  echoSend.gain.value = 0.7;
  g.connect(echoSend).connect(echo);
  osc.start(now);
  osc.stop(now + total + 0.05);
}
