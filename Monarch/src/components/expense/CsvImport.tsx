import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn, formatMoney } from '@/lib/format';
import { useSession } from '@/lib/session';
import { expenseCategoryLabel } from '@/lib/categories';
import { Button, Modal, useToast } from '@/components/ui';

interface ImportRow {
  row: number;
  valid: boolean;
  errors: string[];
  data?: {
    description: string;
    amountCents: number;
    spentOn: string;
    category: string;
    vendorName: string | null;
    isRecurring: boolean;
  };
}

interface ImportPreview {
  dryRun: boolean;
  rows: ImportRow[];
  validCount: number;
  invalidCount: number;
  imported?: number;
}

const SAMPLE = `Date,Description,Amount,Vendor,Category,Recurring
2026-12-01,Figma team plan,45.00,Figma,software,true
2026-12-03,Courier delivery,38.50,Meridian Print,office,false
2026-12-05,Google Ads campaign,320.00,,marketing,false`;

export function CsvImport({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeBusiness } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCsv('');
    setFileName('');
    setPreview(null);
    setError(null);
    setBusy(false);
    if (fileInput.current) fileInput.current.value = '';
  }, [open]);

  async function readFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setError('Choose a .csv file.');
      return;
    }
    if (file.size > 1_000_000) {
      setError('The file must be 1 MB or smaller. Split it into smaller imports.');
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setCsv(text);
    setPreview(null);
  }

  async function validate() {
    if (!csv.trim()) return setError('Choose a CSV file or paste rows first.');
    setBusy(true);
    setError(null);
    try {
      const result = await api<ImportPreview>('/expenses/import', { method: 'POST', body: { csv, dryRun: true } });
      setPreview(result);
    } catch (caught) {
      setPreview(null);
      setError(caught instanceof Error ? caught.message : 'The CSV could not be checked.');
    } finally {
      setBusy(false);
    }
  }

  async function importRows() {
    if (!preview || preview.validCount === 0) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<ImportPreview>('/expenses/import', { method: 'POST', body: { csv, dryRun: false } });
      addToast(`${result.imported ?? result.validCount} expenses imported`, {
        description: result.invalidCount > 0 ? `${result.invalidCount} rows were skipped.` : 'Vendors were matched or created automatically.',
      });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The import failed.');
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    const blob = new Blob([SAMPLE], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'monarch-expenses-template.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  const invalidRows = preview?.rows.filter((row) => !row.valid).slice(0, 25) ?? [];
  const validRows = preview?.rows.filter((row) => row.valid).slice(0, 5) ?? [];

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Import expenses from CSV"
      description="Validate the file first. Invalid rows are reported by line number and nothing is written until you import."
      size="wide"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          {preview ? (
            <>
              <Button variant="secondary" onClick={() => void validate()} loading={busy}>Check again</Button>
              <Button variant="primary" onClick={() => void importRows()} disabled={preview.validCount === 0} loading={busy}>
                Import {preview.validCount} {preview.validCount === 1 ? 'row' : 'rows'}
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => void validate()} loading={busy} disabled={!csv.trim()}>
              Validate CSV
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <div role="alert" className="flex items-start gap-2.5 rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
          </div>
        ) : null}

        {!preview ? (
          <>
            <label
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded border border-dashed px-6 py-8 text-center transition',
                dragging ? 'border-brass/60 bg-brass-soft' : 'border-line-strong bg-surface-2 hover:border-dim',
              )}
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                void readFile(event.dataTransfer.files[0]);
              }}
            >
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => void readFile(event.target.files?.[0])}
              />
              <FileSpreadsheet size={24} className="text-brass" strokeWidth={1.7} />
              <span className="mt-2.5 text-[14px] font-semibold text-ink">{fileName || 'Drop a CSV file here'}</span>
              <span className="mt-1 text-[13px] text-muted">or click to choose · 1 MB max · 500 rows max</span>
            </label>

            <div className="flex items-center justify-between gap-3">
              <span className="field-label">Or paste CSV rows</span>
              <button type="button" onClick={downloadTemplate} className="flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline">
                <Download size={14} /> Download template
              </button>
            </div>
            <textarea
              aria-label="CSV content"
              value={csv}
              onChange={(event) => { setCsv(event.target.value); setPreview(null); }}
              placeholder={SAMPLE}
              className="input min-h-[170px] w-full resize-y font-mono text-[12.5px] font-medium leading-relaxed"
              spellCheck={false}
            />
            <p className="text-[13px] leading-relaxed text-muted">
              Required columns: date, description, amount. Optional: vendor, category, recurring. Dates can be YYYY-MM-DD
              or MM/DD/YYYY. Amounts use decimals such as 120.50. Vendor names are matched case-insensitively and new vendors are created.
            </p>
          </>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded border border-line bg-surface-2 px-3.5 py-3">
                <div className="text-[12.5px] font-semibold text-muted">Rows found</div>
                <div className="money mt-1 text-[20px] font-semibold text-ink">{preview.rows.length}</div>
              </div>
              <div className="rounded border border-good/30 bg-good/[0.06] px-3.5 py-3">
                <div className="text-[12.5px] font-semibold text-muted">Ready to import</div>
                <div className="money mt-1 text-[20px] font-semibold text-good">{preview.validCount}</div>
              </div>
              <div className="rounded border border-bad/30 bg-bad/[0.06] px-3.5 py-3">
                <div className="text-[12.5px] font-semibold text-muted">Rows with errors</div>
                <div className="money mt-1 text-[20px] font-semibold text-bad">{preview.invalidCount}</div>
              </div>
            </div>

            {validRows.length > 0 ? (
              <div className="overflow-hidden rounded border border-line">
                <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-3.5 py-2.5 text-[12.5px] font-semibold text-muted">
                  <CheckCircle2 size={14} className="text-good" /> First valid rows
                </div>
                {validRows.map((row) => (
                  <div key={row.row} className="flex items-center gap-3 border-b border-line px-3.5 py-2.5 text-[13.5px] last:border-b-0">
                    <span className="mono w-8 shrink-0 text-[12.5px] text-muted">#{row.row}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{row.data?.description}</span>
                    <span className="hidden text-[12.5px] text-muted sm:block">{row.data?.spentOn}</span>
                    <span className="hidden text-[12.5px] text-muted sm:block">{row.data ? expenseCategoryLabel(row.data.category) : ''}</span>
                    <span className="money text-[13px] font-semibold text-ink">{formatMoney(row.data?.amountCents ?? 0, currency)}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {invalidRows.length > 0 ? (
              <div className="max-h-[200px] overflow-y-auto rounded border border-bad/25">
                <div className="sticky top-0 flex items-center gap-2 border-b border-bad/30 bg-bad/[0.06] px-3.5 py-2.5 text-[12.5px] font-semibold text-bad">
                  <AlertTriangle size={14} /> Rows that will be skipped
                </div>
                {invalidRows.map((row) => (
                  <div key={row.row} className="border-b border-line px-3.5 py-2.5 last:border-b-0">
                    <span className="mono text-[12.5px] text-muted">Row {row.row}</span>
                    <span className="ml-2.5 text-[13px] font-medium text-body">{row.errors.join(' ')}</span>
                  </div>
                ))}
                {preview.invalidCount > invalidRows.length ? (
                  <p className="px-3.5 py-2.5 text-[13px] text-muted">And {preview.invalidCount - invalidRows.length} more rows with errors.</p>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded border border-good/30 bg-good/[0.06] px-3.5 py-3 text-[13.5px] font-medium text-good">
                <CheckCircle2 size={16} /> Every row passed validation. Importing writes all of them in one transaction.
              </div>
            )}

            <button type="button" onClick={() => setPreview(null)} className="flex items-center gap-2 text-[13.5px] font-semibold text-brand hover:underline">
              <UploadCloud size={15} /> Edit or choose another file
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
