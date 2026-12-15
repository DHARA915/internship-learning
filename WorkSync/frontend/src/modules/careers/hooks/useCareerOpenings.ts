import { useMutation, useQuery } from '@tanstack/react-query';
import { careersService } from '../services/careers.service';
import type { CareerApplicationInput, CareerOpeningParams } from '../types/careers.types';

/** The public careers page's own query keys — kept local since this is its only consumer and it shares no cache with the authenticated app. */
const keys = {
  openings: (params: CareerOpeningParams) => ['careers', 'openings', params] as const,
  opening: (id: number) => ['careers', 'opening', id] as const,
};

export const useCareerOpenings = (params: CareerOpeningParams) =>
  useQuery({ queryKey: keys.openings(params), queryFn: () => careersService.list(params) });

export const useCareerOpening = (id: number | null) =>
  useQuery({ queryKey: keys.opening(id ?? 0), queryFn: () => careersService.get(id!), enabled: id !== null });

export const useApplyMutation = () =>
  useMutation({ mutationFn: (input: { id: number; body: CareerApplicationInput; resume: File }) => careersService.apply(input.id, input.body, input.resume) });
