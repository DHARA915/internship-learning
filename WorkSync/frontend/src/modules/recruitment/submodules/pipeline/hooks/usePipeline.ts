import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { pipelineService } from '../services/pipeline.service';
import type { MoveCandidateBody, RejectCandidateBody } from '../types/pipeline.types';

/** Open recruitments the viewer has a board for (the picker above the board). */
export const usePipelineRecruitments = () =>
  useQuery({ queryKey: queryKeys.recruitment.pipelineRecruitments(), queryFn: () => pipelineService.recruitments() });

/** The active rejection reasons for the reject window: read through the pipeline, since a stage manager has no Configuration access. */
export const usePipelineRejectionReasons = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.recruitment.pipelineRejectionReasons(), queryFn: () => pipelineService.rejectionReasons(), enabled });

/** The board (stages and candidates) for one recruitment. */
export const usePipelineBoard = (recruitmentId: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.pipelineBoard(recruitmentId ?? 0), queryFn: () => pipelineService.board(recruitmentId!), enabled: recruitmentId !== null });

/** Moving a candidate reloads every open Recruitment screen (the module's `recruitment` live topic), the board included. */
export function usePipelineMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.recruitment.all });
  return {
    withdrawCandidate: useMutation({ mutationFn: (candidateId: number) => pipelineService.withdrawCandidate(candidateId), onSuccess: refresh }),
    rejectCandidate: useMutation({ mutationFn: (input: { candidateId: number; body: RejectCandidateBody }) => pipelineService.rejectCandidate(input.candidateId, input.body), onSuccess: refresh }),
    moveCandidate: useMutation({ mutationFn: (input: { candidateId: number; body: MoveCandidateBody }) => pipelineService.moveCandidate(input.candidateId, input.body), onSuccess: refresh }),
  };
}
