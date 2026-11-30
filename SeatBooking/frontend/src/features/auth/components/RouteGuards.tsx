import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { homePathFor, useAuth } from '../AuthContext';
import type { Role } from '../types';

/** Requires a signed-in user with the given role. Wrong role -> that role's own home. */
export function RoleRoute({ role }: { role: Role }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={homePathFor(user.role)} replace />;
  return <Outlet />;
}

/** Login page only for signed-out visitors. */
export function PublicOnlyRoute() {
  const { user } = useAuth();
  return user ? <Navigate to={homePathFor(user.role)} replace /> : <Outlet />;
}
