import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, api, setActiveBusinessId } from '@/lib/api';
import { cn } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Brand, Button, Field, Input, Segmented, Select } from '@/components/ui';

const STEPS = ['Account', 'Business', 'Records'];

function SetupProgress() {
  return (
    <ol className="flex flex-wrap items-center gap-2.5 text-[13.5px]" aria-label="Setup progress">
      {STEPS.map((step, index) => {
        const state = index === 0 ? 'done' : index === 1 ? 'current' : 'next';
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full border text-[12px] font-semibold',
                state === 'done' && 'border-brand-fill bg-brand-fill text-brand-on-fill',
                state === 'current' && 'border-ink text-ink',
                state === 'next' && 'border-line-strong text-dim',
              )}
              aria-hidden="true"
            >
              {state === 'done' ? <Check size={13} strokeWidth={3} /> : index + 1}
            </span>
            <span
              className={cn(
                'font-medium',
                state === 'current' ? 'text-ink' : state === 'done' ? 'text-muted' : 'text-dim',
              )}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              {step}
            </span>
            {index < STEPS.length - 1 ? <span className="ml-1 h-px w-8 bg-line-strong" aria-hidden="true" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function Onboarding() {
  const { user, businesses, loading, refreshSession, logout } = useSession();
  const [params] = useSearchParams();
  const isNew = params.get('new') === '1';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [businessName, setBusinessName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && !user) return <Navigate to="/login" replace />;
  if (!loading && businesses.length > 0 && !isNew) return <Navigate to="/app" replace />;

  async function createBusiness(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await api<{ id: string }>('/businesses', {
        method: 'POST',
        body: { name: businessName, currency },
      });
      setActiveBusinessId(result.id);
      queryClient.clear();
      await refreshSession();
      navigate('/app');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not create the business.');
    } finally {
      setSubmitting(false);
    }
  }

  async function joinBusiness(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await api<{ business: { id: string } }>('/auth/join', {
        method: 'POST',
        body: { code },
      });
      setActiveBusinessId(result.business.id);
      queryClient.clear();
      await refreshSession();
      navigate('/app');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not join the business.');
    } finally {
      setSubmitting(false);
    }
  }

  const addingAnother = businesses.length > 0 && isNew;

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-5 sm:px-8">
          <Brand />
          <div className="flex items-center gap-3">
            {user ? <span className="hidden text-[13.5px] text-muted sm:block">{user.email}</span> : null}
            <button
              type="button"
              className="flex items-center gap-2 text-[13.5px] font-medium text-muted transition hover:text-ink"
              onClick={() => void logout()}
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[660px] flex-1 px-5 pb-16 pt-10 sm:px-8 lg:pt-14">
        <SetupProgress />

        <div className="mt-6">
          <h1 className="page-title">{addingAnother ? 'Create another business' : 'Where should MONARCH work?'}</h1>
          <p className="mt-3 max-w-[58ch] text-[15px] leading-relaxed text-body">
            A business is the boundary for every record, document and assistant answer. You can belong to more than one
            and switch between them from the sidebar.
          </p>
        </div>

        <div className="mt-6">
          <Segmented
            label="How to start"
            value={mode}
            onChange={setMode}
            items={[
              { id: 'create', label: 'Create a business' },
              { id: 'join', label: 'Join with a code' },
            ]}
          />
        </div>

        <div className="panel mt-5 p-5 sm:p-7">
          {error ? (
            <div role="alert" className="mb-5 rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">
              {error}
            </div>
          ) : null}

          {mode === 'create' ? (
            <form onSubmit={createBusiness} className="flex flex-col gap-4">
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">New workspace</h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                  You become the owner. Add customers, vendors and records after this step.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-[1fr_172px]">
                <Field label="Business name" htmlFor="business-name">
                  <Input
                    id="business-name"
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    placeholder="Northline Studio"
                    required
                    maxLength={120}
                    autoFocus
                  />
                </Field>
                <Field label="Currency" htmlFor="currency">
                  <Select id="currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>
                    <option value="USD">USD · Dollar</option>
                    <option value="EUR">EUR · Euro</option>
                    <option value="GBP">GBP · Pound</option>
                    <option value="CAD">CAD · Canadian dollar</option>
                    <option value="AUD">AUD · Australian dollar</option>
                  </Select>
                </Field>
              </div>

              <p className="border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
                The currency is fixed after the first financial record, so reports stay consistent.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link to="/app" className="text-[13.5px] font-medium text-muted transition hover:text-ink">
                  Cancel
                </Link>
                <Button type="submit" variant="primary" loading={submitting} disabled={!businessName.trim()}>
                  Create workspace <ArrowRight size={16} />
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={joinBusiness} className="flex flex-col gap-4">
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">Join an existing business</h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                  Ask an owner or admin for the invite code. Codes expire after 14 days.
                </p>
              </div>

              <Field label="Invite code" htmlFor="join-code">
                <Input
                  id="join-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  placeholder="A1B2C3D4E5"
                  className="font-mono tracking-[0.08em]"
                  required
                  maxLength={40}
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[13px] text-muted">A member can record data. Roles are set by the owner.</span>
                <Button type="submit" variant="primary" loading={submitting} disabled={code.trim().length < 4}>
                  Join business <ArrowRight size={16} />
                </Button>
              </div>
            </form>
          )}
        </div>

        <div className="mt-7 border-t border-line pt-4">
          <p className="text-[13px] leading-relaxed text-muted">
            Next: add a customer invoice, upload a vendor bill, or record an expense. Overview starts empty because
            MONARCH never fills a workspace with placeholder figures.
          </p>
        </div>
      </main>
    </div>
  );
}
