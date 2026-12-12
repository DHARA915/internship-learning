import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { openJobService } from '@/modules/recruitment';
import type { OpenJobBody, OpenJobParams } from '@/modules/recruitment';
import { queryKeys } from '../queryKeys';

/** The open jobs, paged and filtered. */
export const useOpenJobs = (params: OpenJobParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.recruitment.openJobs(params), queryFn: () => openJobService.list(params), placeholderData: keepPreviousData, enabled });

export const useOpenJob = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.openJob(id ?? 0), queryFn: () => openJobService.get(id!), enabled: id !== null });

/** After any change every Open Jobs list is read again. */
export function useOpenJobMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.recruitment.all });
  return {
    create: useMutation({ mutationFn: (body: OpenJobBody) => openJobService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: OpenJobBody }) => openJobService.update(input.id, input.body), onSuccess: refresh }),
    setPublished: useMutation({ mutationFn: (input: { id: number; isPublished: boolean }) => openJobService.setPublished(input.id, input.isPublished), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => openJobService.remove(id), onSuccess: refresh }),
  };
}
