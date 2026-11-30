import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { venuesApi } from '../api/venues.api';
import type { VenueInput } from '../types';

export const venueKeys = { all: ['venues'] as const };

export const useVenues = () => useQuery({ queryKey: venueKeys.all, queryFn: venuesApi.list });

/** Errors are handled by the caller (the form maps them onto fields), success toasts live here. */
export function useCreateVenue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: VenueInput) => venuesApi.create(input),
    onSuccess: (venue) => {
      toast.success(`Venue "${venue.name}" created`);
      return qc.invalidateQueries({ queryKey: venueKeys.all });
    },
  });
}

export function useUpdateVenue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: VenueInput }) => venuesApi.update(id, input),
    onSuccess: (venue) => {
      toast.success(`Venue "${venue.name}" updated`);
      return qc.invalidateQueries({ queryKey: venueKeys.all });
    },
  });
}

export function useDeleteVenue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => venuesApi.remove(id),
    onSuccess: () => {
      toast.success('Venue deleted');
      return qc.invalidateQueries({ queryKey: venueKeys.all });
    },
  });
}