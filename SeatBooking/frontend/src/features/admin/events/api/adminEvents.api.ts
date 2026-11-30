import { api } from '@/api/client';
import type { Event, EventInput } from '@/features/events/types';

/** Backend: /api/admin/events (admin only) */
export const adminEventsApi = {
  async list(): Promise<Event[]> {
    const { data } = await api.get<{ events: Event[] }>('/admin/events');
    return data.events;
  },
  async create(input: EventInput): Promise<Event> {
    const { data } = await api.post<{ event: Event }>('/admin/events', input);
    return data.event;
  },
  async update(id: string, input: EventInput): Promise<Event> {
    const { data } = await api.put<{ event: Event }>(`/admin/events/${id}`, input);
    return data.event;
  },
  async publish(id: string): Promise<Event> {
    const { data } = await api.post<{ event: Event }>(`/admin/events/${id}/publish`);
    return data.event;
  },
  async cancel(id: string): Promise<Event> {
    const { data } = await api.post<{ event: Event }>(`/admin/events/${id}/cancel`);
    return data.event;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/admin/events/${id}`);
  },
};
