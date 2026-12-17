import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Building2, Check, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Badge, Brand, Button, CrownMark, Field, Input } from '@/components/ui';

const HOLDINGS = [
  ['Invoices', 'Customer invoices and vendor bills with line items, tax, payments and balances.'],
  ['Reconciliation', 'Findings against purchase orders, contracts and approved work, each with its evidence.'],
  ['Expenses', 'The spend ledger with categories, recurring charges and unusual amounts.'],
  ['Revenue', 'Collections, billings, receivables aging and recent payments.'],
  ['Reports', 'Profit and loss, category spend, aging and vendor spend, each exportable to CSV.'],
];

function AuthAside() {
  return (
    <aside className="hidden border-l border-line bg-surface-2 lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
      <div>
        <h2 className="text-[13px] font-semibold text-ink">What the workspace holds</h2>
        <dl className="mt-3 border-t border-line-strong">
          {HOLDINGS.map(([name, body]) => (
            <div key={name} className="border-b border-line py-3.5">
              <dt className="text-[14.5px] font-semibold text-ink">{name}</dt>
              <dd className="mt-1 max-w-[50ch] text-[13.5px] leading-relaxed text-muted">{body}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-10">
        <h2 className="text-[13px] font-semibold text-ink">Example finding</h2>
        <div className="mt-3 border border-line-strong bg-surface p-4">
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="text-muted">Approved courier hours</span>
            <span className="money font-medium text-ink">40.00</span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="text-muted">Billed courier hours</span>
            <span className="money font-medium text-ink">48.00</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-line pt-2.5 text-[13.5px]">
            <span className="font-medium text-body">Difference at $145.00/h</span>
            <span className="money text-[15px] font-semibold text-bad">$1,160.00</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Badge tone="bad">Confirmed variance</Badge>
            <span className="text-[12.5px] font-medium text-muted">Illustrative</span>
          </div>
        </div>
        <p className="mt-3 max-w-[50ch] text-[13px] leading-relaxed text-muted">
          A difference is a question, never a conclusion. A person resolves it with a note that stays in the audit trail.
        </p>
      </div>
    </aside>
  );
}

function AuthShell({
  children,
  title,
  subtitle,
  footer,
}: {
  children: ReactNode;
  title: string;
  subtitle: string;
  footer: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.05fr_0.95fr]">
      <div className="flex flex-col px-5 py-5 sm:px-10 sm:py-7">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="MONARCH home" className="rounded">
            <Brand />
          </Link>
          <Link to="/" className="flex items-center gap-2 text-[13px] font-medium text-muted transition hover:text-ink">
            <ArrowLeft size={15} aria-hidden="true" /> Home
          </Link>
        </div>

        <div className="flex flex-1 items-center py-10">
          <div className="mx-auto w-full max-w-[420px] lg:mx-0 lg:pl-[6%] xl:pl-[10%]">
            <p className="text-[13px] font-semibold text-brand">MONARCH workspace</p>
            <h1 className="page-title mt-2.5">{title}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">{subtitle}</p>
            <div className="mt-8">{children}</div>
            <div className="mt-6 text-[13.5px] font-medium text-muted">{footer}</div>
          </div>
        </div>

        <p className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
          <CrownMark size={14} />
          Amounts are computed from your records. Demo data is labelled.
        </p>
      </div>
      <AuthAside />
    </div>
  );
}

function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">
      {message}
    </div>
  );
}

async function finishAuth(refreshSession: () => Promise<void>, navigate: (path: string) => void, target = '/app') {
  await refreshSession();
  navigate(target);
}

export function LoginPage() {
  const { user, activeBusiness, loading, refreshSession } = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const { data: config } = useQuery({
    queryKey: ['config'],
    queryFn: () => api<{ demoAvailable: boolean }>('/config'),
    staleTime: 60_000,
  });

  if (!loading && user) return <Navigate to={activeBusiness ? '/app' : '/onboarding'} replace />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api('/auth/login', { method: 'POST', body: { email, password } });
      await finishAuth(refreshSession, navigate);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Sign in failed. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function demo() {
    setDemoLoading(true);
    setError(null);
    try {
      await api('/auth/demo', { method: 'POST' });
      await finishAuth(refreshSession, navigate);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The demo could not start.');
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Your invoices, bills and findings are waiting in the same place."
      footer={
        <>
          No account yet?{' '}
          <Link to="/signup" className="font-semibold text-brand underline decoration-brand/40 underline-offset-2 hover:decoration-brand">
            Create one
          </Link>
        </>
      }
    >
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <AuthError message={error} />
        <Field label="Email address" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@business.com"
            required
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
              required
              className="pr-12"
            />
            <button
              type="button"
              className="absolute right-0.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded text-muted transition hover:bg-surface-3 hover:text-ink"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </Field>
        <Button type="submit" variant="primary" className="mt-1.5 w-full" size="lg" loading={submitting}>
          Sign in <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </form>

      {config?.demoAvailable ? (
        <div className="mt-7 border-t border-line pt-6">
          <Button variant="secondary" className="w-full" size="lg" onClick={() => void demo()} loading={demoLoading}>
            Open the demo workspace
          </Button>
          <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
            A populated sample business. Demo records are labelled throughout.
          </p>
        </div>
      ) : null}
    </AuthShell>
  );
}

export function SignupPage() {
  const { user, activeBusiness, loading, refreshSession } = useSession();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to={activeBusiness ? '/app' : '/onboarding'} replace />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api('/auth/signup', { method: 'POST', body: { name, email, password } });
      await finishAuth(refreshSession, navigate, '/onboarding');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The account could not be created.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create an account"
      subtitle="Then create a business workspace, or join one with an invite code."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand underline decoration-brand/40 underline-offset-2 hover:decoration-brand">
            Sign in
          </Link>
        </>
      }
    >
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <AuthError message={error} />
        <Field label="Your name" htmlFor="name">
          <Input
            id="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Alex Rivera"
            required
            maxLength={80}
          />
        </Field>
        <Field label="Email address" htmlFor="signup-email">
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@business.com"
            required
          />
        </Field>
        <Field label="Password" hint="Use at least 10 characters." htmlFor="signup-password">
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Create a password"
            minLength={10}
            required
          />
        </Field>
        <Button type="submit" variant="primary" className="mt-1.5 w-full" size="lg" loading={submitting}>
          Create account <ArrowRight size={16} aria-hidden="true" />
        </Button>
        <p className="text-[13px] leading-relaxed text-muted">
          One account can belong to more than one business. Access to each is checked per request.
        </p>
      </form>
    </AuthShell>
  );
}

export function JoinPage() {
  const { user, refreshSession, activeBusiness } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [code, setCode] = useState((params.get('code') ?? '').toUpperCase());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (activeBusiness && !params.get('code')) return <Navigate to="/app" replace />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await api<{ business: { id: string } }>('/auth/join', {
        method: 'POST',
        body: { code },
      });
      await refreshSession();
      localStorage.setItem('monarch.businessId', result.business.id);
      navigate('/app');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not join the business.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Join a business"
      subtitle="Use the invite code from an owner or admin. Your access is scoped to that business."
      footer={
        <Link to="/app" className="font-semibold text-brand underline decoration-brand/40 underline-offset-2 hover:decoration-brand">
          Back to the workspace
        </Link>
      }
    >
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <AuthError message={error} />
        <Field label="Invite code" hint="Not case sensitive. Codes expire after 14 days." htmlFor="invite-code">
          <div className="relative">
            <KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <Input
              id="invite-code"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="A1B2C3D4E5"
              className="pl-10 font-mono tracking-[0.08em]"
              required
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </Field>
        <Button type="submit" variant="primary" className="w-full" size="lg" loading={submitting}>
          <Building2 size={16} aria-hidden="true" /> Join business
        </Button>
        <div className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
          <Check size={15} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          A member can record data. Changing roles is reserved for the owner.
        </div>
      </form>
    </AuthShell>
  );
}
