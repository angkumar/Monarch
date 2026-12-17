import { CalendarDays } from 'lucide-react';
import { PRESET_LABELS, type PeriodPreset, type usePeriod } from '@/lib/period';
import { Input, Select } from './ui';

type PeriodState = ReturnType<typeof usePeriod>;

const ORDER: PeriodPreset[] = ['this_month', 'last_month', 'quarter', 'year', 'custom'];

export function PeriodPicker({ period, className }: { period: PeriodState; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ''}`}>
      <div className="relative">
        <CalendarDays size={16} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted" aria-hidden="true" />
        <Select
          aria-label="Reporting period"
          value={period.preset}
          onChange={(event) => period.setPreset(event.target.value as PeriodPreset)}
          className="h-10 w-auto min-w-[150px] pl-9 text-[13.5px] font-medium"
        >
          {ORDER.map((preset) => (
            <option key={preset} value={preset}>
              {PRESET_LABELS[preset]}
            </option>
          ))}
        </Select>
      </div>
      {period.preset === 'custom' ? (
        <>
          <Input
            type="date"
            aria-label="From date"
            value={period.customFrom}
            onChange={(event) => period.setCustomFrom(event.target.value)}
            className="h-10 w-auto text-[13px]"
          />
          <span className="text-[13px] font-medium text-muted">to</span>
          <Input
            type="date"
            aria-label="To date"
            value={period.customTo}
            onChange={(event) => period.setCustomTo(event.target.value)}
            className="h-10 w-auto text-[13px]"
          />
        </>
      ) : null}
    </div>
  );
}
