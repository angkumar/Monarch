import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Check, CheckCircle2, Copy, Info, Minus, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn, formatMoney } from '@/lib/format';

/* ------------------------------------------------------------------------- */
/* Brand                                                                     */
/* ------------------------------------------------------------------------- */

export function CrownMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn('brand-mark', className)}>
      <path
        d="M3.5 8.5 7.4 13l4.6-7 4.6 7 3.9-4.5-1.5 10.5H5L3.5 8.5Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M6.5 21h11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="3.5" cy="7.7" r="1.05" fill="currentColor" />
      <circle cx="20.5" cy="7.7" r="1.05" fill="currentColor" />
      <circle cx="12" cy="5" r="1.05" fill="currentColor" />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <CrownMark size={compact ? 17 : 20} />
      <span className="brand-word">Monarch</span>
    </span>
  );
}

/* ------------------------------------------------------------------------- */
/* Buttons                                                                   */
/* ------------------------------------------------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', loading = false, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={cn('btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function IconButton({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button className={cn('icon-btn', className)} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------------- */
/* Form controls                                                             */
/* ------------------------------------------------------------------------- */

export function Field({
  label,
  hint,
  error,
  children,
  className,
  htmlFor,
  optional,
}: {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
  optional?: boolean;
}) {
  return (
    <div className={cn('field', className)}>
      {label ? (
        <label className="field-label flex items-baseline gap-1.5" htmlFor={htmlFor}>
          {label}
          {optional ? <span className="text-[12.5px] font-medium text-muted">optional</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('input', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('input', className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn('input', className)} {...props}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={cn('switch', checked && 'on')} onClick={() => onChange(!checked)} />
  );
}

/* ------------------------------------------------------------------------- */
/* Display                                                                   */
/* ------------------------------------------------------------------------- */

export function Money({
  cents,
  currency = 'USD',
  className,
  showCents = true,
}: {
  cents: number | null | undefined;
  currency?: string;
  className?: string;
  showCents?: boolean;
}) {
  if (cents === null || cents === undefined) return <span className={cn('money', className)}>—</span>;
  return <span className={cn('money', className)}>{formatMoney(cents, currency, { showCents })}</span>;
}

type BadgeTone = 'neutral' | 'gold' | 'good' | 'bad' | 'warn' | 'info';

export function Badge({ children, tone = 'neutral', dot = false, className }: { children: ReactNode; tone?: BadgeTone; dot?: boolean; className?: string }) {
  return (
    <span className={cn('badge', `badge-${tone}`, className)}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  );
}

const invoiceStatusTone: Record<string, BadgeTone> = {
  paid: 'good',
  open: 'neutral',
  partial: 'warn',
  overdue: 'bad',
  draft: 'neutral',
  void: 'neutral',
};
const invoiceStatusLabel: Record<string, string> = {
  paid: 'Paid',
  open: 'Open',
  partial: 'Partly paid',
  overdue: 'Overdue',
  draft: 'Draft',
  void: 'Void',
};

export function InvoiceStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={invoiceStatusTone[status] ?? 'neutral'} dot>
      {invoiceStatusLabel[status] ?? status}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const tone: BadgeTone = severity === 'high' ? 'bad' : severity === 'medium' ? 'warn' : severity === 'low' ? 'info' : 'neutral';
  const label = severity === 'info' ? 'Info' : severity.charAt(0).toUpperCase() + severity.slice(1);
  return <Badge tone={tone}>{label}</Badge>;
}

export function ClassificationBadge({ classification }: { classification: string }) {
  const map: Record<string, { label: string; tone: BadgeTone }> = {
    confirmed: { label: 'Confirmed variance', tone: 'bad' },
    potential: { label: 'Potential issue', tone: 'warn' },
    missing_documentation: { label: 'Missing documents', tone: 'info' },
    informational: { label: 'For information', tone: 'neutral' },
  };
  const item = map[classification] ?? { label: classification, tone: 'neutral' as BadgeTone };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export function FindingStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: BadgeTone }> = {
    open: { label: 'Open', tone: 'warn' },
    investigating: { label: 'Investigating', tone: 'info' },
    resolved: { label: 'Resolved', tone: 'good' },
    dismissed: { label: 'Dismissed', tone: 'neutral' },
  };
  const item = map[status] ?? { label: status, tone: 'neutral' as BadgeTone };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export function Status({ tone = 'neutral', children }: { tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info'; children: ReactNode }) {
  return (
    <span className="status">
      <span className={cn('status-dot', tone !== 'neutral' && `status-dot-${tone}`)} />
      {children}
    </span>
  );
}

export function Delta({ value, label, invert = false }: { value: number | null; label: string; invert?: boolean }) {
  if (value === null) return <span className="delta delta-flat">No prior activity to compare</span>;
  const flat = Math.abs(value) < 0.05;
  const rising = value > 0;
  const good = flat ? null : invert ? !rising : rising;
  const Icon = flat ? Minus : rising ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn('delta', good === null && 'delta-flat', good === true && 'delta-up', good === false && 'delta-down')}>
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
      <span>
        {flat ? 'Flat' : `${Math.abs(value).toFixed(1)}%`} <span className="font-medium text-muted">{label}</span>
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------------- */
/* Structure                                                                 */
/* ------------------------------------------------------------------------- */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow mb-2">{eyebrow}</div> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="page-description mt-2 max-w-[68ch]">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ children, className, as: Component = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' }) {
  return <Component className={cn('panel', className)}>{children}</Component>;
}

export function PanelHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4', className)}>
      <div className="min-w-0">
        <h2 className="section-title">{title}</h2>
        {description ? <p className="mt-1 text-[13px] font-medium leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0 sm:pt-0.5">{action}</div> : null}
    </div>
  );
}

export function SectionHead({
  title,
  description,
  action,
  id,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line-strong pb-2.5">
      <div className="min-w-0">
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {description ? <p className="mt-1 max-w-[72ch] text-[13px] font-medium leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-start justify-center px-5 text-left', compact ? 'py-7' : 'py-12')}>
      {Icon ? <Icon size={20} className="mb-3 text-muted" strokeWidth={1.8} aria-hidden="true" /> : null}
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-[52ch] text-[13.5px] font-medium leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}

export function LoadingPanel({ rows = 5 }: { rows?: number }) {
  return (
    <div className="panel p-4">
      <Skeleton className="h-3 w-36" />
      <div className="mt-4 flex flex-col gap-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="panel p-6">
      <AlertTriangle className="text-warn" size={20} strokeWidth={1.8} aria-hidden="true" />
      <p className="mt-2.5 text-[15px] font-semibold text-ink">This did not load</p>
      <p className="mt-1 max-w-[56ch] text-[13.5px] font-medium leading-relaxed text-muted">{message ?? 'The server did not return the data. Try again.'}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Tabs, segmented control, chips                                            */
/* ------------------------------------------------------------------------- */

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function move(event: React.KeyboardEvent, index: number) {
    const last = items.length - 1;
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = last;
    if (next === null) return;
    event.preventDefault();
    onChange(items[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div className={cn('tabs', className)} role="tablist">
      {items.map((item, index) => (
        <button
          key={item.id}
          ref={(node) => {
            refs.current[index] = node;
          }}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          tabIndex={value === item.id ? 0 : -1}
          className={cn('tab', value === item.id && 'active')}
          onClick={() => onChange(item.id)}
          onKeyDown={(event) => move(event, index)}
        >
          {item.label}
          {item.count !== undefined ? <span className="tab-count">{item.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: Array<{ id: T; label: string; icon?: LucideIcon }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" aria-pressed={value === item.id} onClick={() => onChange(item.id)}>
          {item.icon ? <item.icon size={14} aria-hidden="true" /> : null}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({
  children,
  active,
  onClick,
  onRemove,
  title,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  title?: string;
}) {
  if (onRemove) {
    return (
      <span className="chip" data-active={active ? 'true' : undefined} title={title}>
        {children}
        <button type="button" onClick={onRemove} aria-label="Remove filter" className="-mr-1 text-dim hover:text-ink">
          <X size={14} />
        </button>
      </span>
    );
  }
  return (
    <button type="button" className="chip" data-active={active ? 'true' : undefined} onClick={onClick} aria-pressed={active} title={title}>
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export function ProgressBar({ value, tone = 'gold' }: { value: number; tone?: 'gold' | 'good' | 'bad' }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-surface-3" role="presentation">
      <div
        className={cn('h-full rounded-[2px]', tone === 'gold' ? 'bg-brand' : tone === 'good' ? 'bg-good' : 'bg-bad')}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Modal                                                                     */
/* ------------------------------------------------------------------------- */

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'wide' | 'xl';
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className={cn('modal-content', size === 'wide' && 'modal-wide', size === 'xl' && 'modal-xl')}>
          <div className="modal-header flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-muted">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">Dialog content</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button className="icon-btn -mr-1.5 -mt-1" aria-label="Close">
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>
          <div className="modal-body">{children}</div>
          {footer ? <div className="modal-footer">{footer}</div> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  loading = false,
  note,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  loading?: boolean;
  note?: string;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="inset p-3.5 text-[13px] font-medium leading-relaxed text-muted">
        {note ?? 'This action is recorded in the audit log when it changes financial records.'}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------------- */
/* Side sheet — evidence rail                                                */
/* ------------------------------------------------------------------------- */

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className={cn('sheet', wide && 'sheet-wide')}>
          <div className="sheet-header flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-muted">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">Detail panel</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button className="icon-btn -mr-1.5 -mt-1" aria-label="Close panel">
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>
          <div className="sheet-body">{children}</div>
          {footer ? <div className="sheet-footer">{footer}</div> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ------------------------------------------------------------------------- */
/* Toasts                                                                    */
/* ------------------------------------------------------------------------- */

type ToastTone = 'success' | 'error' | 'info';
interface ToastItem {
  id: string;
  message: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  addToast: (message: string, options?: { tone?: ToastTone; description?: string }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, options?: { tone?: ToastTone; description?: string }) => {
      const id = crypto.randomUUID();
      setItems((current) => [...current.slice(-3), { id, message, description: options?.description, tone: options?.tone ?? 'success' }]);
      window.setTimeout(() => remove(id), 5200);
    },
    [remove],
  );

  const value = useMemo(() => ({ addToast }), [addToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite" aria-atomic="false">
        {items.map((item) => {
          const Icon = item.tone === 'success' ? CheckCircle2 : item.tone === 'error' ? AlertTriangle : Info;
          return (
            <div key={item.id} className="toast rise pointer-events-auto" role="status">
              <Icon
                size={17}
                className={cn('mt-0.5 shrink-0', item.tone === 'success' ? 'text-good' : item.tone === 'error' ? 'text-bad' : 'text-info')}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold leading-snug text-ink">{item.message}</p>
                {item.description ? <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-muted">{item.description}</p> : null}
              </div>
              <button className="text-muted transition hover:text-ink" onClick={() => remove(item.id)} aria-label="Dismiss">
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

/* ------------------------------------------------------------------------- */
/* Small helpers                                                             */
/* ------------------------------------------------------------------------- */

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? 'Copied' : label}
    </Button>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const letters = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-brand-soft font-semibold text-brand',
        size === 'sm' ? 'size-8 text-[12px]' : 'size-9 text-[13px]',
      )}
      aria-hidden="true"
    >
      {letters || 'M'}
    </span>
  );
}
