import { api } from '@/api/client';
import type { Booking } from '../types';

/** Backend: /api/bookings (signed-in users, their own bookings) */
export const bookingsApi = {
  async list(): Promise<Booking[]> {
    const { data } = await api.get<{ bookings: Booking[] }>('/bookings');
    return data.bookings;
  },

  async get(id: string): Promise<Booking> {
    const { data } = await api.get<{ booking: Booking }>(`/bookings/${id}`);
    return data.booking;
  },

  /** Books seats the user currently holds. */
  async create(eventId: string, seatIds: string[]): Promise<Booking> {
    const { data } = await api.post<{ booking: Booking }>('/bookings', { eventId, seatIds });
    return data.booking;
  },

  async cancel(id: string): Promise<Booking> {
    const { data } = await api.post<{ booking: Booking }>(`/bookings/${id}/cancel`);
    return data.booking;
  },
};
