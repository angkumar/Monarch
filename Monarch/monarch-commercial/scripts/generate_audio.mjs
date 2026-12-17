#!/usr/bin/env node
/**
 * MONARCH — original score & sound design (2026 rebrand).
 * 100% synthesized with plain Node.js (no samples, no third-party audio assets).
 *
 * Direction: quiet confidence, engineered not cinematic. Warm minimal
 * electronic/acoustic hybrid at 96 BPM in C major / A minor, with soft sub,
 * low-passed pads, sparse felt keys, quiet ticks, rounded soft kicks, clean
 * band-limited whooshes, muted thuds, tiny UI clicks and glass chimes.
 *
 * Outputs:
 *   public/audio/monarch-score.raw.wav         (62.0 s, 48 kHz stereo)
 *   public/audio/monarch-social-score.raw.wav  (15.0 s, 48 kHz stereo)
 * master_audio.mjs applies two-pass loudness mastering and final fades.
 */
import fs from 'node:fs';
import path from 'node:path';

const SR = 48000;
const TAU = Math.PI * 2;
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'audio');
fs.mkdirSync(OUT, {recursive: true});

/* ------------------------------------------------------------------ utils */
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function envASR(t, dur, a, r) {
  if (t < 0 || t > dur) return 0;
  const ai = a > 0 ? smooth(t / a) : 1;
  const ri = r > 0 ? smooth((dur - t) / r) : 1;
  return Math.min(ai, ri);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ mixer */
class Mix {
  constructor(dur) {
    this.dur = dur;
    this.n = Math.round(dur * SR);
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
    this.WL = new Float32Array(this.n);
    this.WR = new Float32Array(this.n);
  }
  addMono(start, dur, fn, opts = {}) {
    const {gain = 1, pan = 0, send = 0} = opts;
    const i0 = Math.max(0, Math.round(start * SR));
    const i1 = Math.min(this.n, Math.round((start + dur) * SR));
    const p = clamp(pan, -1, 1);
    const gl = p > 0 ? 1 - p : 1;
    const gr = p < 0 ? 1 + p : 1;
    for (let i = i0; i < i1; i++) {
      const s = fn((i - i0) / SR) * gain;
      this.L[i] += s * gl;
      this.R[i] += s * gr;
      if (send) {
        this.WL[i] += s * gl * send;
        this.WR[i] += s * gr * send;
      }
    }
  }
  addStereo(start, dur, fn, opts = {}) {
    const {gain = 1, send = 0} = opts;
    const i0 = Math.max(0, Math.round(start * SR));
    const i1 = Math.min(this.n, Math.round((start + dur) * SR));
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      const l = fn(t, 0) * gain;
      const r = fn(t, 1) * gain;
      this.L[i] += l;
      this.R[i] += r;
      if (send) {
        this.WL[i] += l * send;
        this.WR[i] += r * send;
      }
    }
  }
}

/* --------------------------------------------------------------- reverb */
// Tight, dry-ish room. Low feedback keeps the mix clean; product UI stays legible.
function reverbChannel(input, n, offset) {
  const combs = [1214, 1292, 1389, 1475, 1547, 1622, 1694, 1759].map((d) => d + offset);
  const allp = [605, 480, 371, 245];
  const acc = new Float32Array(n);
  const fb = 0.78;
  const damp = 0.34;
  const hp = new Float32Array(n);
  let lp = 0;
  const hpA = 0.02;
  for (let i = 0; i < n; i++) {
    const x = input[i];
    lp += hpA * (x - lp);
    hp[i] = x - lp;
  }
  for (const d of combs) {
    const buf = new Float32Array(d);
    let idx = 0;
    let filt = 0;
    for (let i = 0; i < n; i++) {
      const y = buf[idx];
      filt = y * (1 - damp) + filt * damp;
      buf[idx] = hp[i] + filt * fb;
      idx++;
      if (idx >= d) idx = 0;
      acc[i] += y;
    }
  }
  const inv = 1 / combs.length;
  for (let i = 0; i < n; i++) acc[i] *= inv;
  let sig = acc;
  const apFb = 0.5;
  for (const d of allp) {
    const buf = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < n; i++) {
      const bufout = buf[idx];
      const x = sig[i];
      buf[idx] = x + bufout * apFb;
      sig[i] = bufout - x;
      idx++;
      if (idx >= d) idx = 0;
    }
  }
  return sig;
}

/* ------------------------------------------------------------- instruments */
function addPad(mix, notes, start, dur, opt = {}) {
  const {gain = 0.05, send = 0.26, attack = 0.6, release = 0.9, width = 0.5, bright = 0.8, seed = 7} = opt;
  const rng = mulberry32(seed);
  const detunes = [-5.0, 4.5];
  const coefs = [1, 0.3 * bright, 0.12 * bright, 0.045 * bright];
  const norm = detunes.length * coefs.reduce((a, b) => a + b, 0);
  notes.forEach((m, idx) => {
    const f = midi(m);
    const phases = [rng() * TAU, rng() * TAU];
    const lfoPh = rng() * TAU;
    let pan = (idx % 2 === 0 ? -1 : 1) * width * (0.3 + 0.55 * rng());
    if (m < 54) pan *= 0.35;
    mix.addMono(
      start,
      dur,
      (t) => {
        const env = envASR(t, dur, attack, release);
        if (env <= 0) return 0;
        const lfo = 0.92 + 0.08 * Math.sin(TAU * 0.11 * t + lfoPh);
        let s = 0;
        for (let v = 0; v < 2; v++) {
          const w = TAU * f * Math.pow(2, detunes[v] / 1200);
          const ph = phases[v];
          s +=
            coefs[0] * Math.sin(w * t + ph) +
            coefs[1] * Math.sin(w * 2.002 * t + ph * 1.7) +
            coefs[2] * Math.sin(w * 3.005 * t + ph * 2.3) +
            coefs[3] * Math.sin(w * 4.009 * t + ph * 3.1);
        }
        return (env * lfo * s) / norm;
      },
      {gain, pan, send},
    );
  });
}

// Felt keys: soft, rounded pluck with restrained upper partials.
function addFelt(mix, note, start, gain = 0.038, pan = 0, opt = {}) {
  const {dur = 3.0, tau = 1.15, bright = 0.62, send = 0.3, seed = 11} = opt;
  const f = midi(note);
  const rng = mulberry32(seed + note * 13);
  const partials = [
    {r: 1, a: 1, tau: 1.0, ph: 0},
    {r: 2.001, a: 0.36 * bright, tau: 0.6, ph: rng() * TAU},
    {r: 3.006, a: 0.14 * bright, tau: 0.4, ph: rng() * TAU},
    {r: 4.015, a: 0.05 * bright, tau: 0.26, ph: rng() * TAU},
  ];
  const norm = partials.reduce((a, p) => a + p.a, 0);
  mix.addMono(
    start,
    dur,
    (t) => {
      const att = 1 - Math.exp(-t / 0.006);
      let s = 0;
      for (const p of partials) {
        s += p.a * Math.exp(-t / (tau * p.tau)) * Math.sin(TAU * f * p.r * t + p.ph);
      }
      s += 0.1 * Math.exp(-t / 0.09) * Math.sin(TAU * f * t);
      return (att * s) / norm;
    },
    {gain, pan, send},
  );
}

function addChime(mix, note, start, opt = {}) {
  const {gain = 0.016, pan = 0, dur = 4.0, tau = 1.6, send = 0.42, seed = 21} = opt;
  const f = midi(note);
  const rng = mulberry32(seed + note * 17);
  const partials = [
    {r: 1, a: 1, tf: 1, ph: 0},
    {r: 2.756, a: 0.24, tf: 0.6, ph: rng() * TAU},
    {r: 5.404, a: 0.08, tf: 0.36, ph: rng() * TAU},
    {r: 8.933, a: 0.03, tf: 0.22, ph: rng() * TAU},
  ];
  const norm = partials.reduce((a, p) => a + p.a, 0);
  mix.addMono(
    start,
    dur,
    (t) => {
      const att = 1 - Math.exp(-t / 0.0025);
      let s = 0;
      for (const p of partials) {
        s += p.a * Math.exp(-t / (tau * p.tf)) * Math.sin(TAU * f * p.r * t + p.ph);
      }
      return (att * s) / norm;
    },
    {gain, pan, send},
  );
}

function addBass(mix, note, start, dur, opt = {}) {
  const {gain = 0.09, attack = 0.04, release = 0.3, send = 0.03, drive = 1.15} = opt;
  const f = midi(note);
  mix.addMono(
    start,
    dur,
    (t) => {
      const env = envASR(t, dur, attack, release);
      if (env <= 0) return 0;
      const x = Math.sin(TAU * f * t) + 0.18 * Math.sin(TAU * 2 * f * t + 0.3) + 0.1 * Math.sin(TAU * 0.5 * f * t);
      return (env * Math.tanh(drive * x)) / Math.tanh(drive);
    },
    {gain, pan: 0, send},
  );
}

function addSub(mix, start, dur, note, opt = {}) {
  const {gain = 0.045, attack = 0.3, release = 0.8, send = 0.02} = opt;
  const f = midi(note);
  mix.addMono(
    start,
    dur,
    (t) => {
      const env = envASR(t, dur, attack, release);
      if (env <= 0) return 0;
      return env * (Math.sin(TAU * f * t) + 0.16 * Math.sin(TAU * 2 * f * t + 0.2));
    },
    {gain, pan: 0, send},
  );
}

// Soft rounded kick. Low gain, short pitch drop, very little click.
function addKick(mix, start, opt = {}) {
  const {gain = 0.055, send = 0.03, f0 = 47, sweep = 1.2, tau = 0.07, click = 0.15} = opt;
  const rng = mulberry32(919 + Math.round(start * 1000));
  let clickLp = 0;
  mix.addMono(
    start,
    0.8,
    (t) => {
      const att = 1 - Math.exp(-t / 0.003);
      const env = att * (0.72 * Math.exp(-t / (tau * 2.1)) + 0.28 * Math.exp(-t / (tau * 5.5)));
      const phase = TAU * f0 * (t + sweep * tau * (1 - Math.exp(-t / tau)));
      const n = rng() * 2 - 1;
      clickLp += 0.22 * (n - clickLp);
      const c = clickLp * Math.exp(-t / 0.006) * click;
      return env * Math.sin(phase) * 0.92 + c;
    },
    {gain, pan: 0, send},
  );
}

// Quiet closed tick / hat.
function addTick(mix, start, opt = {}) {
  const {gain = 0.01, pan = 0, send = 0.14, decay = 0.011, tone = 0, seed = 31} = opt;
  const rng = mulberry32(seed + Math.round(start * 10000));
  let lp = 0;
  mix.addMono(
    start,
    0.08,
    (t) => {
      const n = rng() * 2 - 1;
      lp += 0.3 * (n - lp);
      const hp = n - lp;
      const env = Math.exp(-t / decay);
      return hp * env + (tone ? tone * Math.sin(TAU * 1000 * t) * Math.exp(-t / 0.022) : 0);
    },
    {gain, pan, send},
  );
}

// Soft muted thud for chapter transitions and statement entries.
function addThud(mix, start, opt = {}) {
  const {gain = 0.04, f = 128, decay = 0.1, pan = 0, send = 0.07} = opt;
  mix.addMono(
    start,
    0.7,
    (t) => {
      const att = 1 - Math.exp(-t / 0.004);
      const env = att * Math.exp(-t / decay);
      const phase = TAU * f * (t + 0.35 * 0.03 * (1 - Math.exp(-t / 0.03)));
      return env * (Math.sin(phase) + 0.14 * Math.sin(TAU * 2.02 * f * t) * Math.exp(-t / 0.04));
    },
    {gain, pan, send},
  );
}

// Tiny realistic UI click.
function addClick(mix, start, opt = {}) {
  const {gain = 0.022, pan = 0.05, freq = 1350, send = 0.1} = opt;
  const rng = mulberry32(777 + Math.round(start * 1000));
  let lp = 0;
  mix.addMono(
    start,
    0.12,
    (t) => {
      const att = 1 - Math.exp(-t / 0.0008);
      const blip = Math.sin(TAU * freq * t) * Math.exp(-t / 0.006) + 0.45 * Math.sin(TAU * freq * 2.01 * t) * Math.exp(-t / 0.0035);
      const n = rng() * 2 - 1;
      lp += 0.25 * (n - lp);
      const noise = (n - lp) * Math.exp(-t / 0.004);
      return att * (blip * 0.55 + noise * 0.35);
    },
    {gain, pan, send},
  );
}

// Small tonal blip for counters, bars and list rows.
function addBlip(mix, start, opt = {}) {
  const {gain = 0.012, freq = 880, pan = 0, decay = 0.065, send = 0.2, partial = 0.16} = opt;
  mix.addMono(
    start,
    decay * 5 + 0.1,
    (t) => {
      const att = 1 - Math.exp(-t / 0.002);
      const env = att * Math.exp(-t / decay);
      return env * (Math.sin(TAU * freq * t) + partial * Math.sin(TAU * freq * 2 * t) * Math.exp(-t / (decay * 0.4)));
    },
    {gain, pan, send},
  );
}

// Warm, soft arrival. No big boom: short sub bloom plus a low-passed noise breath.
function addArrival(mix, start, opt = {}) {
  const {gain = 0.16, note = 36, long = 1.2, noise = 0.09, seed = 51} = opt;
  const f = midi(note);
  mix.addMono(
    start,
    3.2,
    (t) => {
      const att = 1 - Math.exp(-t / 0.005);
      const env = att * (0.68 * Math.exp(-t / 0.28) + 0.32 * Math.exp(-t / long));
      return env * Math.sin(TAU * f * t);
    },
    {gain, pan: 0, send: 0.1},
  );
  const rngs = [mulberry32(seed), mulberry32(seed + 77)];
  const states = [{lp: 0}, {lp: 0}];
  const a = 1 - Math.exp((-TAU * 700) / SR);
  mix.addStereo(
    start,
    0.9,
    (t, ch) => {
      const rng = rngs[ch];
      const st = states[ch];
      const n = rng() * 2 - 1;
      st.lp += a * (n - st.lp);
      const env = (1 - Math.exp(-t / 0.005)) * Math.exp(-t / 0.2);
      return st.lp * 1.6 * env;
    },
    {gain: gain * noise * 1.4, send: 0.2},
  );
}

function addWhoosh(mix, start, dur, opt = {}) {
  const {
    gain = 0.05,
    f0 = 420,
    f1 = 3600,
    peakAt = 0.82,
    send = 0.2,
    pan0 = -0.25,
    pan1 = 0.25,
    q = 1.2,
    curve = 1.5,
    seed = 41,
  } = opt;
  const i0 = Math.max(0, Math.round(start * SR));
  const i1 = Math.min(mix.n, Math.round((start + dur) * SR));
  const rng = mulberry32(seed);
  let low = 0;
  let band = 0;
  const damp = 1 / q;
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    const u = t / dur;
    const fc = f0 * Math.pow(f1 / f0, smooth(u));
    const f = 2 * Math.sin((Math.PI * Math.min(fc, 9000)) / SR);
    const e = u < peakAt ? Math.pow(smooth(u / peakAt), curve) : Math.pow(smooth((1 - u) / (1 - peakAt)), 1.05);
    const pan = pan0 + (pan1 - pan0) * smooth(u);
    const gl = pan > 0 ? 1 - pan : 1;
    const gr = pan < 0 ? 1 + pan : 1;
    const n = rng() * 2 - 1;
    for (let k = 0; k < 2; k++) {
      low += f * band;
      const high = n - low - damp * band;
      band += f * high;
    }
    const s = band * e * gain * 0.75;
    mix.L[i] += s * gl;
    mix.R[i] += s * gr;
    if (send) {
      mix.WL[i] += s * gl * send;
      mix.WR[i] += s * gr * send;
    }
  }
}

function addSweepTone(mix, start, dur, opt = {}) {
  const {gain = 0.014, f0 = 196, f1 = 392, attack = 0.2, pan = 0, send = 0.22, trem = 5} = opt;
  const glide = Math.log(f1 / f0);
  const phaseAt = (t) => (TAU * f0 * (Math.exp(glide * (t / dur)) - 1)) / (glide / dur || 1);
  mix.addMono(
    start,
    dur,
    (t) => {
      const u = t / dur;
      const env = Math.pow(smooth(u / Math.max(0.05, attack / dur)), 1.2) * (1 - smooth((u - 0.94) / 0.06));
      const p = phaseAt(t);
      const modulation = 0.88 + 0.12 * Math.sin(TAU * (trem * (0.6 + 0.8 * u)) * t);
      return env * modulation * (Math.sin(p) + 0.22 * Math.sin(2 * p + 0.4) + 0.08 * Math.sin(3 * p));
    },
    {gain, pan, send},
  );
}

function addAir(mix, start, dur, opt = {}) {
  const {gain = 0.0045, send = 0.1, seed = 61} = opt;
  const rngs = [mulberry32(seed), mulberry32(seed + 99)];
  const states = [
    {a: 0, b: 0},
    {a: 0, b: 0},
  ];
  const aA = 1 - Math.exp((-TAU * 4200) / SR);
  const aB = 1 - Math.exp((-TAU * 420) / SR);
  mix.addStereo(
    start,
    dur,
    (t, ch) => {
      const n = rngs[ch]() * 2 - 1;
      const st = states[ch];
      st.a += aA * (n - st.a);
      st.b += aB * (n - st.b);
      const env = envASR(t, dur, Math.min(1.4, dur * 0.3), Math.min(1.8, dur * 0.3));
      const drift = 0.8 + 0.2 * Math.sin(TAU * 0.06 * t + ch * 2.1);
      return (st.a - st.b) * 2.2 * env * drift;
    },
    {gain, send},
  );
}

/* ------------------------------------------------------------- harmony */
const CH = {
  Cadd9: [48, 52, 55, 62, 67],
  Am7: [45, 52, 55, 60, 64],
  Fmaj9: [41, 45, 48, 52, 55, 60],
  FmajOpen: [53, 57, 60, 64, 67],
  G6: [43, 47, 50, 55, 59, 64],
  Cmaj9: [48, 52, 55, 59, 62, 67],
};
const HIGH = {
  Cadd9: [67, 74, 79],
  Am7: [64, 72, 76],
  Fmaj9: [65, 72, 76],
  FmajOpen: [69, 72, 76],
  G6: [67, 71, 76],
  Cmaj9: [67, 72, 76, 79],
};
const CHROOT = {Cadd9: 36, Am7: 33, Fmaj9: 41, FmajOpen: 41, G6: 43, Cmaj9: 36};

function addChord(mix, name, start, dur, opt = {}) {
  const {
    padGain = 0.05,
    highGain = 0.012,
    bassGain = 0.09,
    padAttack = 0.3,
    padRelease = 0.55,
    bassDur = null,
    high = true,
    send = 0.27,
    seed = 100,
  } = opt;
  addPad(mix, CH[name], start, dur, {
    gain: padGain,
    attack: padAttack,
    release: padRelease,
    seed,
    bright: 0.8,
    send,
  });
  if (high) {
    addPad(mix, HIGH[name], start + 0.05, Math.max(0.4, dur - 0.1), {
      gain: highGain,
      attack: Math.max(0.45, padAttack + 0.15),
      release: padRelease,
      width: 0.68,
      send: send + 0.04,
      bright: 0.72,
      seed: seed + 17,
    });
  }
  if (bassGain > 0) {
    addBass(mix, CHROOT[name], start + 0.02, bassDur ?? Math.max(0.5, dur - 0.45), {
      gain: bassGain,
      attack: 0.04,
      release: 0.3,
    });
  }
}

/* ------------------------------------------------------------- finalizing */
function writeWav(file, L, R) {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const l = clamp(L[i], -1, 1);
    const r = clamp(R[i], -1, 1);
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(file, buf);
}

function finalize(mix, {fadeIn, fadeOutStart, fadeOutEnd, targetPeak = 0.9, file}) {
  console.log('  reverb…');
  const wetL = reverbChannel(mix.WL, mix.n, 0);
  const wetR = reverbChannel(mix.WR, mix.n, 23);
  const L = new Float32Array(mix.n);
  const R = new Float32Array(mix.n);
  const wetGain = 0.65;
  let peak = 0;
  let rms = 0;
  for (let i = 0; i < mix.n; i++) {
    const t = i / SR;
    let g = 1;
    if (fadeIn > 0 && t < fadeIn) g *= smooth(t / fadeIn);
    if (t > fadeOutStart) g *= 1 - smooth((t - fadeOutStart) / (fadeOutEnd - fadeOutStart));
    const l = (mix.L[i] + wetGain * wetL[i]) * g;
    const r = (mix.R[i] + wetGain * wetR[i]) * g;
    L[i] = l;
    R[i] = r;
    const a = Math.max(Math.abs(l), Math.abs(r));
    if (a > peak) peak = a;
    rms += l * l + r * r;
  }
  const scale = targetPeak / (peak || 1);
  for (let i = 0; i < mix.n; i++) {
    L[i] *= scale;
    R[i] *= scale;
  }
  writeWav(file, L, R);
  console.log(`  raw peak ${peak.toFixed(3)} → scaled ${targetPeak}; rms ${(Math.sqrt(rms / (2 * mix.n)) * scale).toFixed(4)}; wrote ${path.basename(file)}`);
}

/* ------------------------------------------------------------- main film */
function renderMain() {
  console.log('Rendering main film score (62.0 s)…');
  const mix = new Mix(62.0);
  addAir(mix, 0.0, 62.0, {gain: 0.0042, seed: 61});

  /* ---- 0.0–7.0 · Opening ---- */
  addPad(mix, CH.FmajOpen, 0.35, 6.7, {gain: 0.05, attack: 1.2, release: 0.9, send: 0.3, bright: 0.78, seed: 3});
  addPad(mix, HIGH.FmajOpen, 1.4, 5.4, {gain: 0.011, attack: 1.4, release: 0.9, width: 0.68, send: 0.34, bright: 0.7, seed: 4});
  addSub(mix, 0.3, 6.7, 41, {gain: 0.042, attack: 0.9, release: 0.9});
  [0.43, 0.8, 1.17].forEach((t, i) =>
    addTick(mix, t, {gain: 0.012, pan: i === 1 ? 0.18 : -0.12, send: 0.16, decay: 0.011, seed: 20 + i}),
  );
  [
    [1.5, 72],
    [2.8, 67],
    [4.1, 76],
  ].forEach(([t, n], i) => addFelt(mix, n, t, 0.038 - i * 0.002, i % 2 === 0 ? -0.16 : 0.16));
  addWhoosh(mix, 6.45, 0.55, {gain: 0.04, f0: 420, f1: 3000, peakAt: 0.82, send: 0.16, pan0: -0.25, pan1: 0.25, seed: 5});
  addThud(mix, 7.0, {gain: 0.035, f: 120, decay: 0.1});

  /* ---- 7.0–16.5 · Problem ---- */
  addChord(mix, 'Am7', 7.08, 7.3, {padGain: 0.048, highGain: 0.01, bassGain: 0, padAttack: 0.7, padRelease: 0.9, seed: 30, send: 0.27});
  addSub(mix, 7.1, 7.25, 33, {gain: 0.044, attack: 0.35, release: 0.9});
  for (let k = 0; k < 24; k++) {
    const t = 7.35 + k * 0.3125;
    if (t > 14.05) break;
    const off = k % 2 === 1;
    addTick(mix, t, {gain: off ? 0.012 : 0.007, pan: off ? 0.22 : -0.22, send: 0.15, decay: 0.011, seed: 70 + k});
  }
  for (let t = 8.25; t < 14.05; t += 1.25) {
    addKick(mix, t, {gain: 0.038, f0: 46, tau: 0.075, click: 0.12, send: 0.02});
  }
  [
    [7.33, 0.045],
    [8.33, 0.035],
    [9.83, 0.035],
    [11.4, 0.04],
  ].forEach(([t, g], i) => addThud(mix, t, {gain: g, f: 125 + i * 7, decay: 0.1, pan: i % 2 === 0 ? -0.1 : 0.1}));
  // Headline swap at 14.37: gather whoosh and a warm Fmaj9 lift.
  addWhoosh(mix, 14.15, 0.95, {gain: 0.06, f0: 280, f1: 5600, peakAt: 0.94, send: 0.28, pan0: -0.3, pan1: 0.3, seed: 140});
  addChord(mix, 'Fmaj9', 14.35, 2.2, {padGain: 0.052, highGain: 0.012, bassGain: 0, padAttack: 0.4, padRelease: 0.6, seed: 31});
  addSub(mix, 14.38, 2.1, 41, {gain: 0.045, attack: 0.2, release: 0.6});
  addTick(mix, 14.37, {gain: 0.014, pan: 0.1, send: 0.18, decay: 0.012, seed: 143});
  // Light riser into 16.5.
  addWhoosh(mix, 15.68, 0.82, {gain: 0.05, f0: 360, f1: 5400, peakAt: 0.94, send: 0.28, pan0: -0.2, pan1: 0.2, seed: 157});
  addSweepTone(mix, 15.72, 0.78, {gain: 0.014, f0: 261.6, f1: 392, send: 0.25, trem: 5});

  /* ---- 16.5–23.0 · Meet MONARCH ---- */
  addArrival(mix, 16.5, {gain: 0.16, note: 36, long: 1.2, noise: 0.09, seed: 165});
  addChord(mix, 'Cadd9', 16.5, 3.0, {padGain: 0.056, highGain: 0.013, bassGain: 0.09, padAttack: 0.22, padRelease: 0.55, seed: 200, bassDur: 2.3});
  addChord(mix, 'Fmaj9', 19.2, 2.4, {padGain: 0.052, highGain: 0.012, bassGain: 0.085, padAttack: 0.3, padRelease: 0.5, seed: 201, bassDur: 1.8});
  addChord(mix, 'G6', 21.2, 2.1, {padGain: 0.052, highGain: 0.012, bassGain: 0.085, padAttack: 0.3, padRelease: 0.55, seed: 202, bassDur: 1.6});
  addChime(mix, 84, 16.65, {gain: 0.017, pan: -0.18, seed: 11});
  addChime(mix, 88, 18.75, {gain: 0.011, pan: 0.2, seed: 12});
  [
    [17.19, 67],
    [18.13, 72],
    [19.7, 76],
    [20.95, 72],
    [22.1, 67],
  ].forEach(([t, n], i) => addFelt(mix, n, t, i === 2 ? 0.04 : 0.036, i % 2 === 0 ? -0.16 : 0.16));
  for (let t = 18.8; t < 22.9; t += 1.25) {
    addKick(mix, t, {gain: 0.04, f0: 47, tau: 0.07, click: 0.12, send: 0.025});
  }
  for (let k = 0; k < 16; k++) {
    const t = 18.8 + k * 0.3125;
    if (t > 22.85) break;
    const off = k % 2 === 1;
    addTick(mix, t, {gain: off ? 0.01 : 0.006, pan: off ? 0.24 : -0.24, send: 0.15, decay: 0.011, seed: 180 + k});
  }
  addWhoosh(mix, 22.55, 0.45, {gain: 0.034, f0: 500, f1: 4200, peakAt: 0.85, send: 0.18, pan0: -0.25, pan1: 0.25, seed: 225});

  /* ---- 23.0–47.0 · Product chapters (steady 96 BPM pulse) ---- */
  addArrival(mix, 23.0, {gain: 0.14, note: 36, long: 1.1, noise: 0.07, seed: 230});
  const productChords = ['Cadd9', 'Am7', 'Fmaj9', 'G6', 'Cadd9', 'Am7', 'Fmaj9', 'G6', 'Cadd9', 'Am7'];
  productChords.forEach((name, b) => {
    addChord(mix, name, 23.0 + b * 2.5, 2.85, {
      padGain: 0.05,
      highGain: 0.011,
      bassGain: 0.092,
      padAttack: 0.22,
      padRelease: 0.55,
      seed: 210 + b,
    });
  });
  for (let t = 23.0; t < 46.95; t += 1.25) {
    addKick(mix, t, {gain: 0.055, f0: 47, tau: 0.068, click: 0.16, send: 0.03});
  }
  for (let k = 0; k < 78; k++) {
    const t = 23.0 + k * 0.3125;
    if (t > 46.9) break;
    const off = k % 2 === 1;
    const phase = (t - 23) / 24;
    addTick(mix, t, {
      gain: (off ? 0.0115 : 0.0062) * (0.85 + 0.15 * Math.sin(phase * Math.PI)),
      pan: off ? 0.25 : -0.25,
      send: 0.14,
      decay: off ? 0.012 : 0.009,
      seed: 300 + k,
    });
  }
  const productPlucks = [
    [23.625, 72],
    [24.375, 67],
    [25.937, 76],
    [26.875, 74],
    [28.437, 72],
    [29.062, 67],
    [30.312, 64],
    [31.25, 74],
    [32.187, 67],
    [33.125, 72],
    [34.062, 76],
    [35.0, 74],
    [36.25, 67],
    [37.187, 72],
    [38.75, 76],
    [39.375, 74],
    [40.625, 72],
    [41.562, 67],
    [42.812, 76],
    [43.437, 72],
    [44.687, 74],
    [45.312, 67],
    [46.25, 76],
  ];
  productPlucks.forEach(([t, n], i) =>
    addFelt(mix, n, t, 0.04 - (i % 3) * 0.003, i % 2 === 0 ? -0.18 : 0.18, {seed: 500 + i}),
  );
  [27.0, 30.5, 35.5, 38.5, 41.5, 44.0].forEach((t, i) =>
    addWhoosh(mix, t - 0.28, 0.34, {gain: 0.03, f0: 520, f1: 3600, peakAt: 0.8, send: 0.2, pan0: -0.22, pan1: 0.22, seed: 700 + i}),
  );
  [27.0, 30.5, 35.5, 38.5, 41.5, 44.0].forEach((t) => addThud(mix, t, {gain: 0.04, f: 128, decay: 0.085, send: 0.06}));
  // Reconciliation: cursor UI click then drawer slide.
  addClick(mix, 32.47, {gain: 0.026, pan: 0.12, send: 0.12});
  addWhoosh(mix, 32.55, 0.4, {gain: 0.04, f0: 320, f1: 1400, peakAt: 0.38, send: 0.16, pan0: 0.35, pan1: -0.1, seed: 325});
  // Findings rows and total.
  [784, 880, 988, 1047].forEach((freq, i) =>
    addBlip(mix, 36.0 + i * 0.3, {gain: 0.011, freq, pan: -0.12 + i * 0.08, decay: 0.06, send: 0.2}),
  );
  addChime(mix, 84, 37.5, {gain: 0.015, pan: 0.1, seed: 375});
  addThud(mix, 37.5, {gain: 0.035, f: 125, decay: 0.1});
  // Expense bars rising.
  [784, 880, 988, 1047, 1175, 1319, 1568].forEach((freq, i) =>
    addBlip(mix, 38.93 + [0, 0.14, 0.27, 0.4, 0.54, 0.67, 0.8][i], {
      gain: 0.011 + i * 0.0006,
      freq,
      pan: -0.2 + i * 0.065,
      decay: 0.05,
      send: 0.22,
    }),
  );
  // Revenue progress bar and assistant cited answer.
  addBlip(mix, 42.17, {gain: 0.012, freq: 523.25, decay: 0.09, send: 0.2});
  addChime(mix, 88, 45.33, {gain: 0.014, pan: -0.15, seed: 453});
  addBlip(mix, 45.33, {gain: 0.009, freq: 1046.5, decay: 0.07, send: 0.2});
  // Light build into the connected chapter.
  addWhoosh(mix, 46.5, 0.5, {gain: 0.045, f0: 400, f1: 5200, peakAt: 0.94, send: 0.24, pan0: -0.2, pan1: 0.2, seed: 465});
  addSweepTone(mix, 46.55, 0.46, {gain: 0.013, f0: 196, f1: 392, send: 0.22, trem: 5});

  /* ---- 47.0–54.5 · Connected operating picture ---- */
  addArrival(mix, 47.0, {gain: 0.18, note: 41, long: 1.3, noise: 0.1, seed: 470});
  addChord(mix, 'Fmaj9', 47.0, 3.0, {padGain: 0.056, highGain: 0.013, bassGain: 0.09, padAttack: 0.28, padRelease: 0.55, seed: 500, bassDur: 2.4});
  addChord(mix, 'Cadd9', 49.7, 2.6, {padGain: 0.055, highGain: 0.013, bassGain: 0.088, padAttack: 0.3, padRelease: 0.55, seed: 501, bassDur: 2.0});
  addChord(mix, 'G6', 52.0, 2.75, {padGain: 0.055, highGain: 0.013, bassGain: 0.088, padAttack: 0.3, padRelease: 0.6, seed: 502, bassDur: 2.0});
  for (let t = 47.0; t < 54.0; t += 1.25) {
    addKick(mix, t, {gain: 0.04, f0: 47, tau: 0.07, click: 0.12, send: 0.025});
  }
  for (let k = 0; k < 26; k++) {
    const t = 47.0 + k * 0.3125;
    if (t > 54.0) break;
    const off = k % 2 === 1;
    addTick(mix, t, {gain: off ? 0.009 : 0.005, pan: off ? 0.24 : -0.24, send: 0.14, decay: 0.011, seed: 520 + k});
  }
  addBlip(mix, 47.33, {gain: 0.011, freq: 784, decay: 0.08, send: 0.24});
  addThud(mix, 47.33, {gain: 0.028, f: 132, decay: 0.09});
  addChime(mix, 86, 49.7, {gain: 0.013, pan: 0.15, seed: 497});
  addChime(mix, 88, 52.07, {gain: 0.012, pan: -0.15, seed: 521});
  [
    [47.5, 76],
    [48.44, 72],
    [49.06, 67],
    [50.31, 76],
    [51.56, 74],
    [52.5, 72],
    [53.44, 67],
  ].forEach(([t, n], i) => addFelt(mix, n, t, 0.035 - (i % 2) * 0.003, i % 2 === 0 ? -0.15 : 0.15, {seed: 800 + i}));
  addWhoosh(mix, 53.96, 0.54, {gain: 0.045, f0: 420, f1: 4800, peakAt: 0.95, send: 0.24, pan0: -0.2, pan1: 0.2, seed: 540});
  addSweepTone(mix, 54.0, 0.5, {gain: 0.014, f0: 261.6, f1: 392, send: 0.22, trem: 5});

  /* ---- 54.5–62.0 · Finale ---- */
  addArrival(mix, 54.5, {gain: 0.17, note: 36, long: 1.5, noise: 0.09, seed: 545});
  addChord(mix, 'Cmaj9', 54.5, 7.0, {padGain: 0.058, highGain: 0.015, bassGain: 0.088, padAttack: 0.28, padRelease: 2.1, seed: 600, bassDur: 5.0, send: 0.3});
  addPad(mix, [67, 72, 76, 79], 55.4, 6.0, {gain: 0.013, attack: 1.4, release: 2.4, width: 0.72, send: 0.34, bright: 0.7, seed: 610});
  addBass(mix, 36, 59.3, 2.4, {gain: 0.048, attack: 0.6, release: 1.2});
  addChime(mix, 84, 55.77, {gain: 0.019, pan: -0.14, seed: 557});
  addChime(mix, 91, 55.77, {gain: 0.007, pan: 0.2, seed: 558});
  addBlip(mix, 57.0, {gain: 0.011, freq: 783.99, decay: 0.09, send: 0.24});
  [
    [54.5, 0.04],
    [55.75, 0.036],
    [57.0, 0.032],
    [58.25, 0.028],
    [59.5, 0.022],
    [60.75, 0.016],
  ].forEach(([t, g]) => addKick(mix, t, {gain: g, f0: 47, tau: 0.075, click: 0.1, send: 0.025}));
  for (let k = 0; k < 20; k++) {
    const t = 54.9 + k * 0.3125;
    if (t > 60.3) break;
    const off = k % 2 === 1;
    addTick(mix, t, {
      gain: (off ? 0.006 : 0.0035) * Math.max(0.3, 1 - (t - 54.5) / 7),
      pan: off ? 0.22 : -0.22,
      send: 0.15,
      decay: 0.011,
      seed: 620 + k,
    });
  }
  [
    [55.1, 67],
    [56.25, 72],
    [57.5, 76],
    [58.75, 74],
    [60.0, 72],
  ].forEach(([t, n], i) => addFelt(mix, n, t, 0.036 - i * 0.003, i % 2 === 0 ? -0.14 : 0.14, {seed: 900 + i}));

  console.log('  mastering…');
  finalize(mix, {
    fadeIn: 0.35,
    fadeOutStart: 60.6,
    fadeOutEnd: 61.9,
    targetPeak: 0.9,
    file: path.join(OUT, 'monarch-score.raw.wav'),
  });
}

/* --------------------------------------------------------------- social */
function renderSocial() {
  console.log('Rendering social score (15.0 s)…');
  const mix = new Mix(15.0);
  addAir(mix, 0, 15.0, {gain: 0.0045, seed: 71});

  /* 0.0–1.6 · Hook */
  addChord(mix, 'Fmaj9', 0.05, 1.72, {padGain: 0.05, highGain: 0.012, bassGain: 0.092, padAttack: 0.12, padRelease: 0.4, seed: 700, bassDur: 1.2});
  addTick(mix, 0.06, {gain: 0.012, pan: -0.1, decay: 0.011, send: 0.16, seed: 1});
  addBlip(mix, 0.06, {gain: 0.008, freq: 1046.5, decay: 0.07, send: 0.22});
  addFelt(mix, 72, 0.24, 0.04, -0.14, {seed: 701});
  addFelt(mix, 67, 0.82, 0.034, 0.14, {seed: 702});

  /* 1.6–3.0 · Turn */
  addThud(mix, 1.6, {gain: 0.05, f: 125, decay: 0.11});
  addChord(mix, 'Am7', 1.6, 1.55, {padGain: 0.052, highGain: 0.011, bassGain: 0.09, padAttack: 0.18, padRelease: 0.35, seed: 710, bassDur: 1.1});
  addWhoosh(mix, 1.36, 0.3, {gain: 0.03, f0: 480, f1: 3200, peakAt: 0.84, send: 0.18, pan0: -0.2, pan1: 0.2, seed: 12});
  addKick(mix, 1.6, {gain: 0.042, f0: 46, tau: 0.075, click: 0.12});
  addKick(mix, 2.225, {gain: 0.034, f0: 46, tau: 0.075, click: 0.1});
  for (let k = 0; k < 4; k++) {
    const t = 1.6 + k * 0.3125;
    const off = k % 2 === 1;
    addTick(mix, t, {gain: off ? 0.012 : 0.007, pan: off ? 0.22 : -0.22, send: 0.15, decay: 0.011, seed: 160 + k});
  }

  /* 3.0–4.0 · Meet MONARCH */
  addArrival(mix, 3.0, {gain: 0.15, note: 36, long: 0.9, noise: 0.07, seed: 300});
  addChord(mix, 'Cadd9', 3.0, 1.25, {padGain: 0.056, highGain: 0.013, bassGain: 0.09, padAttack: 0.18, padRelease: 0.35, seed: 720, bassDur: 1.0});
  addChime(mix, 84, 3.08, {gain: 0.018, pan: -0.15, seed: 308});
  addFelt(mix, 67, 3.18, 0.038, -0.12, {seed: 721});
  addFelt(mix, 76, 3.62, 0.036, 0.12, {seed: 722});

  /* 4.0–12.8 · Pulse with chord changes on the recap beats */
  const socialChords = [
    ['Cadd9', 4.0, 1.7, 1.15, 730],
    ['Am7', 5.5, 1.8, 1.25, 731],
    ['Fmaj9', 7.2, 1.75, 1.15, 732],
    ['G6', 8.75, 1.8, 1.2, 733],
    ['Am7', 10.4, 1.25, 0.85, 734],
    ['Fmaj9', 11.55, 1.45, 0.95, 735],
    ['Cmaj9', 12.8, 2.15, 1.4, 736],
  ];
  socialChords.forEach(([name, t, dur, bassDur, seed]) => {
    const isFinale = name === 'Cmaj9';
    addChord(mix, name, t, dur, {
      padGain: isFinale ? 0.058 : 0.054,
      highGain: isFinale ? 0.015 : 0.012,
      bassGain: 0.09,
      padAttack: isFinale ? 0.2 : 0.22,
      padRelease: isFinale ? 0.8 : 0.4,
      seed,
      bassDur,
    });
  });
  for (let t = 4.0; t < 12.6; t += 1.25) {
    const late = t >= 10.25;
    addKick(mix, t, {gain: late ? 0.038 : 0.052, f0: 47, tau: 0.068, click: 0.14, send: 0.028});
  }
  for (let k = 0; k < 30; k++) {
    const t = 4.0 + k * 0.3125;
    if (t > 12.7) break;
    const off = k % 2 === 1;
    addTick(mix, t, {gain: off ? 0.011 : 0.0065, pan: off ? 0.24 : -0.24, send: 0.14, decay: 0.011, seed: 400 + k});
  }
  const socialPlucks = [
    [4.15, 72],
    [4.82, 67],
    [5.6, 76],
    [6.4, 72],
    [7.3, 74],
    [8.1, 72],
    [8.85, 76],
    [9.55, 67],
    [10.48, 74],
    [11.08, 76],
    [11.75, 72],
    [12.35, 67],
  ];
  socialPlucks.forEach(([t, n], i) =>
    addFelt(mix, n, t, 0.04 - (i % 3) * 0.003, i % 2 === 0 ? -0.16 : 0.16, {seed: 1000 + i}),
  );
  // Accents.
  addThud(mix, 4.0, {gain: 0.035, f: 130, decay: 0.085});
  addWhoosh(mix, 3.74, 0.3, {gain: 0.028, f0: 500, f1: 3400, peakAt: 0.8, send: 0.18, pan0: -0.22, pan1: 0.22, seed: 40});
  addThud(mix, 7.2, {gain: 0.04, f: 128, decay: 0.085});
  addWhoosh(mix, 6.94, 0.32, {gain: 0.03, f0: 520, f1: 3600, peakAt: 0.8, send: 0.18, pan0: -0.22, pan1: 0.22, seed: 72});
  addClick(mix, 8.68, {gain: 0.024, pan: 0.1, send: 0.12});
  addWhoosh(mix, 8.7, 0.35, {gain: 0.035, f0: 320, f1: 1400, peakAt: 0.4, send: 0.16, pan0: 0.3, pan1: -0.1, seed: 87});
  [
    [10.72, 784],
    [11.42, 988],
    [12.12, 1175],
  ].forEach(([t, freq], i) => {
    addBlip(mix, t, {gain: 0.012, freq, decay: 0.07, send: 0.22, pan: -0.1 + i * 0.1});
    addThud(mix, t, {gain: 0.024, f: 132, decay: 0.085});
  });

  /* 12.8–15.0 · Finale */
  addArrival(mix, 12.8, {gain: 0.17, note: 36, long: 1.2, noise: 0.08, seed: 1280});
  addPad(mix, [67, 72, 76, 79], 13.0, 1.9, {gain: 0.013, attack: 0.4, release: 0.8, width: 0.7, send: 0.34, bright: 0.7, seed: 1281});
  addChime(mix, 84, 12.92, {gain: 0.02, pan: -0.14, seed: 1292});
  addChime(mix, 88, 13.42, {gain: 0.012, pan: 0.16, seed: 1342});
  [
    [13.05, 72],
    [13.45, 76],
    [13.85, 79],
  ].forEach(([t, n], i) => addFelt(mix, n, t, 0.038 - i * 0.002, i % 2 === 0 ? -0.14 : 0.14, {seed: 1300 + i}));
  [
    [12.8, 0.04],
    [13.35, 0.032],
    [13.9, 0.025],
  ].forEach(([t, g]) => addKick(mix, t, {gain: g, f0: 47, tau: 0.075, click: 0.1, send: 0.025}));
  for (let k = 0; k < 6; k++) {
    const t = 12.9 + k * 0.3125;
    const off = k % 2 === 1;
    addTick(mix, t, {gain: (off ? 0.006 : 0.0035) * (1 - k * 0.12), pan: off ? 0.22 : -0.22, send: 0.15, decay: 0.011, seed: 1320 + k});
  }

  finalize(mix, {
    fadeIn: 0.2,
    fadeOutStart: 14.2,
    fadeOutEnd: 14.88,
    targetPeak: 0.9,
    file: path.join(OUT, 'monarch-social-score.raw.wav'),
  });
}

const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];
const t0 = Date.now();
if (!only || only === 'main') renderMain();
if (!only || only === 'social') renderSocial();
console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
