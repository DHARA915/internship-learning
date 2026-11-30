import { api } from '@/api/client';
import type { SeatAvailability } from '../types';

/** Backend: /api/events/:id/seats and /api/events/:id/holds */
export const seatsApi = {
  async availability(eventId: string): Promise<SeatAvailability> {
    const { data } = await api.get<SeatAvailability>(`/events/${eventId}/seats`);
    return data;
  },

  async hold(eventId: string, seatId: string): Promise<{ seatId: string; label: string; expiresAt: number }> {
    const { data } = await api.post<{ hold: { seatId: string; label: string; expiresAt: number } }>(`/events/${eventId}/holds`, { seatId });
    return data.hold;
  },

  async release(eventId: string, seatId: string): Promise<void> {
    await api.delete(`/events/${eventId}/holds/${seatId}`);
  },
};
