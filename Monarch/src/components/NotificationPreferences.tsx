import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/format';
import { Button, Skeleton, Toggle, useToast } from '@/components/ui';

const LABELS: Array<{ type: string; label: string; hint: string }> = [
  { type: 'invoice_due_soon', label: 'Invoices due soon', hint: 'Customer invoices due in the next 7 days.' },
  { type: 'invoice_overdue', label: 'Overdue invoices', hint: 'Customer invoices past their due date.' },
  { type: 'bill_due_soon', label: 'Bills due soon', hint: 'Vendor bills due or already overdue.' },
  { type: 'finding_open', label: 'Unresolved audit findings', hint: 'High and medium findings that still need a decision.' },
  { type: 'low_stock', label: 'Low inventory', hint: 'Items at or below their reorder level.' },
  { type: 'recurring_expense', label: 'Recurring costs', hint: 'Marked recurring expenses in the current month.' },
];

export function NotificationPreferences({ compact = false }: { compact?: boolean }) {
  const { activeBusinessId } = useSession();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [preferences, setPreferences] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'notification-preferences'],
    queryFn: () => api<Array<{ type: string; enabled: boolean }>>('/businesses/notification-preferences'),
    enabled: Boolean(activeBusinessId),
  });

  useEffect(() => {
    if (!query.data) return;
    const next = Object.fromEntries(query.data.map((item) => [item.type, item.enabled]));
    setPreferences(next);
    setSaved(next);
  }, [query.data]);

  const save = useMutation({
    mutationFn: (next: Record<string, boolean>) =>
      api('/businesses/notification-preferences', {
        method: 'PATCH',
        body: { preferences: Object.entries(next).map(([type, enabled]) => ({ type, enabled })) },
      }),
    onSuccess: (_, variables) => {
      setSaved(variables);
      addToast('Notification preferences saved');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => {
      addToast('Preferences did not save', { tone: 'error', description: error.message });
      void query.refetch();
    },
  });

  const dirty = LABELS.some((item) => (preferences[item.type] ?? true) !== (saved[item.type] ?? true));

  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-3 py-1">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="divide-y divide-line border-t border-line">
        {LABELS.map((item) => (
          <div key={item.type} className={cn('flex items-start justify-between gap-6', compact ? 'py-3.5' : 'py-4')}>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-ink">{item.label}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{item.hint}</p>
            </div>
            <div className="shrink-0 pt-0.5">
              <Toggle
                checked={preferences[item.type] ?? true}
                onChange={(value) => setPreferences((current) => ({ ...current, [item.type]: value }))}
                label={item.label}
                disabled={save.isPending}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[48ch] text-[12.5px] leading-relaxed text-muted">
          In-app reminders only. This version does not send email or SMS.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[12.5px] font-medium text-muted" aria-live="polite">
            {dirty ? 'Unsaved changes' : 'All changes saved'}
          </span>
          <Button
            variant="primary"
            onClick={() => save.mutate(preferences)}
            disabled={!dirty}
            loading={save.isPending}
          >
            Save preferences
          </Button>
        </div>
      </div>
    </div>
  );
}
