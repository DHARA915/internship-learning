import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { interviewService } from '@/modules/recruitment';
import type { InterviewAvailabilityParams, InterviewCreateInput, InterviewFeedbackInput, InterviewParams, InterviewUpdateInput } from '@/modules/recruitment';
import { queryKeys } from '../queryKeys';

/** Interviews, paged and filtered; "own" (a panelist) already narrows this to their own panel on the server. */
export const useInterviews = (params: InterviewParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.recruitment.interviews(params), queryFn: () => interviewService.list(params), placeholderData: keepPreviousData, enabled });

/** Who is already busy in a chosen time (panel members and the candidate), so the form can warn before saving. */
export const useInterviewAvailability = (params: InterviewAvailabilityParams, enabled: boolean) =>
  useQuery({ queryKey: queryKeys.recruitment.interviewAvailability(params), queryFn: () => interviewService.availability(params), enabled });

export const useInterview = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.interview(id ?? 0), queryFn: () => interviewService.get(id!), enabled: id !== null });

/** After any change every open Interviews / Candidate screen reloads (the module's `recruitment` live topic). */
export function useInterviewMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.recruitment.all });
  return {
    create: useMutation({ mutationFn: (input: InterviewCreateInput) => interviewService.create(input), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: InterviewUpdateInput }) => interviewService.update(input.id, input.body), onSuccess: refresh }),
    cancel: useMutation({ mutationFn: (id: number) => interviewService.cancel(id), onSuccess: refresh }),
    giveFeedback: useMutation({ mutationFn: (input: { id: number; body: InterviewFeedbackInput }) => interviewService.giveFeedback(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => interviewService.remove(id), onSuccess: refresh }),
  };
}
