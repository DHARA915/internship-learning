import { useMemo } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { projectService } from '@/modules/project';
import type { ProjectBody, ProjectParams } from '@/modules/project';
import type { PickerEmployee } from '@/components/common/EmployeesField';
import { toPickerEmployees } from '../employee/usePickerEmployees';
import { queryKeys } from '../queryKeys';

/** The projects, paged and filtered (the server narrows the list to the viewer's own projects unless they hold company-wide access). */
export const useProjects = (params: ProjectParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.project.projects(params), queryFn: () => projectService.list(params), placeholderData: keepPreviousData, enabled });

/**
 * Who the Create/Edit Project form's Members field offers: every active employee company-wide. Unlike `usePickerEmployees`, this is never
 * narrowed to the viewer's own "own"/"direct_reports" scope — a project's roster is chosen freely from the whole company, not an HR-ladder
 * relationship (see `projectService.memberCandidates`).
 */
export const useProjectMemberCandidates = (enabled: boolean): PickerEmployee[] => {
  const { data } = useQuery({ queryKey: queryKeys.project.memberCandidates(), queryFn: () => projectService.memberCandidates(), staleTime: 60_000, enabled });
  return useMemo(() => toPickerEmployees(data?.employees ?? []), [data]);
};

export const useProject = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.project(id ?? 0), queryFn: () => projectService.get(id!), enabled: id !== null });

/** What deleting this project would affect (its members), for the delete-confirmation dialog. */
export const useProjectUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.projectUsage(id ?? 0), queryFn: () => projectService.usage(id!), enabled: id !== null });

/** After any change every Projects screen reloads (the module's `project` live topic). */
export function useProjectMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.project.all });
  return {
    create: useMutation({ mutationFn: (body: ProjectBody) => projectService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: ProjectBody }) => projectService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => projectService.remove(id), onSuccess: refresh }),
  };
}
