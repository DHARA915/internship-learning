import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { setPasswordChangeHandler, setUnauthorizedHandler } from '@/services/http/httpClient';
import { queryKeys } from '@/hooks/queries/queryKeys';

// Devtools are only downloaded in development.
const Devtools = import.meta.env.DEV
  ? lazy(() => import('@tanstack/react-query-devtools').then((result) => ({ default: result.ReactQueryDevtools })))
  : () => null;

export function QueryProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Session expired mid-use → mark signed out; ProtectedRoute then redirects to /login.
    setUnauthorizedHandler(() => queryClient.setQueryData(queryKeys.auth.me(), null));
    // Temporary password still active → reload the session; ProtectedRoute then opens Change Password.
    setPasswordChangeHandler(() => void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() }));
    return () => { setUnauthorizedHandler(null); setPasswordChangeHandler(null); };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Suspense fallback={null}><Devtools initialIsOpen={false} /></Suspense>
    </QueryClientProvider>
  );
}
