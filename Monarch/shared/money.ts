/**
 * Shared money helpers. Every amount in MONARCH is an integer number of
 * minor units (cents). Quantities are integer thousandths. No financial
 * value is ever represented as a floating point number in storage.
 */

export function formatMoney(cents: number, currency = 'USD', options?: { showCents?: boolean }): string {
  const showCents = options?.showCents ?? true;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(cents / 100);
}

/**
 * Short form for axis ticks and tiles. The value is already in cents, so the
 * scaled number must be formatted as a plain number — passing it back through
 * formatMoney would divide by 100 a second time.
 */
export function formatMoneyCompact(cents: number, currency = 'USD'): string {
  const abs = Math.abs(cents);
  const sign = cents < 0 ? '-' : '';
  const symbol =
    new Intl.NumberFormat('en-US', { style: 'currency', currency })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? '';
  const scaled = (value: number, digits: number) =>
    `${symbol}${new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(value)}`;
  if (abs >= 100_000_000) {
    const millions = abs / 100_000_000;
    return `${sign}${scaled(millions, millions < 10 ? 1 : 0)}M`;
  }
  if (abs >= 10_000_000) {
    const thousands = abs / 100_000;
    return `${sign}${scaled(thousands, thousands < 10 ? 1 : 0)}k`;
  }
  return formatMoney(cents, currency, { showCents: false });
}

/** Parse a user-entered dollar string into integer cents, without floats. */
export function dollarsToCents(input: string): number | null {
  const cleaned = input.trim().replace(/\$/g, '').replace(/,/g, '');
  if (cleaned === '') return null;
  const match = /^(-)?(\d{1,12})(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const whole = Number.parseInt(match[2] ?? '0', 10);
  const fraction = Number.parseInt((match[3] ?? '').padEnd(2, '0') || '0', 10);
  return sign * (whole * 100 + fraction);
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** Parse a quantity string into thousandths. */
export function quantityToMilli(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '');
  if (cleaned === '') return null;
  const match = /^(\d{1,9})(?:\.(\d{0,3}))?$/.exec(cleaned);
  if (!match) return null;
  const whole = Number.parseInt(match[1] ?? '0', 10);
  const fraction = Number.parseInt((match[2] ?? '').padEnd(3, '0') || '0', 10);
  return whole * 1000 + fraction;
}

export function formatQuantity(milli: number): string {
  const whole = Math.trunc(Math.abs(milli) / 1000);
  const fraction = Math.abs(milli) % 1000;
  const sign = milli < 0 ? '-' : '';
  if (fraction === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${String(fraction).padStart(3, '0').replace(/0+$/, '')}`;
}

export function computeLineTotalCents(quantityMilli: number, unitPriceCents: number): number {
  return Math.round((quantityMilli * unitPriceCents) / 1000);
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function ratio(part: number, whole: number): number {
  if (whole === 0) return 0;
  return (part / whole) * 100;
}
