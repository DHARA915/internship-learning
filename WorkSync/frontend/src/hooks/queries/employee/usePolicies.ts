import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { policyService, type AudienceIds, type PolicyInput } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const usePolicies = (params: { search?: string }) =>
  useQuery({ queryKey: queryKeys.policies.list(params), queryFn: () => policyService.list(params), placeholderData: keepPreviousData });

export const usePolicy = (id: number | null) =>
  useQuery({ queryKey: queryKeys.policies.detail(id ?? 0), queryFn: () => policyService.get(id!), enabled: !!id });

/** What deleting one policy would affect (the delete-confirmation dialog). */
export const usePolicyUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.policies.usage(id ?? 0), queryFn: () => policyService.usage(id!), enabled: !!id });

/** How many employees an audience reaches (form preview). Off while nothing is picked. */
export const useAudiencePreview = (audience: AudienceIds, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.policies.audiencePreview(audience), queryFn: () => policyService.previewAudience(audience),
    enabled, staleTime: 30_000, placeholderData: keepPreviousData,
  });

/** Create / edit (then upload new files and remove dropped ones), publish, delete. Every change refreshes the list. */
export function usePolicyMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.policies.all });
  return {
    save: useMutation({
      mutationFn: async ({ id, input, files, removedFileIds }: { id?: number; input: PolicyInput; files: File[]; removedFileIds: number[] }) => {
        const policy = id ? await policyService.update(id, input) : await policyService.create(input);
        for (const fileId of removedFileIds) await policyService.removeAttachment(policy.id, fileId);
        if (files.length) await policyService.uploadAttachments(policy.id, files);
        return policy;
      },
      onSettled: refresh,
    }),
    publish: useMutation({ mutationFn: ({ id, published }: { id: number; published: boolean }) => policyService.setPublished(id, published), onSettled: refresh }),
    remove: useMutation({ mutationFn: (id: number) => policyService.remove(id), onSettled: refresh }),
  };
}
