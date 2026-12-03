import { Navigate, Outlet } from 'react-router';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { PageLoader } from '@/components/common/PageLoader';
import { paths } from '../paths';

/** Public-only routes (login): signed-in users are sent to the app. */
export function GuestRoute() {
  const { data: session, isPending } = useCurrentUser();
  if (isPending) return <PageLoader />;
  if (session) return <Navigate to={paths.root()} replace />;
  return <Outlet />;
}
