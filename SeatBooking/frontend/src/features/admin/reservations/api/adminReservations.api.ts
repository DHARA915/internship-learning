import { api } from '@/api/client';
import type { Booking, BookingStatus } from '@/features/bookings/types';

export interface ReservationFilter { eventId?: string; status?: BookingStatus }

/** Backend: /api/admin/reservations (admin only). Same booking shape as the user's API. */
export const adminReservationsApi = {
  async list(filter: ReservationFilter = {}): Promise<Booking[]> {
    const params = Object.fromEntries(Object.entries(filter).filter(([, v]) => v));
    const { data } = await api.get<{ reservations: Booking[] }>('/admin/reservations', { params });
    return data.reservations;
  },
};
