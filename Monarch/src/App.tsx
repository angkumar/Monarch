import { Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import AppShell from '@/components/AppShell';
import { Brand } from '@/components/ui';
import { useSession } from '@/lib/session';
import Landing from '@/pages/Landing';
import { JoinPage, LoginPage, SignupPage } from '@/pages/AuthPages';
import Onboarding from '@/pages/Onboarding';
import Overview from '@/pages/Overview';
import Invoices from '@/pages/Invoices';
import InvoiceDetail from '@/pages/InvoiceDetail';
import Audit from '@/pages/Audit';
import Expenses from '@/pages/Expenses';
import Revenue from '@/pages/Revenue';
import Inventory from '@/pages/Inventory';
import Assistant from '@/pages/Assistant';
import Reports from '@/pages/Reports';
import Notifications from '@/pages/Notifications';
import Settings from '@/pages/Settings';
import NotFound from '@/pages/NotFound';

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg">
      <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
        <Brand />
        <span className="text-[13px] font-medium text-muted">Opening your workspace</span>
      </div>
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useSession();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireBusiness({ children }: { children: ReactNode }) {
  const { activeBusiness } = useSession();
  if (!activeBusiness) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/join" element={<JoinPage />} />
      <Route
        path="/onboarding"
        element={
          <RequireAuth>
            <Onboarding />
          </RequireAuth>
        }
      />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <RequireBusiness>
              <AppShell />
            </RequireBusiness>
          </RequireAuth>
        }
      >
        <Route index element={<Overview />} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="invoices/:invoiceId" element={<InvoiceDetail />} />
        <Route path="audit" element={<Audit />} />
        <Route path="expenses" element={<Expenses />} />
        <Route path="revenue" element={<Revenue />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="reports" element={<Reports />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
