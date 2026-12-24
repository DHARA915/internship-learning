import { useQuery } from '@tanstack/react-query';
import { getStates } from '@/utils/states';
import { queryKeys } from '../queryKeys';

/** States for the selected country; cached forever (static data). Empty when no country is chosen. */
export function useStates(country: string | undefined) {
  return useQuery({
    queryKey: queryKeys.geo.states(country ?? ''),
    queryFn: () => getStates(country!),
    enabled: !!country,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
