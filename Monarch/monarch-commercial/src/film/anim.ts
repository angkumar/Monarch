import type {CSSProperties} from 'react';

export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const easeInCubic = (t: number) => t * t * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);
export const easeInOutQuint = (t: number) => (t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2);
export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeOutBackSoft = (t: number) => {
  const c1 = 1.2;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export type Ease = (t: number) => number;

/** 0 → 1 progress between frame start and start + duration, clamped. */
export const ramp = (frame: number, start: number, duration: number, ease: Ease = easeInOutCubic): number => {
  if (duration <= 0) return frame >= start ? 1 : 0;
  return ease(clamp((frame - start) / duration));
};

/** Fade in, hold, fade out. Returns 0..1. */
export const envelope = (
  frame: number,
  inStart: number,
  inDuration: number,
  outStart: number,
  outDuration: number,
  inEase: Ease = easeOutCubic,
  outEase: Ease = easeInCubic,
): number => {
  const fadeIn = ramp(frame, inStart, inDuration, inEase);
  const fadeOut = 1 - ramp(frame, outStart, outDuration, outEase);
  return Math.min(fadeIn, fadeOut);
};

/** Deterministic pseudo-random, 0..1. */
export const rand = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** SVG cubic Bezier point. */
export const cubicPoint = (
  t: number,
  p0: [number, number],
  c1: [number, number],
  c2: [number, number],
  p1: [number, number],
): [number, number] => {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]];
};

export const fullBleed: CSSProperties = {position: 'absolute', inset: 0};
