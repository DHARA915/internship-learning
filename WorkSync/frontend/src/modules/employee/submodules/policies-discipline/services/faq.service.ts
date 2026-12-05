import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { Faq, FaqCategory, FaqCategoryInput, FaqInput, FaqListParams, FaqTag, FaqTagInput, FaqTagListParams, FaqLoadResult, FaqTemplate } from '../types/faq.types';

const e = endpoints.faq;

/** /api/faq */
export const faqService = {
  categories: async (search?: string) => (await httpClient.get<{ data: FaqCategory[] }>(e.categories + toQueryString({ search }))).data.data,
  category: async (id: number) => (await httpClient.get<FaqCategory>(e.category(id))).data,
  createCategory: async (body: FaqCategoryInput) => (await httpClient.post<FaqCategory>(e.categories, body)).data,
  updateCategory: async (id: number, body: FaqCategoryInput) => (await httpClient.put<FaqCategory>(e.category(id), body)).data,
  removeCategory: async (id: number) => (await httpClient.delete<{ deleted: number; faqs: number }>(e.category(id))).data,

  /** FAQs of one category, or across all categories when no category is given. */
  faqs: async ({ categoryId, search, tagIds }: FaqListParams) => {
    const query = toQueryString({ search, tag_ids: tagIds?.length ? tagIds.join(',') : undefined });
    return (await httpClient.get<{ data: Faq[] }>((categoryId ? e.categoryFaqs(categoryId) : e.faqs) + query)).data.data;
  },
  createFaq: async (body: FaqInput) => (await httpClient.post<Faq>(e.faqs, body)).data,
  updateFaq: async (id: number, body: FaqInput) => (await httpClient.put<Faq>(e.faq(id), body)).data,
  removeFaq: async (id: number) => { await httpClient.delete(e.faq(id)); },

  tags: async () => (await httpClient.get<{ data: FaqTag[] }>(e.tags)).data.data,
  /** Settings → FAQ Tags list. */
  tagList: async ({ search, order }: FaqTagListParams) =>
    (await httpClient.get<{ data: FaqTag[] }>(e.tags + toQueryString({ search, order }))).data.data,
  createTag: async (body: FaqTagInput) => (await httpClient.post<FaqTag>(e.tags, body)).data,
  updateTag: async (id: number, body: FaqTagInput) => (await httpClient.put<FaqTag>(e.tag(id), body)).data,
  removeTag: async (id: number) => (await httpClient.delete<{ deleted: number; faqs: number }>(e.tag(id))).data,

  /** Load FAQs: prewritten FAQs, and adding the chosen ones. */
  templates: async () => (await httpClient.get<{ data: FaqTemplate[] }>(e.templates)).data.data,
  loadTemplates: async (templateIds: number[]) => (await httpClient.post<FaqLoadResult>(e.loadTemplates, { template_ids: templateIds })).data,
};
