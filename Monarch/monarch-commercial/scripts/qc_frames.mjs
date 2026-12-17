#!/usr/bin/env node
/** Renders selected frames as JPEG stills for visual QC, sharing one bundle and one browser. */
import path from 'node:path';
import fs from 'node:fs';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const i = a.indexOf('=');
  return i === -1 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const id = args.id ?? 'MonarchFilm';
const frames = String(args.frames ?? '').split(',').map(Number).filter((n) => Number.isFinite(n));
const outDir = path.resolve(ROOT, args.out ?? 'qc/frames');
const prefix = args.prefix ?? id.toLowerCase();
const scale = args.scale ? Number(args.scale) : 1;
fs.mkdirSync(outDir, {recursive: true});

const browserExecutable = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const t0 = Date.now();
console.log(`Bundling for ${id}…`);
const serveUrl = await bundle({
  entryPoint: path.join(ROOT, 'src/index.ts'),
  publicDir: path.join(ROOT, 'public'),
});
const browser = await openBrowser('chrome', {
  browserExecutable,
  chromiumOptions: {gl: 'angle'},
});
try {
  const composition = await selectComposition({
    serveUrl,
    id,
    puppeteerInstance: browser,
    browserExecutable,
    chromiumOptions: {gl: 'angle'},
  });
  console.log(`${composition.width}×${composition.height} @ ${composition.fps} fps, ${composition.durationInFrames} frames`);
  for (const frame of frames) {
    const output = path.join(outDir, `${prefix}-${String(frame).padStart(4, '0')}.jpg`);
    await renderStill({
      serveUrl,
      composition,
      output,
      frame,
      imageFormat: 'jpeg',
      jpegQuality: 90,
      scale,
      puppeteerInstance: browser,
      chromiumOptions: {gl: 'angle'},
    });
    console.log(`  frame ${frame} → ${path.relative(ROOT, output)}`);
  }
} finally {
  await browser.close({silent: true});
}
console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
