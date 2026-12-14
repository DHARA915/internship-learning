import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { Faq, FaqCategory, FaqCategoryInput, FaqInput, FaqListParams, FaqTag, FaqTagInput, FaqTagListParams, FaqLoadResult, FaqTemplate } from '../types/faq.types';

const faqEndpoints = endpoints.faq;

/** /api/faq */
export const faqService = {
  categories: async (search?: string) => (await httpClient.get<{ data: FaqCategory[] }>(faqEndpoints.categories + toQueryString({ search }))).data.data,
  category: async (id: number) => (await httpClient.get<FaqCategory>(faqEndpoints.category(id))).data,
  createCategory: async (body: FaqCategoryInput) => (await httpClient.post<FaqCategory>(faqEndpoints.categories, body)).data,
  updateCategory: async (id: number, body: FaqCategoryInput) => (await httpClient.put<FaqCategory>(faqEndpoints.category(id), body)).data,
  removeCategory: async (id: number) => (await httpClient.delete<{ deleted: number; faqs: number }>(faqEndpoints.category(id))).data,
  categoryUsage: async (id: number) => (await httpClient.get<DeleteUsage>(faqEndpoints.categoryUsage(id))).data,

  /** FAQs of one category, or across all categories when no category is given. */
  faqs: async ({ categoryId, search, tagIds }: FaqListParams) => {
    const query = toQueryString({ search, tag_ids: tagIds?.length ? tagIds.join(',') : undefined });
    return (await httpClient.get<{ data: Faq[] }>((categoryId ? faqEndpoints.categoryFaqs(categoryId) : faqEndpoints.faqs) + query)).data.data;
  },
  createFaq: async (body: FaqInput) => (await httpClient.post<Faq>(faqEndpoints.faqs, body)).data,
  updateFaq: async (id: number, body: FaqInput) => (await httpClient.put<Faq>(faqEndpoints.faq(id), body)).data,
  removeFaq: async (id: number) => { await httpClient.delete(faqEndpoints.faq(id)); },

  tags: async () => (await httpClient.get<{ data: FaqTag[] }>(faqEndpoints.tags)).data.data,
  /** Settings → FAQ Tags list. */
  tagList: async ({ search, order }: FaqTagListParams) =>
    (await httpClient.get<{ data: FaqTag[] }>(faqEndpoints.tags + toQueryString({ search, order }))).data.data,
  createTag: async (body: FaqTagInput) => (await httpClient.post<FaqTag>(faqEndpoints.tags, body)).data,
  updateTag: async (id: number, body: FaqTagInput) => (await httpClient.put<FaqTag>(faqEndpoints.tag(id), body)).data,
  removeTag: async (id: number) => (await httpClient.delete<{ deleted: number; faqs: number }>(faqEndpoints.tag(id))).data,
  tagUsage: async (id: number) => (await httpClient.get<DeleteUsage>(faqEndpoints.tagUsage(id))).data,

  /** Load FAQs: prewritten FAQs, and adding the chosen ones. */
  templates: async () => (await httpClient.get<{ data: FaqTemplate[] }>(faqEndpoints.templates)).data.data,
  loadTemplates: async (templateIds: number[]) => (await httpClient.post<FaqLoadResult>(faqEndpoints.loadTemplates, { template_ids: templateIds })).data,
};
