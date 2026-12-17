import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Clock,
  FileText,
  Package,
  Receipt,
  RefreshCcw,
  ScanSearch,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { cn, formatRelativeDay, timeAgo } from '@/lib/format';
import type { AppNotification } from '@/lib/types';
import { NotificationPreferences } from '@/components/NotificationPreferences';
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  PanelHeader,
  Segmented,
  Skeleton,
  useToast,
} from '@/components/ui';

interface NotificationsData {
  notifications: AppNotification[];
  unreadCount: number;
}

const TYPE_ICON: Record<string, typeof Bell> = {
  invoice_due_soon: Clock,
  invoice_overdue: AlertTriangle,
  bill_due_soon: Receipt,
  finding_open: ScanSearch,
  low_stock: Package,
  recurring_expense: RefreshCcw,
};

const TYPE_LABEL: Record<string, string> = {
  invoice_due_soon: 'Due soon',
  invoice_overdue: 'Overdue',
  bill_due_soon: 'Bill due',
  finding_open: 'Finding',
  low_stock: 'Low stock',
  recurring_expense: 'Recurring',
};

export default function Notifications() {
  const { activeBusinessId } = useSession();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'notifications'],
    queryFn: () => api<NotificationsData>('/notifications'),
    enabled: Boolean(activeBusinessId),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['app'] });

  const markRead = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => void invalidate(),
  });
  const dismiss = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/dismiss`, { method: 'PATCH' }),
    onSuccess: () => void invalidate(),
    onError: (error: Error) => addToast('Could not dismiss the reminder', { tone: 'error', description: error.message }),
  });
  const markAll = useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      addToast('All reminders marked as read');
      void invalidate();
    },
  });
  const refresh = useMutation({
    mutationFn: () => api<{ created: number }>('/notifications/refresh', { method: 'POST' }),
    onSuccess: (result) => {
      addToast(result.created > 0 ? `${result.created} new reminders` : 'Reminders are up to date');
      void invalidate();
    },
    onError: (error: Error) => addToast('Could not refresh reminders', { tone: 'error', description: error.message }),
  });

  const data = query.data;
  const notifications = (data?.notifications ?? []).filter((item) => filter === 'all' || !item.readAt);
  const unread = data?.unreadCount ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        description="In-app reminders for overdue invoices, vendor bills, unresolved findings, low stock and recurring costs. Each one is generated from this business's records."
        actions={
          <>
            <Button variant="secondary" onClick={() => refresh.mutate()} loading={refresh.isPending}>
              <RefreshCcw size={16} /> Refresh
            </Button>
            <Button variant="secondary" onClick={() => markAll.mutate()} disabled={unread === 0} loading={markAll.isPending}>
              <CheckCheck size={16} /> Mark all read
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <Segmented
              label="Filter reminders"
              items={[
                { id: 'all', label: 'All' },
                { id: 'unread', label: 'Unread' },
              ]}
              value={filter}
              onChange={setFilter}
            />
            <span className="text-[13px] font-medium tabular-nums text-muted">
              {notifications.length} shown
              {unread > 0 ? ` · ${unread} unread` : ''}
            </span>
          </div>

          <div className="divide-y divide-line">
            {query.isLoading ? (
              <div className="flex flex-col gap-3 p-4">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-14 w-full" />
                ))}
              </div>
            ) : query.error ? (
              <div className="p-4">
                <ErrorState
                  message={query.error instanceof Error ? query.error.message : undefined}
                  onRetry={() => void query.refetch()}
                />
              </div>
            ) : notifications.length === 0 ? (
              <EmptyState
                icon={Bell}
                title={filter === 'unread' ? 'Everything is read' : 'No reminders right now'}
                description={
                  filter === 'unread'
                    ? 'Switch to all reminders to see what you have already read.'
                    : 'A due date, an unresolved finding or a low-stock item creates a reminder here. Nothing appears until a record needs attention.'
                }
                action={
                  filter === 'unread' ? (
                    <Button variant="secondary" size="sm" onClick={() => setFilter('all')}>
                      Show all reminders
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => refresh.mutate()} loading={refresh.isPending}>
                      Check records now
                    </Button>
                  )
                }
              />
            ) : (
              notifications.map((notification) => {
                const Icon = TYPE_ICON[notification.type] ?? Bell;
                const isUnread = !notification.readAt;
                return (
                  <div
                    key={notification.id}
                    className={cn(
                      'group relative flex flex-col gap-3 py-4 pl-4 pr-3 transition hover:bg-surface-2 sm:flex-row sm:items-start sm:gap-3.5 sm:pl-5 sm:pr-4',
                      isUnread && 'bg-surface-2/50',
                    )}
                  >
                    {isUnread ? <span className="absolute inset-y-0 left-0 w-[3px] bg-brand" aria-hidden="true" /> : null}
                    <div className="flex min-w-0 flex-1 gap-3.5">
                      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[4px] border border-line bg-surface">
                        <Icon size={16} className={isUnread ? 'text-brand' : 'text-muted'} strokeWidth={1.8} aria-hidden="true" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <p className={cn('text-[14px] leading-snug', isUnread ? 'font-semibold text-ink' : 'font-medium text-body')}>
                            {notification.title}
                          </p>
                          <span className="text-[12.5px] font-medium text-muted">{TYPE_LABEL[notification.type] ?? notification.type}</span>
                          {isUnread ? <span className="sr-only">Unread</span> : null}
                        </div>
                        <p className="mt-1.5 max-w-[76ch] text-[13.5px] leading-relaxed text-muted">{notification.body}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                          <span>{timeAgo(notification.createdAt)}</span>
                          {notification.dueAt ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>due {formatRelativeDay(notification.dueAt)}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1 pl-[50px] sm:items-start sm:pl-0">
                      {notification.link ? (
                        <Link
                          to={notification.link}
                          onClick={() => {
                            if (isUnread) markRead.mutate(notification.id);
                          }}
                          className="btn btn-ghost btn-sm text-brand"
                        >
                          Open
                        </Link>
                      ) : null}
                      {isUnread ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm px-2"
                          aria-label={`Mark ${notification.title} as read`}
                          title="Mark read"
                          onClick={() => markRead.mutate(notification.id)}
                        >
                          <Check size={15} aria-hidden="true" />
                          <span>Mark read</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm px-2 hover:text-bad"
                        aria-label={`Dismiss ${notification.title}`}
                        title="Dismiss"
                        onClick={() => dismiss.mutate(notification.id)}
                      >
                        <X size={15} aria-hidden="true" />
                        <span>Dismiss</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel className="overflow-hidden">
            <PanelHeader title="Reminder preferences" description="Applies to your account in this business." />
            <div className="px-4 py-3.5">
              <NotificationPreferences compact />
            </div>
          </Panel>

          <div className="border-l-2 border-line pl-3">
            <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
              <FileText size={15} className="text-muted" aria-hidden="true" /> Reminders are not actions
            </p>
            <p className="mt-1.5 max-w-[56ch] text-[13px] leading-relaxed text-muted">
              MONARCH never sends a payment or changes a financial record from a reminder. Open the record and decide
              what to do. Email delivery is not part of this version.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
