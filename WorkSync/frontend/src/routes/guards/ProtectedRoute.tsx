import { Navigate, Outlet, useLocation } from 'react-router';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { PageLoader } from '@/components/common/PageLoader';
import { setDraftOwner } from '@/utils/formDraft';
import { paths } from '../paths';

/**
 * Renders child routes only for signed-in users; otherwise sends them to /login?redirect=…
 * While a temporary password is active, only the Change Password page opens.
 */
export function ProtectedRoute() {
  const { data: session, isPending } = useCurrentUser();
  const location = useLocation();
  if (isPending) return <PageLoader label="Checking your session…" />;
  if (!session) return <Navigate to={paths.login(location.pathname + location.search)} replace />;
  setDraftOwner(session.user.id);
  if (session.user.mustChangePassword && location.pathname !== paths.changePassword()) return <Navigate to={paths.changePassword()} replace />;
  return <Outlet />;
}
