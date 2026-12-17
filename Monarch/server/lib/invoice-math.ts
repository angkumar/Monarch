import { computeLineTotalCents } from '@shared/money';

export interface InvoiceLineInput {
  description: string;
  quantityMilli: number;
  unitPriceCents: number;
}

export interface PricedLine extends InvoiceLineInput {
  lineTotalCents: number;
  position: number;
}

export interface InvoiceTotals {
  items: PricedLine[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

export function priceInvoice(items: InvoiceLineInput[], taxCents: number): InvoiceTotals {
  const priced = items.map((item, index) => ({
    ...item,
    lineTotalCents: computeLineTotalCents(item.quantityMilli, item.unitPriceCents),
    position: index,
  }));
  const subtotalCents = priced.reduce((total, item) => total + item.lineTotalCents, 0);
  return {
    items: priced,
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + taxCents,
  };
}
