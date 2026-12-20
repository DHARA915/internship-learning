import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { milestoneService } from '@/modules/project';
import type { MilestoneCreateBody, MilestoneParams, MilestoneUpdateBody } from '@/modules/project';
import { queryKeys } from '../queryKeys';

/** The milestones, paged and filtered (the server narrows the list to the viewer's own projects unless they hold company-wide access). */
export const useMilestones = (params: MilestoneParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.project.milestones(params), queryFn: () => milestoneService.list(params), placeholderData: keepPreviousData, enabled });

export const useMilestone = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.milestone(id ?? 0), queryFn: () => milestoneService.get(id!), enabled: id !== null });

/** What deleting this milestone would affect, for the delete-confirmation dialog. */
export const useMilestoneUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.milestoneUsage(id ?? 0), queryFn: () => milestoneService.usage(id!), enabled: id !== null });

/** After any change every Milestones screen reloads (the module's `project` live topic). */
export function useMilestoneMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.project.all });
  return {
    create: useMutation({ mutationFn: (body: MilestoneCreateBody) => milestoneService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: MilestoneUpdateBody }) => milestoneService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => milestoneService.remove(id), onSuccess: refresh }),
  };
}
