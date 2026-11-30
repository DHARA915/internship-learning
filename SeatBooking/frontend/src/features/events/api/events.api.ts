import { api } from '@/api/client';
import type { Event } from '../types';

export interface PublicEventFilter { q?: string; city?: string }

/** Backend: /api/events (public, published + upcoming only) */
export const eventsApi = {
  async list(filter: PublicEventFilter = {}): Promise<Event[]> {
    const params = Object.fromEntries(Object.entries(filter).filter(([, v]) => v));
    const { data } = await api.get<{ events: Event[] }>('/events', { params });
    return data.events;
  },

  async get(id: string): Promise<Event> {
    const { data } = await api.get<{ event: Event }>(`/events/${id}`);
    return data.event;
  },
};
