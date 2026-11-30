import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { eventsApi, type PublicEventFilter } from '../api/events.api';

export const publicEventKeys = {
  all: ['events', 'public'] as const,
  list: (filter: PublicEventFilter) => ['events', 'public', filter] as const,
};

/** Published, upcoming events. Keeps showing the old list while a new search loads. */
export const usePublicEvents = (filter: PublicEventFilter) =>
  useQuery({ queryKey: publicEventKeys.list(filter), queryFn: () => eventsApi.list(filter), placeholderData: keepPreviousData });

/** One published event (public). */
export const usePublicEvent = (id: string) =>
  useQuery({ queryKey: ['events', 'public', 'detail', id], queryFn: () => eventsApi.get(id), retry: false });
