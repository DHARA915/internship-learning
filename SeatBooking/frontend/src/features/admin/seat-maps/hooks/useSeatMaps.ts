import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { seatMapsApi } from '../api/seatMaps.api';
import type { SeatMapInput } from '../types';

export const seatMapKeys = {
  all: ['seat-maps'] as const,
  detail: (id: string) => ['seat-maps', id] as const,
};

export const useSeatMaps = () => useQuery({ queryKey: seatMapKeys.all, queryFn: () => seatMapsApi.list() });

export const useSeatMap = (id: string | undefined) =>
  useQuery({
    queryKey: seatMapKeys.detail(id ?? ''),
    queryFn: () => seatMapsApi.get(id!),
    enabled: !!id,
    // the editor copies the data into local state once; don't overwrite edits with a refetch
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });

/** Errors are handled by the caller (the editor maps them onto fields), success toasts live here. */
export function useCreateSeatMap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SeatMapInput) => seatMapsApi.create(input),
    onSuccess: (map) => {
      toast.success(`Seat map "${map.name}" created with ${map.seatCount} seats`);
      qc.setQueryData(seatMapKeys.detail(map.id), map);
      return qc.invalidateQueries({ queryKey: seatMapKeys.all, exact: true });
    },
  });
}

export function useUpdateSeatMap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SeatMapInput }) => seatMapsApi.update(id, input),
    onSuccess: (map) => {
      toast.success(`Seat map "${map.name}" saved`);
      qc.setQueryData(seatMapKeys.detail(map.id), map);
      return qc.invalidateQueries({ queryKey: seatMapKeys.all, exact: true });
    },
  });
}

export function useDeleteSeatMap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => seatMapsApi.remove(id),
    onSuccess: (_void, id) => {
      toast.success('Seat map deleted');
      qc.removeQueries({ queryKey: seatMapKeys.detail(id) });
      return qc.invalidateQueries({ queryKey: seatMapKeys.all, exact: true });
    },
  });
}
