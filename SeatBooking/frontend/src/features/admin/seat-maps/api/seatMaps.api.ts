import { api } from '@/api/client';
import type { SeatMap, SeatMapInput, SeatMapSummary } from '../types';

/** Backend: /api/seat-maps (admin only) */
export const seatMapsApi = {
  async list(venueId?: string): Promise<SeatMapSummary[]> {
    const { data } = await api.get<{ seatMaps: SeatMapSummary[] }>('/seat-maps', { params: venueId ? { venueId } : undefined });
    return data.seatMaps;
  },

  async get(id: string): Promise<SeatMap> {
    const { data } = await api.get<{ seatMap: SeatMap }>(`/seat-maps/${id}`);
    return data.seatMap;
  },

  async create(input: SeatMapInput): Promise<SeatMap> {
    const { data } = await api.post<{ seatMap: SeatMap }>('/seat-maps', input);
    return data.seatMap;
  },

  /** Replaces the whole layout. */
  async update(id: string, input: SeatMapInput): Promise<SeatMap> {
    const { data } = await api.put<{ seatMap: SeatMap }>(`/seat-maps/${id}`, input);
    return data.seatMap;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/seat-maps/${id}`);
  },
};
