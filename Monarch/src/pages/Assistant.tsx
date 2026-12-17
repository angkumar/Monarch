import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, ArrowUpRight, FileSearch, FileText, MessageSquare, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { cn, formatMoney, labelize, timeAgo } from '@/lib/format';
import type { AssistantConversation, AssistantMessage, Citation } from '@/lib/types';
import {
  Button,
  ConfirmDialog,
  CrownMark,
  ErrorState,
  Kbd,
  PageHeader,
  Panel,
  Skeleton,
  Status,
  useToast,
} from '@/components/ui';

interface AssistantStatus {
  aiEnabled: boolean;
  model: string | null;
  mode: string;
}

interface ConversationDetail extends AssistantConversation {
  messages: AssistantMessage[];
}

const SUGGESTIONS = [
  { icon: FileText, text: 'Which customer invoices are overdue?' },
  { icon: Search, text: 'How much did we spend on software this month?' },
  { icon: FileSearch, text: 'Do any vendor bills lack supporting documents?' },
  { icon: Wallet, text: 'What is our net cash position this month?' },
];

const CITATION_TYPE: Record<string, string> = {
  invoice: 'Invoice',
  expense: 'Expense',
  finding: 'Finding',
  payment: 'Payment',
  inventory: 'Item',
  purchase_order: 'Order',
  contract: 'Contract',
  work_record: 'Work',
};

function citationType(type: string): string {
  return CITATION_TYPE[type] ?? labelize(type);
}

function Sources({ citations, currency }: { citations: Citation[]; currency: string }) {
  return (
    <div className="mt-4 border-t border-line pt-3.5">
      <p className="text-[12.5px] font-semibold text-muted">Sources</p>
      <ul className="mt-1.5 divide-y divide-line">
        {citations.map((citation) => (
          <li key={`${citation.type}-${citation.id}`}>
            <Link
              to={citation.link}
              className="group flex items-center gap-3 py-2 text-[13.5px] text-body transition hover:text-ink"
            >
              <span className="w-[64px] shrink-0 text-[12.5px] font-medium text-muted">{citationType(citation.type)}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{citation.label}</span>
              {citation.amountCents !== undefined ? (
                <span className="money shrink-0 font-semibold text-ink">
                  {formatMoney(citation.amountCents, currency, { showCents: false })}
                </span>
              ) : null}
              <ArrowUpRight size={14} className="shrink-0 text-muted transition group-hover:text-ink" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MessageRow({ message, currency }: { message: AssistantMessage; currency: string }) {
  const isUser = message.role === 'user';
  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <span className="pr-1 text-[12.5px] font-medium text-muted">You</span>
        <div className="max-w-[88%] rounded border border-line bg-surface-2 px-4 py-3 text-[14.5px] leading-relaxed text-ink sm:max-w-[78%]">
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    );
  }

  const grounding =
    message.meta?.note && message.meta.note.trim().length > 0
      ? message.meta.note
      : message.meta?.mode === 'model'
        ? `${message.meta.model ?? 'A model'} wrote this narrative. Every figure is computed from your records.`
        : 'Computed from your records. No model was used.';

  return (
    <div className="flex gap-3.5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[4px] border border-line bg-surface-2">
        <CrownMark size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2.5">
          <span className="text-[12.5px] font-semibold tracking-[0.04em] text-brass">MONARCH</span>
          {message.meta?.factCount !== undefined ? (
            <span className="text-[12.5px] font-medium text-muted">{message.meta.factCount} facts</span>
          ) : null}
        </div>
        <div className="mt-1.5 max-w-[70ch] whitespace-pre-wrap text-[15px] leading-[1.7] text-ink">{message.content}</div>
        {message.citations.length > 0 ? <Sources citations={message.citations} currency={currency} /> : null}
        <p className="mt-3 max-w-[70ch] text-[12.5px] leading-relaxed text-muted">{grounding}</p>
      </div>
    </div>
  );
}

export default function Assistant() {
  const { activeBusiness, activeBusinessId } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AssistantConversation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const statusQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'assistant', 'status'],
    queryFn: () => api<AssistantStatus>('/assistant/status'),
    enabled: Boolean(activeBusinessId),
  });

  const conversationsQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'assistant', 'conversations'],
    queryFn: () => api<AssistantConversation[]>('/assistant/conversations'),
    enabled: Boolean(activeBusinessId),
  });

  const conversationQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'assistant', 'conversation', activeId],
    queryFn: () => api<ConversationDetail>(`/assistant/conversations/${activeId}`),
    enabled: Boolean(activeBusinessId && activeId),
  });

  useEffect(() => {
    if (!activeId && !isNew && conversationsQuery.data && conversationsQuery.data.length > 0) {
      setActiveId(conversationsQuery.data[0]?.id ?? null);
    }
  }, [activeId, isNew, conversationsQuery.data]);

  const messages = conversationQuery.data?.messages ?? [];

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages.length, pending]);

  const send = useMutation({
    mutationFn: async (content: string) => {
      let conversationId = activeId;
      if (!conversationId) {
        const created = await api<{ id: string }>('/assistant/conversations', { method: 'POST' });
        conversationId = created.id;
        setActiveId(conversationId);
      }
      const result = await api<{ messages: AssistantMessage[] }>(
        `/assistant/conversations/${conversationId}/messages`,
        { method: 'POST', body: { content } },
      );
      return { conversationId, result };
    },
    onSuccess: ({ conversationId, result }) => {
      setPending(null);
      setError(null);
      setIsNew(false);
      queryClient.setQueryData<ConversationDetail>(
        ['app', activeBusinessId, 'assistant', 'conversation', conversationId],
        (current) => (current ? { ...current, messages: result.messages } : current),
      );
      void queryClient.invalidateQueries({ queryKey: ['app', activeBusinessId, 'assistant'] });
    },
    onError: (caught: Error) => {
      setPending(null);
      setError(caught.message);
      addToast('The assistant could not answer', { tone: 'error', description: caught.message });
    },
  });

  const remove = useMutation({
    mutationFn: (conversation: AssistantConversation) =>
      api(`/assistant/conversations/${conversation.id}`, { method: 'DELETE' }),
    onSuccess: (_, conversation) => {
      setDeleteTarget(null);
      if (activeId === conversation.id) setActiveId(null);
      addToast('Conversation deleted');
      void queryClient.invalidateQueries({ queryKey: ['app', activeBusinessId, 'assistant'] });
    },
    onError: (caught: Error) => addToast('Could not delete the conversation', { tone: 'error', description: caught.message }),
  });

  function ask(question: string) {
    const content = question.trim();
    if (!content || send.isPending) return;
    setDraft('');
    setError(null);
    setPending(content);
    send.mutate(content);
  }

  function newConversation() {
    setActiveId(null);
    setIsNew(true);
    setDraft('');
    setPending(null);
    setError(null);
  }

  const conversations = conversationsQuery.data ?? [];
  const hasMessages = messages.length > 0 || Boolean(pending);
  const aiEnabled = Boolean(statusQuery.data?.aiEnabled);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Finance assistant"
        description="Ask about this business's invoices, expenses, findings and cash. Every answer comes from your records and cites them. If a figure is not found, it says so."
        actions={
          <Status tone={aiEnabled ? 'info' : 'good'}>
            {aiEnabled ? 'Model narrative, checked figures' : 'Computed answers'}
          </Status>
        }
      />

      <Panel className="overflow-hidden">
        <div className="grid lg:grid-cols-[272px_minmax(0,1fr)]">
          <aside className="flex min-w-0 flex-col border-b border-line lg:border-b-0 lg:border-r">
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line pl-4 pr-2">
              <div className="flex items-baseline gap-2">
                <h2 className="text-[14px] font-semibold text-ink">Conversations</h2>
                <span className="text-[12.5px] font-medium tabular-nums text-muted">{conversations.length}</span>
              </div>
              <Button variant="ghost" size="sm" onClick={newConversation} className="-mr-1" aria-label="Start a new conversation">
                <Plus size={14} /> New
              </Button>
            </div>

            <div className="max-h-[184px] overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1">
              {conversationsQuery.isLoading ? (
                <div className="flex flex-col gap-2 p-3">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ) : conversations.length === 0 ? (
                <div className="px-4 py-5">
                  <MessageSquare size={18} className="text-muted" strokeWidth={1.8} aria-hidden="true" />
                  <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
                    Saved conversations appear here. Each one is private to your account in this business.
                  </p>
                </div>
              ) : (
                conversations.map((conversation) => {
                  const active = activeId === conversation.id;
                  return (
                    <div
                      key={conversation.id}
                      className={cn('group flex items-center gap-1 border-b border-line px-2 py-1.5', active && 'bg-brand-soft')}
                    >
                      <button
                        type="button"
                        aria-current={active ? 'true' : undefined}
                        onClick={() => {
                          setIsNew(false);
                          setActiveId(conversation.id);
                          setPending(null);
                          setError(null);
                        }}
                        className="min-w-0 flex-1 rounded px-2.5 py-2 text-left"
                      >
                        <span className={cn('block truncate text-[13.5px]', active ? 'font-semibold text-ink' : 'font-medium text-body')}>
                          {conversation.title}
                        </span>
                        <span className="mt-1 block text-[12.5px] text-muted">{timeAgo(conversation.updatedAt)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(conversation)}
                        className="icon-btn size-9 hover:text-bad"
                        aria-label={`Delete conversation ${conversation.title}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <p className="hidden border-t border-line px-4 py-3.5 text-[12.5px] leading-relaxed text-muted lg:block">
              Only computed facts and the records they come from are sent for a narrative. Your full ledger is not.
            </p>
          </aside>

          <div className="flex h-[calc(100dvh-16rem)] min-h-[520px] flex-col">
            <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line px-4 sm:px-5">
              <div className="flex min-w-0 items-baseline gap-3">
                <h2 className="truncate text-[14.5px] font-semibold text-ink">
                  {conversationQuery.data?.title ?? 'New conversation'}
                </h2>
                {conversationQuery.data ? (
                  <span className="shrink-0 text-[12.5px] font-medium tabular-nums text-muted">{messages.length} messages</span>
                ) : null}
              </div>
              <span className="hidden shrink-0 text-[12.5px] font-medium text-muted sm:block">
                {aiEnabled ? 'Figures validated before display' : 'Deterministic answers'}
              </span>
            </div>

            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-5 sm:px-6"
              role="log"
              aria-live="polite"
              aria-label="Conversation"
            >
              {!hasMessages ? (
                <div className="mx-auto max-w-[560px] py-4">
                  <div className="flex items-center gap-3">
                    <CrownMark size={20} />
                    <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-ink">Ask about your own numbers.</h2>
                  </div>
                  <p className="mt-3 max-w-[56ch] text-[14.5px] leading-relaxed text-body">
                    The assistant reads this workspace's invoices, payments, expenses and findings. It cites the record behind each amount and says when something is not found.
                  </p>

                  <div className="mt-6 border-t border-line">
                    <p className="py-2.5 text-[12.5px] font-semibold text-muted">Try one of these</p>
                    {SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion.text}
                        type="button"
                        onClick={() => ask(suggestion.text)}
                        className="flex w-full items-center gap-3 border-b border-line py-3.5 text-left text-[14px] font-medium text-body transition hover:text-ink"
                      >
                        <suggestion.icon size={16} className="shrink-0 text-muted" aria-hidden="true" />
                        <span className="min-w-0 flex-1">{suggestion.text}</span>
                        <ArrowUpRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
                      </button>
                    ))}
                  </div>

                  {conversationsQuery.error ? (
                    <div className="mt-4">
                      <ErrorState
                        message={conversationsQuery.error instanceof Error ? conversationsQuery.error.message : undefined}
                        onRetry={() => void conversationsQuery.refetch()}
                      />
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {messages.map((message) => (
                    <MessageRow key={message.id} message={message} currency={currency} />
                  ))}

                  {pending ? (
                    <>
                      <div className="flex flex-col items-end gap-1.5">
                        <span className="pr-1 text-[12.5px] font-medium text-muted">You</span>
                        <div className="max-w-[88%] rounded border border-line bg-surface-2 px-4 py-3 text-[14.5px] leading-relaxed text-ink sm:max-w-[78%]">
                          <p className="whitespace-pre-wrap">{pending}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-[4px] border border-line bg-surface-2">
                          <CrownMark size={16} />
                        </span>
                        <span className="flex items-center gap-2.5 text-[13.5px] font-medium text-muted">
                          <span className="spinner text-brand" aria-hidden="true" />
                          Reading your records…
                        </span>
                      </div>
                    </>
                  ) : null}
                </div>
              )}

              {error ? (
                <div className="mt-4 border-l-2 border-bad bg-surface-2 px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad" role="alert">
                  {error}
                </div>
              ) : null}

              {conversationQuery.error ? (
                <div className="mt-4">
                  <ErrorState
                    message={conversationQuery.error instanceof Error ? conversationQuery.error.message : undefined}
                    onRetry={() => void conversationQuery.refetch()}
                  />
                </div>
              ) : null}
            </div>

            <div className="shrink-0 border-t border-line p-3.5 sm:p-4">
              <div className="flex items-end gap-2 rounded border border-line-strong bg-surface p-2 transition focus-within:border-focus focus-within:ring-2 focus-within:ring-focus/20">
                <textarea
                  aria-label="Ask the finance assistant"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      ask(draft);
                    }
                  }}
                  placeholder="Ask about invoices, spend, findings or cash…"
                  rows={1}
                  maxLength={1200}
                  className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[14.5px] leading-relaxed text-ink outline-none placeholder:text-muted focus-visible:outline-none"
                />
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => ask(draft)}
                  disabled={!draft.trim() || send.isPending}
                  className="size-10 shrink-0 !p-0"
                  aria-label="Send question"
                >
                  <ArrowUp size={18} />
                </Button>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5 text-[12.5px] text-muted">
                <span className="flex flex-wrap items-center gap-1">
                  <Kbd>Enter</Kbd> to send
                  <span className="mx-0.5">·</span>
                  <Kbd>Shift</Kbd>
                  <Kbd>Enter</Kbd> for a new line
                </span>
                <span>Answers explain records. They are not financial advice.</span>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
        {[
          ['Every answer cites records', 'Citations link to the invoice, expense or finding behind each amount.'],
          ['No fabricated figures', 'If a number is not in your records, the assistant says it could not find it.'],
          ['Private by default', 'Conversations are stored per user and business. Never send account credentials.'],
        ].map(([title, body], index) => (
          <div key={title} className={cn('sm:pr-6', index < 2 && 'sm:border-r sm:border-line')}>
            <p className="text-[13.5px] font-semibold text-ink">{title}</p>
            <p className="mt-1.5 max-w-[46ch] text-[13px] leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this conversation?"
        description="The conversation and its messages are removed for your account. This does not change any financial record."
        confirmLabel="Delete conversation"
        destructive
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget)}
        loading={remove.isPending}
      />
    </div>
  );
}
