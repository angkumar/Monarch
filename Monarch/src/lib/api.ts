export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const BUSINESS_STORAGE_KEY = 'monarch.businessId';

export function getActiveBusinessId(): string | null {
  try {
    return localStorage.getItem(BUSINESS_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setActiveBusinessId(id: string | null): void {
  try {
    if (id) localStorage.setItem(BUSINESS_STORAGE_KEY, id);
    else localStorage.removeItem(BUSINESS_STORAGE_KEY);
  } catch {
    // Storage can be blocked; the app still works within this page load.
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function api<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const businessId = getActiveBusinessId();
  if (businessId) headers['x-business-id'] = businessId;
  if (options.body !== undefined) headers['content-type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      credentials: 'same-origin',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'network_error', 'The server did not respond. Check your connection and try again.');
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'request_failed',
      error?.message ?? `The request failed (${response.status}).`,
      error?.details,
    );
  }
  return (payload?.data ?? payload) as T;
}

export async function uploadDocument(
  file: File,
  options: { kind?: string; invoiceId?: string } = {},
): Promise<{
  document: {
    id: string;
    filename: string;
    mime: string;
    sizeBytes: number;
    extractionStatus: string;
    downloadUrl: string;
    createdAt: string;
  };
  extraction: {
    fields: {
      vendorName: string | null;
      invoiceNumber: string | null;
      issueDate: string | null;
      dueDate: string | null;
      currency: string | null;
      subtotalCents: number | null;
      taxCents: number | null;
      totalCents: number | null;
      lineItems: Array<{
        description: string;
        quantityMilli: number;
        unitPriceCents: number;
        lineTotalCents: number;
      }>;
    };
    rawTextPreview: string;
    source: 'ai' | 'heuristic' | 'manual';
    confidence: 'high' | 'medium' | 'low';
    warnings: string[];
  };
}> {
  const form = new FormData();
  form.append('file', file);
  form.append('kind', options.kind ?? 'invoice');
  if (options.invoiceId) form.append('invoiceId', options.invoiceId);

  const headers: Record<string, string> = {};
  const businessId = getActiveBusinessId();
  if (businessId) headers['x-business-id'] = businessId;

  const response = await fetch('/api/documents', {
    method: 'POST',
    headers,
    credentials: 'same-origin',
    body: form,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'upload_failed',
      payload?.error?.message ?? 'The document could not be uploaded.',
    );
  }
  return payload.data;
}

export async function downloadCsv(path: string, filename: string): Promise<void> {
  const businessId = getActiveBusinessId();
  const response = await fetch(`/api${path}`, {
    headers: businessId ? { 'x-business-id': businessId } : {},
    credentials: 'same-origin',
  });
  if (!response.ok) {
    throw new ApiError(response.status, 'export_failed', 'The export could not be downloaded.');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
