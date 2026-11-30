import { CalendarDays, LayoutDashboard, Building2, Armchair, Ticket, Users, type LucideIcon } from 'lucide-react';
import type { Role } from '@/features/auth/types';

export interface NavItem { label: string; to: string; icon: LucideIcon; end?: boolean }

export const NAVIGATION: Record<Role, NavItem[]> = {
  admin: [
    { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Events', to: '/admin/events', icon: CalendarDays },
    { label: 'Venues', to: '/admin/venues', icon: Building2 },
    { label: 'Seat maps', to: '/admin/seat-maps', icon: Armchair },
    { label: 'Reservations', to: '/admin/reservations', icon: Ticket },
    { label: 'Users', to: '/admin/users', icon: Users },
  ],
  user: [
    { label: 'Events', to: '/events', icon: CalendarDays },
    { label: 'My bookings', to: '/bookings', icon: Ticket },
  ],
};
