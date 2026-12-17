#!/usr/bin/env node
/** Groups frame stills into labelled 2×2 contact sheets for visual QC (ffmpeg only). */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const dir = path.resolve(ROOT, process.argv[2] ?? 'qc/frames');
const prefix = process.argv[3] ?? 'main';
const outDir = path.resolve(ROOT, process.argv[4] ?? 'qc/sheets');
fs.mkdirSync(outDir, {recursive: true});
const font = '/System/Library/Fonts/Supplemental/Arial Bold.ttf';
const files = fs.readdirSync(dir).filter((f) => f.startsWith(prefix + '-') && f.endsWith('.jpg')).sort();
const size = prefix === 'social' ? '360:640' : '1280:720';
const tileW = prefix === 'social' ? 360 : 1280;
const tileH = prefix === 'social' ? 640 : 720;
const cols = prefix === 'social' ? 4 : 2;
const per = prefix === 'social' ? 8 : 4;
for (let g = 0; g < files.length; g += per) {
  const group = files.slice(g, g + per);
  const inputs = group.flatMap((f) => ['-i', path.join(dir, f)]);
  const parts = group.map((f, i) => {
    const label = f.replace(prefix + '-', '').replace('.jpg', '');
    return `[${i}:v]scale=${size},pad=iw+4:ih+4:2:2:color=0x333333[v${i}]`;
  });
  const layout = group.map((_, i) => `${(i % cols) * tileW}_${Math.floor(i / cols) * tileH}`).join('|');
  const inputsJoined = group.map((_, i) => `[v${i}]`).join('');
  const filter = `${parts.join(';')};${inputsJoined}xstack=inputs=${group.length}:layout=${layout}:fill=black[out]`;
  const from = files[g].replace(prefix + '-', '').replace('.jpg', '');
  const to = files[Math.min(g + per - 1, files.length - 1)].replace(prefix + '-', '').replace('.jpg', '');
  const out = path.join(outDir, `${prefix}-sheet-${from}-${to}.jpg`);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', '[out]', '-frames:v', '1', '-q:v', '3', out], {encoding: 'utf8'});
  if (r.status !== 0) {
    console.error(r.stderr);
    process.exit(1);
  }
  console.log(path.relative(ROOT, out));
}
