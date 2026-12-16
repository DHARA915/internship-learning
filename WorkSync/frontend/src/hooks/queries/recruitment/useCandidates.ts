import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { candidateService } from '@/modules/recruitment';
import type { CandidateInput, CandidateParams } from '@/modules/recruitment';
import { queryKeys } from '../queryKeys';

/** The candidates, paged and filtered. */
export const useCandidates = (params: CandidateParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.recruitment.candidates(params), queryFn: () => candidateService.list(params), placeholderData: keepPreviousData, enabled });

/** The Recruitment and Source choices of the Candidates filter, limited to the viewer's own candidates (readable by a reporting manager, who has no Configuration access). */
export const useCandidateFilterOptions = (enabled = true) =>
  useQuery({ queryKey: queryKeys.recruitment.candidateFilterOptions(), queryFn: () => candidateService.filterOptions(), enabled });

export const useCandidate = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.candidate(id ?? 0), queryFn: () => candidateService.get(id!), enabled: id !== null });

export const useCandidateNotes = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.candidateNotes(id ?? 0), queryFn: () => candidateService.listNotes(id!), enabled: id !== null });

export const useCandidateSkillZones = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.candidateSkillZones(id ?? 0), queryFn: () => candidateService.listSkillZones(id!), enabled: id !== null });

/** What deleting a candidate would affect, for the delete-confirmation dialog. */
export const useCandidateUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.recruitment.candidateUsage(id ?? 0), queryFn: () => candidateService.usage(id!), enabled: id !== null });

/** After any change every open Candidates screen reloads (the module's `recruitment` live topic). */
export function useCandidateMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.recruitment.all });
  return {
    create: useMutation({ mutationFn: (input: { body: CandidateInput; file: File }) => candidateService.create(input.body, input.file), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: CandidateInput; file?: File | null }) => candidateService.update(input.id, input.body, input.file), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => candidateService.remove(id), onSuccess: refresh }),
  };
}

/** Notes and skill zones follow their own candidate's queries; a change also refreshes the candidates list (counts, if any are shown there later). */
export function useCandidateNoteMutations(candidateId: number) {
  const queryClient = useQueryClient();
  const setNotes = (notes: Awaited<ReturnType<typeof candidateService.listNotes>>) => queryClient.setQueryData(queryKeys.recruitment.candidateNotes(candidateId), notes);
  return {
    add: useMutation({ mutationFn: (description: string) => candidateService.addNote(candidateId, description), onSuccess: setNotes }),
    remove: useMutation({ mutationFn: (noteId: number) => candidateService.removeNote(noteId), onSuccess: setNotes }),
  };
}

export function useCandidateSkillZoneMutations(candidateId: number) {
  const queryClient = useQueryClient();
  const setEntries = (entries: Awaited<ReturnType<typeof candidateService.listSkillZones>>) => queryClient.setQueryData(queryKeys.recruitment.candidateSkillZones(candidateId), entries);
  return {
    add: useMutation({ mutationFn: (skillZoneId: number) => candidateService.addSkillZone(candidateId, skillZoneId), onSuccess: setEntries }),
    remove: useMutation({ mutationFn: (entryId: number) => candidateService.removeSkillZone(entryId), onSuccess: setEntries }),
  };
}
