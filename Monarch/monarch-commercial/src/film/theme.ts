/**
 * MONARCH film design system.
 * Direction: institutional editorial. Warm off-white paper, near-black ink,
 * deep forest green used only for meaningful states, IBM Plex Sans for all
 * display copy and IBM Plex Mono strictly for identifiers and folios.
 */

export const FPS = 60;
export const WIDE = {width: 1920, height: 1080};
export const VERTICAL = {width: 1080, height: 1920};

export const TOTAL_FRAMES = 3720; // 62.0 s
export const SOCIAL_FRAMES = 900; // 15.0 s

export const SCENES = {
  intro: {from: 0, duration: 420}, // 0.0 – 7.0 s
  problem: {from: 420, duration: 570}, // 7.0 – 16.5 s
  reveal: {from: 990, duration: 390}, // 16.5 – 23.0 s
  product: {from: 1380, duration: 1440}, // 23.0 – 47.0 s
  connected: {from: 2820, duration: 450}, // 47.0 – 54.5 s
  finale: {from: 3270, duration: 450}, // 54.5 – 62.0 s
} as const;

/** Product act chapters, in frames relative to the start of the Product scene. */
export const CHAPTERS = {
  overview: {from: 0, duration: 240}, // 23.0 – 27.0 s
  invoices: {from: 240, duration: 210}, // 27.0 – 30.5 s
  reconciliation: {from: 450, duration: 300}, // 30.5 – 35.5 s
  findings: {from: 750, duration: 180}, // 35.5 – 38.5 s
  expenses: {from: 930, duration: 180}, // 38.5 – 41.5 s
  revenue: {from: 1110, duration: 150}, // 41.5 – 44.0 s
  assistant: {from: 1260, duration: 180}, // 44.0 – 47.0 s
} as const;

export const COLORS = {
  paper: '#F8F8F5',
  surface: '#FDFDFB',
  mist: '#E8EAE7',
  stone: '#B9BFBA',
  slate: '#777F7A',
  ink: '#171918',
  charcoal: '#242725',
  charcoalDeep: '#1C1F1E',
  emerald: '#174B3B',
  forest: '#236B50',
  mint: '#7FB59D',
  mintSoft: '#DCE9E2',
  rust: '#A23A2E',
  rustLight: '#DE8C7E',
  white: '#FFFFFF',
  onDark: '#F8F8F5',
  onDarkBody: '#D2D7D3',
  onDarkMuted: '#A4ACA7',
  onDarkDim: '#7C857F',
  line: '#DDDFDA',
  lineSoft: '#E8EAE7',
  lineDark: 'rgba(248,248,245,0.14)',
  lineDarkSoft: 'rgba(248,248,245,0.07)',
} as const;

export type Tone = 'light' | 'dark';

export const TONES = {
  light: {
    bg: COLORS.paper,
    surface: COLORS.surface,
    text: COLORS.ink,
    body: '#343A36',
    muted: COLORS.slate,
    dim: '#8F9691',
    line: COLORS.line,
    lineStrong: COLORS.stone,
    accent: COLORS.forest,
    accentSoft: COLORS.mintSoft,
    bad: COLORS.rust,
  },
  dark: {
    bg: COLORS.ink,
    surface: COLORS.charcoal,
    text: COLORS.onDark,
    body: COLORS.onDarkBody,
    muted: COLORS.onDarkMuted,
    dim: COLORS.onDarkDim,
    line: COLORS.lineDark,
    lineStrong: 'rgba(248,248,245,0.28)',
    accent: COLORS.mint,
    accentSoft: 'rgba(127,181,157,0.14)',
    bad: COLORS.rustLight,
  },
} as const;

export const FONT = `'IBM Plex Film', 'IBM Plex Sans', sans-serif`;
export const MONO = `'IBM Plex Mono Film', 'IBM Plex Mono', monospace`;

export const SAFE = {left: 96, right: 96, top: 56, bottom: 56};

/** Shared logical coordinates of the MONARCH application viewport. */
export const APP = {w: 1920, h: 1080};
