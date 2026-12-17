import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center px-5 sm:px-8">
          <Link to="/" aria-label="MONARCH home" className="rounded">
            <Brand />
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 items-center px-5 py-16 sm:px-8">
        <div className="max-w-[46ch]">
          <p className="mono text-[13px] font-semibold text-brass">404</p>
          <h1 className="page-title mt-3">This page is not in the ledger.</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-body">
            The address may be wrong, or the record it pointed to no longer exists.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/app"
              className="btn btn-secondary"
            >
              <ArrowLeft size={16} /> Back to the workspace
            </Link>
            <Link to="/" className="px-1 py-2 text-[13.5px] font-medium text-muted transition hover:text-ink">
              Go to the home page
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
