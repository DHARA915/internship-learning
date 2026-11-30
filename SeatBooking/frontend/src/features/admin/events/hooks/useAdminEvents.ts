import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { EventInput } from '@/features/events/types';
import { adminEventsApi } from '../api/adminEvents.api';

export const adminEventKeys = { all: ['events', 'admin'] as const };

export const useAdminEvents = () => useQuery({ queryKey: adminEventKeys.all, queryFn: adminEventsApi.list });

/**
 * Every change refreshes the admin list and the public lists (['events', ...]).
 * Errors are handled by the caller (the form maps them onto fields); success toasts live here.
 */
function useEventMutation<TArgs>(fn: (args: TArgs) => Promise<{ title: string } | void>, success: (title: string) => string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (event) => {
      toast.success(success(event ? event.title : ''));
      return qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export const useCreateEvent = () => useEventMutation((input: EventInput) => adminEventsApi.create(input), (t) => `"${t}" created as a draft`);
export const useUpdateEvent = () =>
  useEventMutation(({ id, input }: { id: string; input: EventInput }) => adminEventsApi.update(id, input), (t) => `"${t}" saved`);
export const usePublishEvent = () => useEventMutation((id: string) => adminEventsApi.publish(id), (t) => `"${t}" is now live`);
export const useCancelEvent = () => useEventMutation((id: string) => adminEventsApi.cancel(id), (t) => `"${t}" cancelled`);
export const useDeleteEvent = () => useEventMutation((id: string) => adminEventsApi.remove(id), () => 'Event deleted');
