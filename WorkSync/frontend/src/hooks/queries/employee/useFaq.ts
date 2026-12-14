import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { faqService, type FaqCategoryInput, type FaqInput, type FaqListParams, type FaqTagInput, type FaqTagListParams } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

export const useFaqCategories = (search?: string) =>
  useQuery({ queryKey: queryKeys.faq.categories({ search }), queryFn: () => faqService.categories(search), placeholderData: keepPreviousData });

export const useFaqCategory = (id: number | null) =>
  useQuery({ queryKey: queryKeys.faq.category(id ?? 0), queryFn: () => faqService.category(id!), enabled: !!id });

/** What deleting one FAQ category would affect (the delete-confirmation dialog). */
export const useFaqCategoryUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.faq.categoryUsage(id ?? 0), queryFn: () => faqService.categoryUsage(id!), enabled: !!id });

/** FAQs of a category, or search across all (`enabled` false = not needed yet). */
export const useFaqs = (params: FaqListParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.faq.faqs(params), queryFn: () => faqService.faqs(params), enabled, placeholderData: keepPreviousData });

/** Load FAQs dialog: fetched only while it is open. */
export const useFaqTemplates = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.faq.templates(), queryFn: faqService.templates, enabled });

/** Settings → FAQ Tags: searched and sorted list. */
export const useFaqTagList = (params: FaqTagListParams) =>
  useQuery({ queryKey: queryKeys.faq.tagList(params), queryFn: () => faqService.tagList(params), placeholderData: keepPreviousData });

export const useFaqTags = () => useQuery({ queryKey: queryKeys.faq.tags(), queryFn: faqService.tags, staleTime: 5 * 60_000 });

/** Every FAQ change refreshes categories (their counts), FAQ lists and tags. */
export function useFaqMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.faq.all });
  return {
    saveCategory: useMutation({
      mutationFn: ({ id, input }: { id?: number; input: FaqCategoryInput }) => (id ? faqService.updateCategory(id, input) : faqService.createCategory(input)),
      onSettled: refresh,
    }),
    removeCategory: useMutation({ mutationFn: (id: number) => faqService.removeCategory(id), onSettled: refresh }),
    saveFaq: useMutation({
      mutationFn: ({ id, input }: { id?: number; input: FaqInput }) => (id ? faqService.updateFaq(id, input) : faqService.createFaq(input)),
      onSettled: refresh,
    }),
    removeFaq: useMutation({ mutationFn: (id: number) => faqService.removeFaq(id), onSettled: refresh }),
    loadTemplates: useMutation({ mutationFn: (ids: number[]) => faqService.loadTemplates(ids), onSettled: refresh }),
    /** Create (no id) or update a tag; FAQ lists refresh too, as they show tag names and colours. */
    saveTag: useMutation({
      mutationFn: ({ id, input }: { id?: number; input: FaqTagInput }) => (id ? faqService.updateTag(id, input) : faqService.createTag(input)),
      onSettled: refresh,
    }),
    removeTag: useMutation({ mutationFn: (id: number) => faqService.removeTag(id), onSettled: refresh }),
  };
}
