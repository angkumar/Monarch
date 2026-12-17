#!/usr/bin/env node
/** Objective audio QC: per-second RMS / peak / stereo correlation, DC offset, and waveform PNGs. */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const files = [
  ['public/audio/monarch-score.wav', 'qc/audio-main-wave.png', 2],
  ['public/audio/monarch-social-score.wav', 'qc/audio-social-wave.png', 1],
];
const lines = [];
for (const [rel, waveOut, step] of files) {
  const file = path.join(ROOT, rel);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], {maxBuffer: 1024 * 1024 * 256});
  if (r.status !== 0) throw new Error(String(r.stderr));
  const buf = r.stdout;
  const n = Math.floor(buf.length / 8);
  const sr = 48000;
  let peak = 0;
  let sumL = 0;
  let sumR = 0;
  let sumLL = 0;
  let sumRR = 0;
  let sumLR = 0;
  lines.push(`\n=== ${rel} · ${(n / sr).toFixed(2)} s · ${n} stereo frames ===`);
  lines.push('sec   rmsL dB  rmsR dB  peak dB  corr    crest dB');
  const secs = Math.ceil(n / sr);
  for (let s = 0; s < secs; s++) {
    const i0 = s * sr;
    const i1 = Math.min(n, i0 + sr);
    let l2 = 0;
    let r2 = 0;
    let lr = 0;
    let pk = 0;
    for (let i = i0; i < i1; i++) {
      const l = buf.readFloatLE(i * 8);
      const rr = buf.readFloatLE(i * 8 + 4);
      l2 += l * l;
      r2 += rr * rr;
      lr += l * rr;
      const a = Math.max(Math.abs(l), Math.abs(rr));
      if (a > pk) pk = a;
      if (a > peak) peak = a;
      sumL += l;
      sumR += rr;
      sumLL += l * l;
      sumRR += rr * rr;
      sumLR += l * rr;
    }
    const cnt = i1 - i0;
    const rmsL = Math.sqrt(l2 / cnt);
    const rmsR = Math.sqrt(r2 / cnt);
    const rms = Math.sqrt((l2 + r2) / (2 * cnt));
    const corr = lr / Math.sqrt(l2 * r2 || 1);
    const db = (x) => (x <= 1e-9 ? -120 : 20 * Math.log10(x));
    if (s % step === 0) {
      lines.push(
        `${String(s).padStart(3)}  ${db(rmsL).toFixed(1).padStart(7)}  ${db(rmsR).toFixed(1).padStart(7)}  ${db(pk).toFixed(1).padStart(7)}  ${corr.toFixed(2).padStart(5)}  ${(db(pk) - db(rms)).toFixed(1).padStart(6)}`,
      );
    }
  }
  const db = (x) => (x <= 1e-9 ? -120 : 20 * Math.log10(x));
  const overallRms = Math.sqrt((sumLL + sumRR) / (2 * n));
  lines.push(`overall rms ${db(overallRms).toFixed(2)} dBFS · sample peak ${db(peak).toFixed(2)} dBFS · stereo corr ${(sumLR / Math.sqrt(sumLL * sumRR)).toFixed(3)} · DC L ${(sumL / n).toFixed(5)} R ${(sumR / n).toFixed(5)}`);
  // Waveform image
  const w = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-filter_complex', 'showwavespic=s=1600x420:split_channels=0:colors=0x236B50', '-frames:v', '1', path.join(ROOT, waveOut)], {encoding: 'utf8'});
  lines.push(w.status === 0 ? `waveform → ${waveOut}` : `waveform failed: ${w.stderr}`);
}
fs.writeFileSync(path.join(ROOT, 'qc/audio_qc.log'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
