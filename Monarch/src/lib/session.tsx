import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, api, getActiveBusinessId, setActiveBusinessId } from './api';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface BusinessSummary {
  id: string;
  name: string;
  currency: string;
  isDemo: boolean;
  role: 'owner' | 'admin' | 'member';
}

interface SessionResponse {
  user: SessionUser;
  businesses: BusinessSummary[];
  demoLoginAllowed: boolean;
}

interface SessionContextValue {
  user: SessionUser | null;
  businesses: BusinessSummary[];
  activeBusiness: BusinessSummary | null;
  activeBusinessId: string | null;
  role: BusinessSummary['role'] | null;
  loading: boolean;
  demoLoginAllowed: boolean;
  switchBusiness: (id: string) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

async function fetchSession(): Promise<SessionResponse | null> {
  try {
    const data = await api<SessionResponse>('/auth/me');
    const stored = getActiveBusinessId();
    if (data.businesses.length > 0 && !data.businesses.some((business) => business.id === stored)) {
      setActiveBusinessId(data.businesses[0]?.id ?? null);
    }
    return data;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({
    queryKey: ['session'],
    queryFn: fetchSession,
    retry: false,
    staleTime: 30_000,
  });
  const [activeId, setActiveId] = useState<string | null>(() => getActiveBusinessId());

  const businesses = sessionQuery.data?.businesses ?? [];
  const activeBusiness = useMemo(
    () => businesses.find((business) => business.id === activeId) ?? businesses[0] ?? null,
    [businesses, activeId],
  );

  useEffect(() => {
    if (activeBusiness && activeBusiness.id !== activeId) {
      setActiveBusinessId(activeBusiness.id);
      setActiveId(activeBusiness.id);
    }
    if (!activeBusiness && activeId) {
      setActiveBusinessId(null);
      setActiveId(null);
    }
  }, [activeBusiness, activeId]);

  const switchBusiness = useCallback(
    (id: string) => {
      setActiveBusinessId(id);
      setActiveId(id);
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    [queryClient],
  );

  const refreshSession = useCallback(async () => {
    await sessionQuery.refetch();
  }, [sessionQuery]);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setActiveBusinessId(null);
      setActiveId(null);
      queryClient.clear();
      window.location.assign('/login');
    }
  }, [queryClient]);

  const value = useMemo<SessionContextValue>(
    () => ({
      user: sessionQuery.data?.user ?? null,
      businesses,
      activeBusiness,
      activeBusinessId: activeBusiness?.id ?? null,
      role: activeBusiness?.role ?? null,
      loading: sessionQuery.isLoading,
      demoLoginAllowed: sessionQuery.data?.demoLoginAllowed ?? false,
      switchBusiness,
      refreshSession,
      logout,
    }),
    [sessionQuery.data, sessionQuery.isLoading, businesses, activeBusiness, switchBusiness, refreshSession, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside SessionProvider');
  return context;
}
