import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { UserLayout } from '@/components/layout/UserLayout';
import { PublicOnlyRoute, RoleRoute } from '@/features/auth/components/RouteGuards';
import { homePathFor, useAuth } from '@/features/auth/AuthContext';

const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ComingSoonPage = lazy(() => import('@/pages/ComingSoonPage'));
const UserEventsPage = lazy(() => import('@/pages/user/UserEventsPage'));
const UserEventDetailPage = lazy(() => import('@/pages/user/UserEventDetailPage'));
const UserBookingsPage = lazy(() => import('@/pages/user/UserBookingsPage'));
const UserBookingDetailPage = lazy(() => import('@/pages/user/UserBookingDetailPage'));
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const AdminEventsPage = lazy(() => import('@/pages/admin/AdminEventsPage'));
const AdminVenuesPage = lazy(() => import('@/pages/admin/AdminVenuesPage'));
const AdminSeatMapsPage = lazy(() => import('@/pages/admin/AdminSeatMapsPage'));
const AdminSeatMapEditorPage = lazy(() => import('@/pages/admin/AdminSeatMapEditorPage'));
const AdminReservationsPage = lazy(() => import('@/pages/admin/AdminReservationsPage'));

function RootRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="p-8 text-muted-foreground">Loading…</div>}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<RoleRoute role="user" />}>
            <Route element={<UserLayout />}>
              <Route path="/events" element={<UserEventsPage />} />
              <Route path="/events/:id" element={<UserEventDetailPage />} />
              <Route path="/bookings" element={<UserBookingsPage />} />
              <Route path="/bookings/:id" element={<UserBookingDetailPage />} />
            </Route>
          </Route>

          <Route element={<RoleRoute role="admin" />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="events" element={<AdminEventsPage />} />
              <Route path="venues" element={<AdminVenuesPage />} />
              <Route path="seat-maps" element={<AdminSeatMapsPage />} />
              <Route path="seat-maps/new" element={<AdminSeatMapEditorPage />} />
              <Route path="seat-maps/:id" element={<AdminSeatMapEditorPage />} />
              <Route path="reservations" element={<AdminReservationsPage />} />
              <Route path="users" element={<ComingSoonPage title="Users" />} />
            </Route>
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
