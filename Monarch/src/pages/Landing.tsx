import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Check, Lock, Scale } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Badge, Brand, Button } from '@/components/ui';

const SECTION_TITLE = 'text-[clamp(28px,2.4vw,32px)] font-semibold leading-[1.16] tracking-[-0.02em] text-ink';

const EXAMPLE_ROWS = [
  { label: 'Hours', approved: '40.00', billed: '48.00' },
  { label: 'Rate', approved: '$145.00', billed: '$145.00' },
];

function ExampleFinding() {
  return (
    <figure className="panel-flush">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-4 py-3 sm:px-5">
        <span className="flex flex-wrap items-center gap-2.5 text-[13px] font-medium text-body">
          <Badge tone="neutral">Example</Badge>
          <span>Vendor bill MF-2041 · Meridian Freight</span>
        </span>
        <span className="text-[12.5px] font-medium text-muted">Issued 9 Dec · due 8 Jan</span>
      </figcaption>

      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">
              8 courier hours billed above approved work
            </p>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              Billed 48 hours. The approved work record covers 40.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[12.5px] font-semibold text-muted">Difference</div>
            <div className="money mt-1 text-[26px] font-semibold leading-none tracking-[-0.02em] text-bad">$1,160.00</div>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded border border-line">
          <div className="grid grid-cols-[1fr_92px_92px] items-baseline gap-3 border-b border-line bg-surface-2 px-3.5 py-2.5">
            <span className="text-[12px] font-semibold text-muted">Line</span>
            <span className="text-right text-[12px] font-semibold text-muted">Approved</span>
            <span className="text-right text-[12px] font-semibold text-muted">Billed</span>
          </div>
          {EXAMPLE_ROWS.map((row) => (
            <div key={row.label} className="grid grid-cols-[1fr_92px_92px] items-baseline gap-3 border-b border-line px-3.5 py-2.5 text-[13.5px]">
              <span className="font-medium text-body">{row.label}</span>
              <span className="money text-right text-muted">{row.approved}</span>
              <span className="money text-right font-semibold text-ink">{row.billed}</span>
            </div>
          ))}
          <div className="grid grid-cols-[1fr_92px_92px] items-baseline gap-3 bg-surface-2 px-3.5 py-2.5 text-[13.5px]">
            <span className="font-semibold text-ink">Total</span>
            <span className="money text-right font-medium text-muted">$5,800.00</span>
            <span className="money text-right font-semibold text-ink">$6,960.00</span>
          </div>
        </div>

        <div className="mt-4">
          <div className="text-[12.5px] font-semibold text-muted">Evidence compared</div>
          <dl className="mt-1.5 divide-y divide-line border-y border-line">
            {[
              ['Work record', 'WR-338 · 40 h approved 8 Dec'],
              ['Contract rate', 'CN-14 · $145.00 per hour'],
              ['Purchase order', 'PO-118 · cap $6,500, approved 2 Dec'],
            ].map(([label, meta]) => (
              <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
                <dt className="text-[13.5px] font-medium text-body">{label}</dt>
                <dd className="text-[12.5px] font-medium text-muted">{meta}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Badge tone="bad">Confirmed variance</Badge>
          <Badge tone="neutral">Open</Badge>
          <span className="ml-auto text-[12.5px] font-medium text-muted">Decision requires a note</span>
        </div>
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
          Illustrative example, not your data. In the product, resolving or dismissing a finding requires a note and is
          written to the audit trail.
        </p>
      </div>
    </figure>
  );
}

const STEPS = [
  {
    number: '01',
    title: 'Compare',
    body: 'A bill arrives with line items. MONARCH matches each line with the purchase order, the signed rate and the approved work record for that period.',
  },
  {
    number: '02',
    title: 'Explain',
    body: 'When a quantity, rate or total differs, the finding states the difference, the records compared, and how closely they match. A difference is a question, not a verdict.',
  },
  {
    number: '03',
    title: 'Decide',
    body: 'A person resolves or dismisses the finding with a note. The decision, the actor and the time are kept. Nothing about a vendor is changed automatically.',
  },
];

const SURFACES = [
  {
    name: 'Invoices',
    holds: 'Customer invoices and vendor bills, with line items, tax, payments and balances.',
  },
  {
    name: 'Reconciliation',
    holds: 'Findings against purchase orders, contracts and approved work, with the evidence attached.',
  },
  {
    name: 'Expenses',
    holds: 'The expense ledger with categories, recurring charges, unusual amounts and CSV import.',
  },
  {
    name: 'Revenue',
    holds: 'Collections, billings, receivables aging and recent payments in one view.',
  },
  {
    name: 'Inventory',
    holds: 'Stock on hand at weighted unit cost, with movements and reorder levels.',
  },
  {
    name: 'Reports',
    holds: 'Profit and loss, spending by category, aging, vendor spend and invoice summary. Each exports to CSV.',
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const { refreshSession, user, activeBusiness } = useSession();
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: config } = useQuery({
    queryKey: ['config'],
    queryFn: () => api<{ demoAvailable: boolean; aiEnabled: boolean }>('/config'),
    staleTime: 60_000,
  });

  async function tryDemo() {
    setDemoLoading(true);
    setError(null);
    try {
      await api('/auth/demo', { method: 'POST' });
      await refreshSession();
      navigate('/app');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The demo could not start.');
    } finally {
      setDemoLoading(false);
    }
  }

  const appLink = activeBusiness ? '/app' : '/onboarding';

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 px-5 sm:gap-6 sm:px-8">
          <Link to="/" aria-label="MONARCH home" className="rounded">
            <Brand />
          </Link>
          <nav className="hidden items-center gap-7 text-[13.5px] font-medium text-muted md:flex" aria-label="Product">
            <a href="#how" className="transition hover:text-ink">
              How a finding is made
            </a>
            <a href="#records" className="transition hover:text-ink">
              What it holds
            </a>
            <a href="#limits" className="transition hover:text-ink">
              Limits
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to={appLink} className="btn btn-primary">
                Open workspace
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost hidden sm:inline-flex">
                  Sign in
                </Link>
                <Link to="/signup" className="btn btn-primary">
                  Create an account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-[1240px] px-5 pb-16 pt-12 sm:px-8 lg:pb-24 lg:pt-20">
          <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:gap-16">
            <div className="lg:pt-2">
              <p className="text-[13px] font-semibold text-brand">Financial operations for small business</p>
              <h1 className="display mt-4 max-w-[13ch]">A bill can look correct and still be wrong.</h1>
              <p className="mt-6 max-w-[50ch] text-[16.5px] leading-[1.65] text-body">
                MONARCH checks every vendor bill against the purchase order, contract rate and approved work behind it.
                When the numbers disagree, you get the difference, the records, and a decision to make.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {config?.demoAvailable ? (
                  <Button variant="primary" size="lg" onClick={() => void tryDemo()} loading={demoLoading}>
                    Open the demo workspace
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                ) : (
                  <Link to="/signup" className="btn btn-primary btn-lg">
                    Create an account <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                )}
                <Link to={user ? appLink : '/login'} className="btn btn-secondary btn-lg">
                  {user ? 'Open workspace' : 'Sign in'}
                </Link>
              </div>
              {error ? (
                <p className="mt-3 text-[13.5px] font-medium text-bad" role="alert">
                  {error}
                </p>
              ) : null}

              <ul className="mt-9 flex flex-col gap-3 border-t border-line pt-5 text-[13.5px] leading-relaxed text-body">
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                  Every figure is computed from a record you can open.
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                  Findings are classified as a difference, never as fraud.
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                  Demo records are labelled wherever they appear.
                </li>
              </ul>
            </div>

            <div>
              <ExampleFinding />
              <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-muted">
                <Scale size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                The same worked example the audit engine produces: an amount at stake, the records behind it, and a
                human decision.
              </p>
            </div>
          </div>
        </section>

        <section id="how" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 lg:py-20">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className={SECTION_TITLE}>How a finding is made</h2>
              <p className="text-[13.5px] font-medium text-muted">Deterministic checks. No model decides what is suspicious.</p>
            </div>
            <div className="mt-8 grid gap-px border-t border-line-strong bg-line md:grid-cols-3">
              {STEPS.map((step) => (
                <div key={step.number} className="bg-surface pt-6 md:pr-8 md:last:pr-0">
                  <div className="flex items-baseline gap-3">
                    <span className="mono text-[12.5px] font-semibold text-brass">{step.number}</span>
                    <h3 className="text-[16px] font-semibold text-ink">{step.title}</h3>
                  </div>
                  <p className="mt-2.5 max-w-[46ch] text-[14.5px] leading-[1.65] text-muted">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="records" className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <h2 className={SECTION_TITLE}>One record of what happened.</h2>
              <p className="mt-5 max-w-[42ch] text-[15.5px] leading-[1.7] text-body">
                Invoices, spend, revenue and stock live in the same workspace, scoped to one business. That is what makes
                a comparison possible in the first place.
              </p>
              <p className="mt-5 flex items-center gap-2 text-[13.5px] font-medium text-muted">
                <Lock size={15} aria-hidden="true" />
                Membership is checked on every request.
              </p>
            </div>
            <dl className="border-t border-line-strong">
              {SURFACES.map((surface) => (
                <div key={surface.name} className="grid gap-1.5 border-b border-line py-4 sm:grid-cols-[152px_1fr] sm:gap-6">
                  <dt className="text-[14.5px] font-semibold text-ink">{surface.name}</dt>
                  <dd className="text-[14.5px] leading-relaxed text-muted">{surface.holds}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1fr] lg:gap-20 lg:py-20">
            <div>
              <h2 className={SECTION_TITLE}>Ask a question, get the receipts</h2>
              <p className="mt-4 max-w-[48ch] text-[15.5px] leading-[1.7] text-body">
                The assistant answers from the records of the business you are signed in to. It cites the invoices,
                findings and payments behind a number, and says when the data is not there.
              </p>
              <ul className="mt-6 flex flex-col gap-2.5 text-[14px] font-medium text-body">
                {['How much did we spend in November?', 'Which invoices are overdue?', 'What should I review first?'].map(
                  (question) => (
                    <li key={question} className="border-l-2 border-line-strong pl-3.5">
                      {question}
                    </li>
                  ),
                )}
              </ul>
            </div>
            <div className="panel-flush self-start">
              <div className="border-b border-line bg-surface-2 px-4 py-3 text-[12.5px] font-semibold text-muted">
                Example answer
              </div>
              <div className="p-5">
                <p className="text-[15px] leading-[1.65] text-body">
                  Two vendor bills this month were billed above approved work.{' '}
                  <span className="font-semibold text-ink">$1,310.00</span> is in question across both.
                </p>
                <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
                  {[
                    ['MF-2041 · Meridian Freight', '$1,160.00'],
                    ['BL-889 · Brightline Hosting', '$150.00'],
                  ].map(([label, amount]) => (
                    <div key={label} className="flex items-baseline justify-between gap-3 text-[14px]">
                      <span className="text-muted">{label}</span>
                      <span className="money font-semibold text-ink">{amount}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
                  Computed from the findings on record. Open a finding to review the evidence before you act.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="limits" className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 lg:py-20">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line-strong pb-4">
            <h2 className={SECTION_TITLE}>What MONARCH does not do</h2>
            <p className="text-[13.5px] font-medium text-muted">A short list, so the rest is easier to trust.</p>
          </div>
          <div className="grid gap-px bg-line md:grid-cols-3">
            {[
              ['No payment execution', 'MONARCH records money movement. It does not move money, and it does not connect to a payment rail.'],
              ['No bank feeds', 'Balances come from the invoices, payments and expenses you record. There is no bank sync to imply more.'],
              ['No OCR for images', 'PDFs with a text layer fill invoice fields for review. Photographs are stored, and fields are typed by hand.'],
            ].map(([title, body]) => (
              <div key={title} className="bg-bg pt-5 md:pr-8">
                <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
                <p className="mt-2 max-w-[44ch] text-[14px] leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-6 px-5 py-12 sm:px-8 lg:flex-row lg:items-center">
            <div>
              <h2 className="display-tight">Start with one bill.</h2>
              <p className="mt-2.5 max-w-[58ch] text-[15px] leading-relaxed text-body">
                Open the demo workspace to see a populated ledger, or create an account with an empty one.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {config?.demoAvailable ? (
                <Button variant="primary" size="lg" onClick={() => void tryDemo()} loading={demoLoading}>
                  Open the demo workspace
                </Button>
              ) : null}
              <Link to="/signup" className="btn btn-secondary btn-lg">
                Create an account <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-col justify-between gap-3 px-5 py-7 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-2">
            <Brand compact />
          </div>
          <p className="text-[12.5px] leading-relaxed text-muted">
            Financial intelligence and operations for small business. Figures are computed from recorded transactions.
          </p>
          <div className="flex gap-5 text-[13px] font-medium text-muted">
            <Link to="/login" className="hover:text-ink">
              Sign in
            </Link>
            <Link to="/signup" className="hover:text-ink">
              Create an account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
