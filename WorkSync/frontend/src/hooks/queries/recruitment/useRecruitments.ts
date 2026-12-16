import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { recruitmentService } from '@/modules/recruitment';
import type { RecruitmentCreateBody, RecruitmentParams, RecruitmentStageBody, RecruitmentUpdateBody } from '@/modules/recruitment';
import { queryKeys } from '../queryKeys';

/** The recruitments, paged and filtered. */
export const useRecruitments = (params: RecruitmentParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.recruitment.recruitments(params), queryFn: () => recruitmentService.list(params), placeholderData: keepPreviousData, enabled });

export const useRecruitment = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.recruitment(id ?? 0), queryFn: () => recruitmentService.get(id!), enabled: id !== null });

export const useRecruitmentStages = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.recruitmentStages(id ?? 0), queryFn: () => recruitmentService.listStages(id!), enabled: id !== null });

/** The open jobs a recruitment can still be opened for, and the Stage Templates, for the Open Recruitment form. */
export const useRecruitmentFormOptions = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.recruitment.recruitmentFormOptions(), queryFn: () => recruitmentService.formOptions(), enabled });

/** Who the Stage Managers field may offer: employees who actually hold Recruitment Pipeline access, so assigning them is never a no-op. */
export const useStageManagerCandidates = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.recruitment.stageManagerCandidates(), queryFn: () => recruitmentService.stageManagerCandidates(), enabled });

/** What deleting this recruitment would affect (candidates in it, its managers and stages), for the delete-confirmation dialog. */
export const useRecruitmentUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.recruitmentUsage(id ?? 0), queryFn: () => recruitmentService.usage(id!), enabled: id !== null });

/** What deleting this stage would affect (candidates in it, its managers), for the delete-confirmation dialog. */
export const useStageUsage = (stageId: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.stageUsage(stageId ?? 0), queryFn: () => recruitmentService.stageUsage(stageId!), enabled: stageId !== null });

/** After any change every Recruitments screen reloads (the module's `recruitment` live topic). */
export function useRecruitmentMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.recruitment.all });
  return {
    create: useMutation({ mutationFn: (body: RecruitmentCreateBody) => recruitmentService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: RecruitmentUpdateBody }) => recruitmentService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => recruitmentService.remove(id), onSuccess: refresh }),
    createStage: useMutation({ mutationFn: (input: { id: number; body: RecruitmentStageBody }) => recruitmentService.createStage(input.id, input.body), onSuccess: refresh }),
    updateStage: useMutation({ mutationFn: (input: { stageId: number; body: RecruitmentStageBody }) => recruitmentService.updateStage(input.stageId, input.body), onSuccess: refresh }),
    removeStage: useMutation({ mutationFn: (stageId: number) => recruitmentService.removeStage(stageId), onSuccess: refresh }),
    reorderStages: useMutation({ mutationFn: (input: { id: number; stageIds: number[] }) => recruitmentService.reorderStages(input.id, input.stageIds), onSuccess: refresh }),
  };
}
