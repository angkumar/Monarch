import { Hono } from 'hono';
import { and, desc, eq } from 'drizzle-orm';
import { mkdirSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { requireAuth, requireBusiness, requireRole, type AppEnv } from '../auth';
import { db, newId, sha256 } from '../db';
import { documents, invoices } from '../db/schema';
import { AppError, safeJson } from '../lib/http';
import { enforceRateLimit } from '../lib/rate-limit';
import { writeAuditLog } from '../lib/audit-log';
import { detectDocumentType, extractDocument } from '../services/extraction';

const documentRoutes = new Hono<AppEnv>();
documentRoutes.use('*', requireAuth, requireBusiness);

const uploadRoot = resolve(process.env.UPLOAD_DIR ?? './data/uploads');
const maxBytes = Math.max(1, Number(process.env.MAX_UPLOAD_MB ?? 10)) * 1024 * 1024;
const allowedKinds = new Set(['invoice', 'purchase_order', 'contract', 'work_record', 'receipt', 'other']);

function publicDocument(row: typeof documents.$inferSelect) {
  const { storagePath: _storagePath, ...rest } = row;
  return {
    ...rest,
    extracted: safeJson<Record<string, unknown> | null>(row.extractedJson, null),
    downloadUrl: `/api/documents/${row.id}/file`,
  };
}

documentRoutes.get('/', (c) => {
  const businessId = c.get('businessId');
  const invoiceId = c.req.query('invoiceId');
  const rows = db
    .select()
    .from(documents)
    .where(
      invoiceId
        ? and(eq(documents.businessId, businessId), eq(documents.invoiceId, invoiceId))
        : eq(documents.businessId, businessId),
    )
    .orderBy(desc(documents.createdAt))
    .all();
  return c.json({ data: rows.map(publicDocument) });
});

documentRoutes.get('/:id', (c) => {
  const businessId = c.get('businessId');
  const row = db
    .select()
    .from(documents)
    .where(and(eq(documents.id, c.req.param('id')), eq(documents.businessId, businessId)))
    .get();
  if (!row) throw new AppError(404, 'document_not_found', 'Document not found.');
  return c.json({ data: publicDocument(row) });
});

documentRoutes.post('/', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const business = c.get('business');
  enforceRateLimit(c, 'upload', 40, 60 * 60 * 1000, user.id);

  const contentLength = Number(c.req.header('content-length') ?? 0);
  if (contentLength > maxBytes + 200_000) {
    throw new AppError(413, 'file_too_large', `Documents must be ${Math.round(maxBytes / 1024 / 1024)} MB or smaller.`);
  }

  let form: FormData;
  try {
    form = await c.req.raw.formData();
  } catch {
    throw new AppError(400, 'invalid_upload', 'Send the document as multipart form data.');
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    throw new AppError(400, 'file_required', 'Choose a PDF, JPEG or PNG file.');
  }
  if (file.size === 0) throw new AppError(400, 'empty_file', 'The file is empty.');
  if (file.size > maxBytes) {
    throw new AppError(413, 'file_too_large', `Documents must be ${Math.round(maxBytes / 1024 / 1024)} MB or smaller.`);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectDocumentType(bytes);
  if (!detected) {
    throw new AppError(415, 'unsupported_file', 'Only PDF, JPEG and PNG files are accepted. The file signature did not match.');
  }

  const kindRaw = String(form.get('kind') ?? 'invoice');
  const kind = allowedKinds.has(kindRaw) ? (kindRaw as typeof documents.$inferInsert.kind) : 'invoice';
  const invoiceIdRaw = String(form.get('invoiceId') ?? '').trim();
  let invoiceId: string | null = null;
  if (invoiceIdRaw) {
    const invoice = db
      .select({ id: invoices.id })
      .from(invoices)
      .where(and(eq(invoices.id, invoiceIdRaw), eq(invoices.businessId, businessId)))
      .get();
    if (!invoice) throw new AppError(400, 'invoice_not_found', 'Invoice not found.');
    invoiceId = invoice.id;
  }

  const id = newId();
  const fileName = file.name.replace(/[\r\n"]/g, '').slice(0, 180) || `document.${detected.extension}`;
  const directory = join(uploadRoot, businessId);
  mkdirSync(directory, { recursive: true });
  const storagePath = join(directory, `${id}.${detected.extension}`);
  if (!resolve(storagePath).startsWith(uploadRoot)) {
    throw new AppError(400, 'invalid_path', 'The document could not be stored.');
  }
  await Bun.write(storagePath, bytes);
  const hash = sha256(bytes);

  let extraction;
  try {
    extraction = await extractDocument(storagePath, detected.mime, business.currency);
  } catch (error) {
    console.error('Document extraction failed', error);
    extraction = {
      fields: {
        vendorName: null,
        invoiceNumber: null,
        issueDate: null,
        dueDate: null,
        currency: null,
        subtotalCents: null,
        taxCents: null,
        totalCents: null,
        lineItems: [],
      },
      rawTextPreview: '',
      source: 'manual' as const,
      confidence: 'low' as const,
      warnings: ['Automatic extraction failed. Enter the invoice fields manually.'],
    };
  }

  const extractionStatus =
    extraction.source === 'manual' ? 'manual' : extraction.source === 'ai' || extraction.source === 'heuristic' ? 'extracted' : 'failed';
  const extractedJson = JSON.stringify({
    fields: extraction.fields,
    source: extraction.source,
    confidence: extraction.confidence,
    warnings: extraction.warnings,
  });

  db.insert(documents)
    .values({
      id,
      businessId,
      invoiceId,
      uploadedBy: user.id,
      filename: fileName,
      mime: detected.mime,
      sizeBytes: bytes.length,
      sha256: hash,
      storagePath,
      kind,
      extractionStatus,
      extractedJson,
    })
    .run();

  writeAuditLog(c, 'document.uploaded', 'document', id, {
    filename: fileName,
    invoiceId,
    sizeBytes: bytes.length,
  });

  const row = db.select().from(documents).where(eq(documents.id, id)).get();
  if (!row) throw new AppError(500, 'upload_failed', 'The document was saved but could not be read back.');
  return c.json(
    {
      data: {
        document: publicDocument(row),
        extraction: {
          ...extraction,
          fields: extraction.fields,
        },
      },
    },
    201,
  );
});

documentRoutes.get('/:id/file', async (c) => {
  const businessId = c.get('businessId');
  const row = db
    .select()
    .from(documents)
    .where(and(eq(documents.id, c.req.param('id')), eq(documents.businessId, businessId)))
    .get();
  if (!row) throw new AppError(404, 'document_not_found', 'Document not found.');
  const file = Bun.file(row.storagePath);
  if (!(await file.exists())) {
    throw new AppError(404, 'file_missing', 'The stored file is missing. Upload it again.');
  }
  const filename = row.filename.replace(/[^\w.\- ()]/g, '_');
  return new Response(file, {
    headers: {
      'Content-Type': row.mime,
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Content-Length': String(file.size),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

documentRoutes.delete('/:id', requireRole('owner', 'admin'), async (c) => {
  const businessId = c.get('businessId');
  const row = db
    .select()
    .from(documents)
    .where(and(eq(documents.id, c.req.param('id')), eq(documents.businessId, businessId)))
    .get();
  if (!row) throw new AppError(404, 'document_not_found', 'Document not found.');
  db.delete(documents).where(eq(documents.id, row.id)).run();
  try {
    await unlink(row.storagePath);
  } catch (error) {
    console.warn('Could not remove stored file', error);
  }
  writeAuditLog(c, 'document.deleted', 'document', row.id, { filename: row.filename });
  return c.json({ data: { ok: true } });
});

export default documentRoutes;
