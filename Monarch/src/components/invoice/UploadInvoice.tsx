import { AlertTriangle, CheckCircle2, FileText, Image as ImageIcon, Sparkles, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { uploadDocument } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { InvoiceDirection } from '@/lib/types';
import { cn, formatDate, formatMoney, formatQuantity } from '@/lib/format';
import { Badge, Button, Modal, Segmented } from '@/components/ui';

type UploadResult = Awaited<ReturnType<typeof uploadDocument>>;

export interface UploadReadyPayload {
  direction: InvoiceDirection;
  vendorName?: string | null;
  invoiceNumber?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  taxCents?: number | null;
  lineItems?: Array<{ description: string; quantityMilli: number; unitPriceCents: number }>;
  sourceDocumentId: string;
  filename: string;
  warnings: string[];
}

export function UploadInvoice({
  open,
  onOpenChange,
  onReady,
  direction: initialDirection = 'payable',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReady: (payload: UploadReadyPayload) => void;
  direction?: InvoiceDirection;
}) {
  const { activeBusiness } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const inputRef = useRef<HTMLInputElement>(null);
  const [direction, setDirection] = useState<InvoiceDirection>(initialDirection);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [dragging, setDragging] = useState(false);

  function reset() {
    setResult(null);
    setError(null);
    setFileName('');
    setUploading(false);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > 10 * 1024 * 1024) {
      setError('Use a file of 10 MB or smaller.');
      return;
    }
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      setError('Use a PDF, JPEG or PNG file. The server also checks the file signature.');
      return;
    }
    setFileName(file.name);
    setUploading(true);
    setResult(null);
    try {
      const uploaded = await uploadDocument(file, { kind: 'invoice' });
      setResult(uploaded);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The document could not be uploaded.');
    } finally {
      setUploading(false);
    }
  }

  function useResult() {
    if (!result) return;
    const fields = result.extraction.fields;
    onReady({
      direction,
      vendorName: fields.vendorName,
      invoiceNumber: fields.invoiceNumber,
      issueDate: fields.issueDate,
      dueDate: fields.dueDate,
      taxCents: fields.taxCents,
      lineItems: fields.lineItems,
      sourceDocumentId: result.document.id,
      filename: result.document.filename,
      warnings: result.extraction.warnings,
    });
    onOpenChange(false);
    window.setTimeout(reset, 200);
  }

  const confidenceTone = result?.extraction.confidence === 'high' ? 'good' : result?.extraction.confidence === 'medium' ? 'warn' : 'neutral';

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Upload an invoice document"
      description="PDF text is read for review. The document stays unlinked until you save the invoice."
      size="wide"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={useResult} disabled={!result}>
            Review in invoice form
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Segmented
          label="Document type"
          items={[
            { id: 'payable', label: 'Vendor bill' },
            { id: 'receivable', label: 'Customer invoice' },
          ]}
          value={direction}
          onChange={(value) => setDirection(value as InvoiceDirection)}
        />

        {error ? (
          <div className="flex items-start gap-2.5 rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span role="alert">{error}</span>
          </div>
        ) : null}

        {!result ? (
          <label
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center rounded border border-dashed px-6 py-10 text-center transition',
              dragging ? 'border-brand bg-brand-soft' : 'border-line-strong bg-surface-2 hover:border-dim',
            )}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void handleFile(event.dataTransfer.files[0]);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="sr-only"
              aria-label="Choose an invoice document"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <span className="flex size-12 items-center justify-center rounded border border-line bg-surface">
              {uploading ? <span className="spinner text-brand" /> : <UploadCloud size={22} className="text-brand" strokeWidth={1.8} />}
            </span>
            <span className="mt-4 text-[15.5px] font-semibold text-ink">
              {uploading ? 'Reading the document…' : 'Drop a PDF or image here'}
            </span>
            <span className="mt-1.5 text-[13.5px] text-muted">
              {uploading ? fileName : 'or choose a file · PDF, JPEG or PNG · 10 MB maximum'}
            </span>
            <span className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12.5px] font-medium text-muted">
              <span className="flex items-center gap-2">
                <FileText size={15} aria-hidden="true" /> PDF text is extracted
              </span>
              <span className="flex items-center gap-2">
                <ImageIcon size={15} aria-hidden="true" /> Images are entered by hand
              </span>
            </span>
          </label>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3 rounded border border-line bg-surface-2 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded border border-line bg-surface">
                  <FileText size={18} className="text-muted" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-ink">{result.document.filename}</p>
                  <p className="mt-0.5 text-[12.5px] text-muted">
                    {(result.document.sizeBytes / 1024).toFixed(0)} KB ·{' '}
                    {result.extraction.source === 'ai'
                      ? 'Model extraction'
                      : result.extraction.source === 'heuristic'
                        ? 'Text rule extraction'
                        : 'Manual entry needed'}
                  </p>
                </div>
              </div>
              <Badge tone={confidenceTone}>{result.extraction.confidence} confidence</Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Vendor', result.extraction.fields.vendorName ?? 'Not found'],
                ['Invoice number', result.extraction.fields.invoiceNumber ?? 'Not found'],
                ['Issue date', result.extraction.fields.issueDate ? formatDate(result.extraction.fields.issueDate) : 'Not found'],
                ['Due date', result.extraction.fields.dueDate ? formatDate(result.extraction.fields.dueDate) : 'Not found'],
                ['Subtotal', result.extraction.fields.subtotalCents !== null ? formatMoney(result.extraction.fields.subtotalCents, currency) : 'Not found'],
                ['Total', result.extraction.fields.totalCents !== null ? formatMoney(result.extraction.fields.totalCents, currency) : 'Not found'],
              ].map(([label, value]) => (
                <div key={label} className="inset px-3.5 py-3">
                  <div className="text-[12.5px] font-semibold text-muted">{label}</div>
                  <div className="mt-1 truncate text-[14px] font-medium text-ink">{value}</div>
                </div>
              ))}
            </div>

            {result.extraction.fields.lineItems.length > 0 ? (
              <div className="overflow-hidden rounded border border-line">
                <div className="border-b border-line bg-surface-2 px-3.5 py-2.5 text-[12.5px] font-semibold text-muted">
                  Detected line items. Check each line against the document.
                </div>
                {result.extraction.fields.lineItems.map((item, index) => (
                  <div
                    key={`${item.description}-${index}`}
                    className="flex items-baseline gap-3 border-b border-line px-3.5 py-2.5 text-[13.5px] last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{item.description}</span>
                    <span className="mono text-[13px] text-muted">{formatQuantity(item.quantityMilli)}</span>
                    <span className="money w-28 text-right text-[13.5px] font-semibold text-ink">{formatMoney(item.lineTotalCents, currency)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded border border-warn/35 bg-warn/[0.06] px-3.5 py-3 text-[13.5px] leading-relaxed text-body">
                No line items were detected. Add them in the invoice form and check each line against the document before
                saving.
              </div>
            )}

            {result.extraction.warnings.length > 0 ? (
              <div className="rounded border border-brass/30 bg-brass-soft px-3.5 py-3">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-brass">
                  <Sparkles size={15} aria-hidden="true" /> Before you save
                </div>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {result.extraction.warnings.map((warning) => (
                    <li key={warning} className="text-[13px] leading-relaxed text-body">
                      — {warning}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.extraction.rawTextPreview ? (
              <details className="rounded border border-line">
                <summary className="cursor-pointer px-3.5 py-2.5 text-[13.5px] font-medium text-muted hover:text-ink">Show extracted text</summary>
                <pre className="max-h-44 overflow-auto whitespace-pre-wrap border-t border-line bg-surface-2 p-3.5 font-mono text-[12px] leading-relaxed text-muted">
                  {result.extraction.rawTextPreview.slice(0, 5000)}
                </pre>
              </details>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={reset}>
                Upload another file
              </Button>
              <span className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
                <CheckCircle2 size={15} className="text-good" aria-hidden="true" /> Document stored and access controlled
              </span>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
