import { api } from '@/api/client';
import type { Venue, VenueInput } from '../types';

/** Backend: /api/venues (admin only) */
export const venuesApi = {
  async list(): Promise<Venue[]> {
    const { data } = await api.get<{ venues: Venue[] }>('/venues');
    return data.venues;
  },

  async create(input: VenueInput): Promise<Venue> {
    const { data } = await api.post<{ venue: Venue }>('/venues', input);
    return data.venue;
  },

  async update(id: string, input: VenueInput): Promise<Venue> {
    const { data } = await api.patch<{ venue: Venue }>(`/venues/${id}`, input);
    return data.venue;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/venues/${id}`);
  },
};