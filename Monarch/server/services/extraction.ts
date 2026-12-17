import { z } from 'zod';
import { computeLineTotalCents, dollarsToCents } from '@shared/money';
import { aiChat, aiConfig } from './ai';

export interface ExtractedLineItem {
  description: string;
  quantityMilli: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface ExtractionFields {
  vendorName: string | null;
  invoiceNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  currency: string | null;
  subtotalCents: number | null;
  taxCents: number | null;
  totalCents: number | null;
  lineItems: ExtractedLineItem[];
}

export interface ExtractionResult {
  fields: ExtractionFields;
  rawTextPreview: string;
  source: 'ai' | 'heuristic' | 'manual';
  confidence: 'high' | 'medium' | 'low';
  warnings: string[];
}

const emptyFields = (): ExtractionFields => ({
  vendorName: null,
  invoiceNumber: null,
  issueDate: null,
  dueDate: null,
  currency: null,
  subtotalCents: null,
  taxCents: null,
  totalCents: null,
  lineItems: [],
});

const aiLineItemSchema = z.object({
  description: z.string().trim().min(1).max(300),
  quantityMilli: z.number().int().min(0).max(9_000_000_000).optional(),
  quantity: z.number().min(0).max(9_000_000).optional(),
  unitPriceCents: z.number().int().min(0).max(9_000_000_000_000).optional(),
  unitPrice: z.number().min(0).max(90_000_000_000).optional(),
  lineTotalCents: z.number().int().min(0).max(9_000_000_000_000).optional(),
  amount: z.number().min(0).max(90_000_000_000).optional(),
});

const aiExtractionSchema = z.object({
  vendorName: z.string().max(200).nullable().optional(),
  invoiceNumber: z.string().max(100).nullable().optional(),
  issueDate: z.string().max(30).nullable().optional(),
  dueDate: z.string().max(30).nullable().optional(),
  currency: z.string().max(8).nullable().optional(),
  subtotalCents: z.number().int().min(0).max(9_000_000_000_000).nullable().optional(),
  taxCents: z.number().int().min(0).max(9_000_000_000_000).nullable().optional(),
  totalCents: z.number().int().min(0).max(9_000_000_000_000).nullable().optional(),
  lineItems: z.array(aiLineItemSchema).max(60).optional(),
});

export function detectDocumentType(bytes: Uint8Array): { mime: string; extension: string } | null {
  if (bytes.length < 4) return null;
  const startsWith = (signature: number[]) => signature.every((value, index) => bytes[index] === value);
  if (startsWith([0x25, 0x50, 0x44, 0x46])) return { mime: 'application/pdf', extension: 'pdf' };
  if (startsWith([0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', extension: 'jpg' };
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', extension: 'png' };
  }
  return null;
}

export async function pdfText(storagePath: string): Promise<{ text: string; error: string | null }> {
  try {
    const process = Bun.spawn(['pdftotext', '-layout', '-enc', 'UTF-8', storagePath, '-'], {
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const text = await new Response(process.stdout).text();
    const exitCode = await process.exited;
    if (exitCode !== 0) {
      return { text: '', error: 'The PDF text could not be read.' };
    }
    return { text, error: null };
  } catch (error) {
    console.warn('pdftotext is not available', error);
    return { text: '', error: 'PDF text extraction is not available on this server.' };
  }
}

function amountToCents(raw: string | undefined): number | null {
  if (!raw) return null;
  return dollarsToCents(raw.replace(/[^\d.,-]/g, ''));
}

function normalizeDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleaned);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  match = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(cleaned);
  if (match) {
    const month = Number(match[1]);
    const day = Number(match[2]);
    let year = Number(match[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  match = /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/.exec(cleaned);
  if (match) {
    const parsed = new Date(`${match[1]} ${match[2]}, ${match[3]} 00:00:00 UTC`);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function heuristicExtract(rawText: string): ExtractionFields {
  const fields = emptyFields();
  const text = rawText.replace(/\r/g, '');
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const vendorMatch = /(?:bill\s+from|vendor|supplier|from)\s*[:\-]\s*(.+)/i.exec(text);
  if (vendorMatch?.[1]) {
    fields.vendorName = vendorMatch[1].trim().replace(/\s{2,}/g, ' ').slice(0, 200);
  } else if (lines.length > 0) {
    const candidate = lines.find((line) => !/invoice|receipt|statement|page\s+\d/i.test(line));
    if (candidate && candidate.length <= 120) fields.vendorName = candidate;
  }

  const numberMatch = /invoice\s*(?:#|no\.?|number)?\s*[:#\-]?\s*([A-Z0-9][A-Z0-9._\-]{1,40})/i.exec(text);
  if (numberMatch?.[1]) fields.invoiceNumber = numberMatch[1].replace(/[.,;:]$/, '').trim();

  const dueMatch = /due\s*(?:date)?\s*[:\-]?\s*([0-9]{1,4}[./-][0-9]{1,2}[./-][0-9]{1,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/i.exec(text);
  fields.dueDate = normalizeDate(dueMatch?.[1]);
  const issueMatch = /(?:invoice\s+date|issue\s+date|date\s+issued)\s*[:\-]?\s*([0-9]{1,4}[./-][0-9]{1,2}[./-][0-9]{1,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/i.exec(text);
  fields.issueDate = normalizeDate(issueMatch?.[1]);
  if (!fields.issueDate) {
    const allDates = [...text.matchAll(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]\d{2,4})\b/g)]
      .map((match) => normalizeDate(match[1]))
      .filter((value): value is string => Boolean(value));
    const unique = [...new Set(allDates)];
    if (unique[0]) fields.issueDate = unique[0];
    if (!fields.dueDate && unique[1]) fields.dueDate = unique[1];
  }

  const totalMatch = /(?:balance\s+due|total\s+due|amount\s+due|grand\s+total|total)\s*[:]?\s*\$?\s*([\d,]+\.\d{2})/gi;
  const totals = [...text.matchAll(totalMatch)];
  const lastTotal = totals.at(-1)?.[1];
  fields.totalCents = amountToCents(lastTotal);

  const subtotalMatch = /subtotal\s*[:]?\s*\$?\s*([\d,]+\.\d{2})/i.exec(text);
  fields.subtotalCents = amountToCents(subtotalMatch?.[1]);
  const taxMatch = /(?:tax|vat|sales\s+tax)\s*[:]?\s*\$?\s*([\d,]+\.\d{2})/i.exec(text);
  fields.taxCents = amountToCents(taxMatch?.[1]);

  const currencyMatch = /\b(USD|EUR|GBP|CAD|AUD)\b/.exec(text);
  fields.currency = currencyMatch?.[1] ?? (text.includes('$') ? 'USD' : null);

  // Line items are only taken from a clear "description qty unit price amount" style row.
  for (const line of lines) {
    const lineMatch = /^(.{4,120}?)\s+(\d+(?:\.\d{1,3})?)\s+(?:\$|USD\s*)?([\d,]+\.\d{2})\s+(?:\$|USD\s*)?([\d,]+\.\d{2})$/i.exec(line);
    if (!lineMatch) continue;
    const description = lineMatch[1]?.trim();
    const quantity = dollarsToCents(lineMatch[2] ?? '');
    const unitPrice = amountToCents(lineMatch[3]);
    const lineTotal = amountToCents(lineMatch[4]);
    if (!description || quantity === null || unitPrice === null || lineTotal === null) continue;
    const quantityMilli = Math.round(quantity * 1000);
    fields.lineItems.push({
      description,
      quantityMilli,
      unitPriceCents: unitPrice,
      lineTotalCents: computeLineTotalCents(quantityMilli, unitPrice),
    });
    if (fields.lineItems.length >= 40) break;
  }

  return fields;
}

async function aiExtract(rawText: string, currencyHint: string): Promise<ExtractionFields | null> {
  if (!aiConfig().enabled) return null;
  const trimmed = rawText.slice(0, 14_000);
  const response = await aiChat(
    [
      {
        role: 'system',
        content:
          'You extract invoice data. Return one JSON object only. Never invent values. Use null for missing fields. All money values must be integer cents (for example $12.40 is 1240). lineItems are optional; include only lines that are clearly visible. Do not include tax as a line item. Dates must be YYYY-MM-DD.',
      },
      {
        role: 'user',
        content: `Business currency hint: ${currencyHint}\n\nJSON shape: {"vendorName":string|null,"invoiceNumber":string|null,"issueDate":string|null,"dueDate":string|null,"currency":string|null,"subtotalCents":number|null,"taxCents":number|null,"totalCents":number|null,"lineItems":[{"description":string,"quantityMilli":number,"unitPriceCents":number}]}\n\nINVOICE TEXT:\n${trimmed}`,
      },
    ],
    { json: true, maxTokens: 1600, timeoutMs: 30_000 },
  );
  if (!response) return null;
  try {
    const parsed = aiExtractionSchema.parse(JSON.parse(response));
    const fields = emptyFields();
    fields.vendorName = parsed.vendorName ?? null;
    fields.invoiceNumber = parsed.invoiceNumber ?? null;
    fields.issueDate = normalizeDate(parsed.issueDate ?? undefined);
    fields.dueDate = normalizeDate(parsed.dueDate ?? undefined);
    fields.currency = parsed.currency ?? null;
    fields.subtotalCents = parsed.subtotalCents ?? null;
    fields.taxCents = parsed.taxCents ?? null;
    fields.totalCents = parsed.totalCents ?? null;
    fields.lineItems = (parsed.lineItems ?? []).map((item) => {
      const quantityMilli =
        item.quantityMilli ?? (item.quantity !== undefined ? Math.round(item.quantity * 1000) : 1000);
      const unitPriceCents =
        item.unitPriceCents ?? (item.unitPrice !== undefined ? Math.round(item.unitPrice * 100) : 0);
      return {
        description: item.description,
        quantityMilli,
        unitPriceCents,
        lineTotalCents: item.lineTotalCents ?? computeLineTotalCents(quantityMilli, unitPriceCents),
      };
    });
    return fields;
  } catch (error) {
    console.warn('AI extraction returned invalid data', error);
    return null;
  }
}

export async function extractDocument(
  storagePath: string,
  mime: string,
  currency = 'USD',
): Promise<ExtractionResult> {
  const warnings = ['Check every extracted field before you save the invoice.'];
  if (mime.startsWith('image/')) {
    return {
      fields: emptyFields(),
      rawTextPreview: '',
      source: 'manual',
      confidence: 'low',
      warnings: [
        ...warnings,
        'Image OCR is not available in this MVP. The image is stored and attached to the invoice. Enter the fields manually.',
      ],
    };
  }

  const { text, error } = await pdfText(storagePath);
  if (error || text.trim().length === 0) {
    return {
      fields: emptyFields(),
      rawTextPreview: '',
      source: 'manual',
      confidence: 'low',
      warnings: [
        ...warnings,
        error ?? 'This PDF has no selectable text. It may be a scan, so enter the fields manually.',
      ],
    };
  }

  const heuristic = heuristicExtract(text);
  const ai = await aiExtract(text, currency);
  const fields = ai ?? heuristic;
  return {
    fields,
    rawTextPreview: text.slice(0, 20_000),
    source: ai ? 'ai' : 'heuristic',
    confidence: ai ? 'medium' : 'low',
    warnings: [
      ...warnings,
      ...(ai
        ? ['A language model prepared these fields from the document text. Confirm them before saving.']
        : ['Fields were read with simple text rules. Enter or correct anything that is missing.']),
      ...(fields.lineItems.length === 0 ? ['No line items were detected. Add them manually.'] : []),
    ],
  };
}
