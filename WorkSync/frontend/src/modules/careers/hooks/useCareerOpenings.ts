import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';
import { careersService } from '../services/careers.service';
import type { CareerApplicationInput, CareerOpeningParams } from '../types/careers.types';

/** The public careers page's own query keys — kept local since this is its only consumer and it shares no cache with the authenticated app. */
const keys = {
  openings: (params: CareerOpeningParams) => ['careers', 'openings', params] as const,
  opening: (id: number) => ['careers', 'opening', id] as const,
};

/** Applications close at midnight on the closing date without anyone publishing anything, so the list is also refreshed now and then. */
const REFRESH_MS = 5 * 60 * 1000;

export const useCareerOpenings = (params: CareerOpeningParams) =>
  useQuery({ queryKey: keys.openings(params), queryFn: () => careersService.list(params), refetchInterval: REFRESH_MS });

/** The open page follows the recruitment topic (a job published, unpublished, closed or its deadline reached) and reloads its openings at once; no login needed, only a ping is sent. */
export function useCareersLive() {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const source = new EventSource(`${env.VITE_API_BASE_URL}/public/recruitment/live`);
    source.addEventListener('change', () => void queryClient.invalidateQueries({ queryKey: ['careers'] }));
    return () => source.close();
  }, [queryClient]);
}

export const useCareerOpening = (id: number | null) =>
  useQuery({ queryKey: keys.opening(id ?? 0), queryFn: () => careersService.get(id!), enabled: id !== null });

export const useApplyMutation = () =>
  useMutation({ mutationFn: (input: { id: number; body: CareerApplicationInput; resume: File }) => careersService.apply(input.id, input.body, input.resume) });
