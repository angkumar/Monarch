import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'monarch_theme';
const listeners = new Set<() => void>();
let current: Theme | null = null;

// MONARCH is light-first: the warm ledger is the product's identity. Dark is a
// deliberate choice a person makes, and it is remembered.
export function readTheme(): Theme {
  if (current) return current;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    current = stored === 'dark' ? 'dark' : 'light';
  } catch {
    current = 'light';
  }
  return current;
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#121412' : '#F4F1EA');
}

export function setTheme(theme: Theme) {
  current = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Preference is not persisted when storage is unavailable.
  }
  applyTheme(theme);
  listeners.forEach((listener) => listener());
}

export function toggleTheme() {
  setTheme(readTheme() === 'dark' ? 'light' : 'dark');
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function initTheme() {
  applyTheme(readTheme());
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => 'light');
}

export const chartPalette = {
  light: {
    brand: '#123D32',
    brass: '#846229',
    ink: '#191C1A',
    muted: '#636A64',
    line: '#DFDBD1',
    good: '#1E6B48',
    bad: '#A23A2E',
    warn: '#86560B',
    info: '#2C5773',
    fill: 'rgba(18, 61, 50, 0.08)',
    fillStrong: 'rgba(18, 61, 50, 0.14)',
    series: ['#123D32', '#846229', '#2C5773', '#1E6B48', '#A23A2E', '#6F7B72', '#8FA898', '#636A64'],
  },
  dark: {
    brand: '#9AC9B5',
    brass: '#D2AE70',
    ink: '#F2F1EB',
    muted: '#90978F',
    line: 'rgba(242,241,235,0.11)',
    good: '#79C39B',
    bad: '#E89784',
    warn: '#DDB56C',
    info: '#91B7D8',
    fill: 'rgba(154, 201, 181, 0.10)',
    fillStrong: 'rgba(154, 201, 181, 0.16)',
    series: ['#9AC9B5', '#D2AE70', '#91B7D8', '#79C39B', '#E89784', '#A9AEA6', '#7FA694', '#90978F'],
  },
} as const;

export function useChartPalette() {
  return chartPalette[useTheme()];
}
