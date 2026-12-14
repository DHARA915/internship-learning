import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { AudienceIds, AudiencePreview, PolicyAttachment, PolicyDetail, PolicyInput, PolicyListItem } from '../types/policy.types';

const policiesEndpoints = endpoints.policies;

/** /api/policies */
export const policyService = {
  list: async (params: { search?: string }) => (await httpClient.get<{ data: PolicyListItem[] }>(policiesEndpoints.list + toQueryString({ ...params }))).data.data,
  get: async (id: number) => (await httpClient.get<PolicyDetail>(policiesEndpoints.byId(id))).data,
  create: async (body: PolicyInput) => (await httpClient.post<PolicyDetail>(policiesEndpoints.list, body)).data,
  update: async (id: number, body: PolicyInput) => (await httpClient.put<PolicyDetail>(policiesEndpoints.byId(id), body)).data,
  setPublished: async (id: number, is_published: boolean) => (await httpClient.patch<PolicyDetail>(policiesEndpoints.publish(id), { is_published })).data,
  remove: async (id: number) => { await httpClient.delete(policiesEndpoints.byId(id)); },
  usage: async (id: number) => (await httpClient.get<DeleteUsage>(policiesEndpoints.usage(id))).data,
  uploadAttachments: async (id: number, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    return (await httpClient.post<PolicyAttachment[]>(policiesEndpoints.attachments(id), form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeAttachment: async (id: number, attachmentId: number) => { await httpClient.delete(policiesEndpoints.attachment(id, attachmentId)); },
  previewAudience: async (audience: AudienceIds) => (await httpClient.post<AudiencePreview>(policiesEndpoints.audiencePreview, audience)).data,
};
