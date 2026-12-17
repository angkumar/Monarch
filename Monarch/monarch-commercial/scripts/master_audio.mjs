#!/usr/bin/env node
/**
 * Masters the synthesized scores with a two-pass ffmpeg loudnorm.
 * Target: main film -16 LUFS / -1.5 dBTP; social cut -14.5 LUFS / -1.0 dBTP.
 * Output is 24-bit / 48 kHz stereo WAV for Remotion.
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AUDIO = path.join(ROOT, 'public', 'audio');

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', args, {encoding: 'utf8'});
  if (r.status !== 0) {
    throw new Error('ffmpeg failed:\n' + (r.stderr || '').slice(-1500));
  }
  return r.stderr || '';
}

function master(raw, out, targetI, targetTP, targetLRA) {
  const base = `loudnorm=I=${targetI}:TP=${targetTP}:LRA=${targetLRA}`;
  const pass1 = ffmpeg(['-hide_banner', '-nostats', '-i', raw, '-af', `${base}:print_format=json`, '-f', 'null', '-']);
  const m = pass1.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m) throw new Error('Could not parse loudnorm pass 1 for ' + raw + '\n' + pass1.slice(-800));
  const d = JSON.parse(m[0]);
  console.log(`${path.basename(raw)}: pass 1 I=${d.input_i} LUFS, TP=${d.input_tp} dBTP, LRA=${d.input_lra}, thresh=${d.input_thresh}`);
  const second = `${base}:measured_I=${d.input_i}:measured_TP=${d.input_tp}:measured_LRA=${d.input_lra}:measured_thresh=${d.input_thresh}:offset=${d.target_offset}:linear=true:print_format=summary`;
  const pass2 = ffmpeg(['-hide_banner', '-nostats', '-y', '-i', raw, '-af', second, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', out]);
  const lines = pass2.split('\n').filter((l) => /Input Integrated|Input True Peak|Output Integrated|Output True Peak|Normalization Type|Target Offset/.test(l));
  console.log(lines.map((l) => '  ' + l.trim()).join('\n'));
  // Final verification measurement
  const verify = ffmpeg(['-hide_banner', '-nostats', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const tail = verify.slice(verify.lastIndexOf('Summary:'));
  console.log(tail.split('\n').filter((l) => /I:|LRA:|Peak:/.test(l)).map((l) => '  verify ' + l.trim()).join('\n'));
}

console.log('Mastering main film score…');
master(path.join(AUDIO, 'monarch-score.raw.wav'), path.join(AUDIO, 'monarch-score.wav'), -16, -1.5, 11);
console.log('Mastering social cut score…');
master(path.join(AUDIO, 'monarch-social-score.raw.wav'), path.join(AUDIO, 'monarch-social-score.wav'), -14.5, -1.0, 7);

const stale = path.join(AUDIO, 'social.wav');
if (fs.existsSync(stale)) fs.unlinkSync(stale);
console.log('Done.');
