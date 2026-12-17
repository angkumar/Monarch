import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney, formatMoneyCompact } from '@/lib/format';
import { useChartPalette } from '@/lib/theme';

const TICK = { fontSize: 12, fontWeight: 500 };

function TooltipContent({ active, payload, label, currency }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      <div className="flex flex-col gap-1.5">
        {payload.map((entry: any) => (
          <div key={entry.dataKey} className="flex min-w-[160px] items-center justify-between gap-4 text-[13px] font-medium">
            <span className="flex items-center gap-2 text-muted">
              <span className="size-2 rounded-sm" style={{ background: entry.color ?? entry.stroke }} />
              {entry.name}
            </span>
            <span className="money font-semibold text-ink">{formatMoney(Number(entry.value), currency)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Legend({ items }: { items: Array<{ label: string; color: string; dashed?: boolean }> }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
          <span
            className={item.dashed ? 'inline-block w-4 border-t-2 border-dashed' : 'inline-block h-[3px] w-4 rounded-[1px]'}
            style={item.dashed ? { borderColor: item.color } : { background: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function CashFlowChart({
  data,
  currency,
  height = 260,
  label,
  fill = false,
}: {
  data: Array<{ label: string; revenueCents: number; expensesCents: number; netCents: number }>;
  currency: string;
  height?: number;
  label?: string;
  fill?: boolean;
}) {
  const palette = useChartPalette();
  return (
    <div
      role="img"
      aria-label={label ?? 'Revenue, expenses and net cash by month'}
      className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}
      style={fill ? { minHeight: height } : undefined}
    >
      <ResponsiveContainer width="100%" height={fill ? '100%' : height}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={3}>
          <CartesianGrid strokeDasharray="2 5" vertical={false} stroke={palette.line} />
          <XAxis dataKey="label" tick={{ ...TICK, fill: palette.muted }} axisLine={false} tickLine={false} dy={8} />
          <YAxis
            tick={{ ...TICK, fill: palette.muted }}
            axisLine={false}
            tickLine={false}
            width={66}
            tickFormatter={(value) => formatMoneyCompact(Number(value), currency)}
          />
          <Tooltip content={<TooltipContent currency={currency} />} cursor={{ fill: palette.line, opacity: 0.45 }} />
          <Bar dataKey="revenueCents" name="Collected" fill={palette.brand} radius={[2, 2, 0, 0]} maxBarSize={20} isAnimationActive={false} />
          <Bar dataKey="expensesCents" name="Spent" fill={palette.muted} fillOpacity={0.55} radius={[2, 2, 0, 0]} maxBarSize={20} isAnimationActive={false} />
          <Line
            type="monotone"
            dataKey="netCents"
            name="Net"
            stroke={palette.ink}
            strokeWidth={1.6}
            strokeDasharray="4 3"
            dot={false}
            isAnimationActive={false}
            activeDot={{ r: 4, strokeWidth: 0, fill: palette.ink }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RevenueChart({
  data,
  currency,
  height = 250,
  label,
  fill = false,
}: {
  data: Array<{ label: string; collectedCents: number; invoicedCents: number }>;
  currency: string;
  height?: number;
  label?: string;
  fill?: boolean;
}) {
  const palette = useChartPalette();
  return (
    <div
      role="img"
      aria-label={label ?? 'Invoiced and collected revenue by month'}
      className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}
      style={fill ? { minHeight: height } : undefined}
    >
      <ResponsiveContainer width="100%" height={fill ? '100%' : height}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={3}>
          <CartesianGrid strokeDasharray="2 5" vertical={false} stroke={palette.line} />
          <XAxis dataKey="label" tick={{ ...TICK, fill: palette.muted }} axisLine={false} tickLine={false} dy={8} />
          <YAxis
            tick={{ ...TICK, fill: palette.muted }}
            axisLine={false}
            tickLine={false}
            width={66}
            tickFormatter={(value) => formatMoneyCompact(Number(value), currency)}
          />
          <Tooltip content={<TooltipContent currency={currency} />} cursor={{ fill: palette.line, opacity: 0.45 }} />
          <Bar dataKey="invoicedCents" name="Invoiced" fill={palette.muted} fillOpacity={0.45} radius={[2, 2, 0, 0]} maxBarSize={20} isAnimationActive={false} />
          <Area
            type="monotone"
            dataKey="collectedCents"
            name="Collected"
            stroke={palette.brand}
            strokeWidth={2.2}
            fill={palette.fill}
            dot={false}
            isAnimationActive={false}
            activeDot={{ r: 4, strokeWidth: 0, fill: palette.brand }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MiniBars({
  data,
  dataKey = 'amountCents',
  currency,
  height = 180,
  label,
  fill = false,
}: {
  data: Array<Record<string, string | number>>;
  dataKey?: string;
  currency: string;
  height?: number;
  label?: string;
  fill?: boolean;
}) {
  const palette = useChartPalette();
  return (
    <div
      role="img"
      aria-label={label ?? 'Amount by month'}
      className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}
      style={fill ? { minHeight: height } : undefined}
    >
      <ResponsiveContainer width="100%" height={fill ? '100%' : height}>
        <BarChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="2 5" vertical={false} stroke={palette.line} />
          <XAxis dataKey="label" tick={{ ...TICK, fill: palette.muted }} axisLine={false} tickLine={false} dy={6} />
          <YAxis
            tick={{ ...TICK, fill: palette.muted }}
            axisLine={false}
            tickLine={false}
            width={66}
            tickFormatter={(value) => formatMoneyCompact(Number(value), currency)}
          />
          <Tooltip content={<TooltipContent currency={currency} />} cursor={{ fill: palette.line, opacity: 0.45 }} />
          <Bar dataKey={dataKey} name="Amount" fill={palette.brand} radius={[2, 2, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryDonut({
  data,
  currency,
  height = 228,
  label,
}: {
  data: Array<{ name: string; value: number }>;
  currency: string;
  height?: number;
  label?: string;
}) {
  const palette = useChartPalette();
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return (
    <div className="relative" role="img" aria-label={label ?? 'Share of spend by category'}>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="88%" paddingAngle={1.5} stroke="none" isAnimationActive={false}>
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={palette.series[index % palette.series.length]} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }: any) => {
              if (!active || !payload?.[0]) return null;
              return (
                <div className="chart-tooltip">
                  <div className="chart-tooltip-label">{payload[0].name}</div>
                  <div className="money text-[13px] font-semibold text-ink">{formatMoney(Number(payload[0].value), currency)}</div>
                </div>
              );
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[12.5px] font-medium text-muted">Total</span>
        <span className="figure-md mt-1">{formatMoneyCompact(total, currency)}</span>
      </div>
    </div>
  );
}
