import { useQuery } from '@tanstack/react-query';
import { getStates } from '@/utils/states';

/** States for the selected country; cached forever (static data). Empty when no country is chosen. */
export function useStates(country: string | undefined) {
  return useQuery({
    queryKey: ['geo', 'states', country ?? ''],
    queryFn: () => getStates(country!),
    enabled: !!country,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
