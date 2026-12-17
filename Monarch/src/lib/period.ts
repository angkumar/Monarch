import { useMemo, useState } from 'react';

export type PeriodPreset = 'this_month' | 'last_month' | 'quarter' | 'year' | 'custom';

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function rangeForPreset(preset: PeriodPreset): { from: string; to: string } {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const today = iso(now);
  if (preset === 'last_month') {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0));
    return { from: iso(start), to: iso(end) };
  }
  if (preset === 'quarter') {
    const quarterStartMonth = Math.floor(month / 3) * 3;
    const start = new Date(Date.UTC(year, quarterStartMonth, 1));
    return { from: iso(start), to: today };
  }
  if (preset === 'year') {
    return { from: `${year}-01-01`, to: today };
  }
  const start = new Date(Date.UTC(year, month, 1));
  return { from: iso(start), to: today };
}

const PRESET_LABELS: Record<PeriodPreset, string> = {
  this_month: 'This month',
  last_month: 'Last month',
  quarter: 'This quarter',
  year: 'Year to date',
  custom: 'Custom range',
};

export function usePeriod(initial: PeriodPreset = 'this_month') {
  const [preset, setPreset] = useState<PeriodPreset>(initial);
  const [customFrom, setCustomFrom] = useState(() => rangeForPreset(initial).from);
  const [customTo, setCustomTo] = useState(() => rangeForPreset(initial).to);
  const range = useMemo(() => {
    if (preset === 'custom') {
      return {
        from: customFrom <= customTo ? customFrom : customTo,
        to: customFrom <= customTo ? customTo : customFrom,
      };
    }
    return rangeForPreset(preset);
  }, [preset, customFrom, customTo]);
  return {
    preset,
    setPreset,
    from: range.from,
    to: range.to,
    customFrom,
    customTo,
    setCustomFrom,
    setCustomTo,
    label: PRESET_LABELS[preset],
  };
}

export { PRESET_LABELS };
