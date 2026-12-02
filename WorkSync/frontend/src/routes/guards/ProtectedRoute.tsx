import { Navigate, Outlet, useLocation } from 'react-router';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { PageLoader } from '@/components/common/PageLoader';
import { paths } from '../paths';

/** Renders child routes only for signed-in users; otherwise sends them to /login?redirect=… */
export function ProtectedRoute() {
  const { data: user, isPending } = useCurrentUser();
  const location = useLocation();
  if (isPending) return <PageLoader label="Checking your session…" />;
  if (!user) return <Navigate to={paths.login(location.pathname + location.search)} replace />;
  return <Outlet />;
}
