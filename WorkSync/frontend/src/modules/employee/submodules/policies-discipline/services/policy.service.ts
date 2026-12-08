import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { AudienceIds, AudiencePreview, PolicyAttachment, PolicyDetail, PolicyInput, PolicyListItem } from '../types/policy.types';

const e = endpoints.policies;

/** /api/policies */
export const policyService = {
  list: async (params: { search?: string }) => (await httpClient.get<{ data: PolicyListItem[] }>(e.list + toQueryString({ ...params }))).data.data,
  get: async (id: number) => (await httpClient.get<PolicyDetail>(e.byId(id))).data,
  create: async (body: PolicyInput) => (await httpClient.post<PolicyDetail>(e.list, body)).data,
  update: async (id: number, body: PolicyInput) => (await httpClient.put<PolicyDetail>(e.byId(id), body)).data,
  setPublished: async (id: number, is_published: boolean) => (await httpClient.patch<PolicyDetail>(e.publish(id), { is_published })).data,
  remove: async (id: number) => { await httpClient.delete(e.byId(id)); },
  uploadAttachments: async (id: number, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    return (await httpClient.post<PolicyAttachment[]>(e.attachments(id), form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeAttachment: async (id: number, attachmentId: number) => { await httpClient.delete(e.attachment(id, attachmentId)); },
  previewAudience: async (audience: AudienceIds) => (await httpClient.post<AudiencePreview>(e.audiencePreview, audience)).data,
};
