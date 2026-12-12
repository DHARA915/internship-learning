import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { OpenJob, OpenJobBody, OpenJobPage, OpenJobParams } from '../types/openJob.types';

const api = endpoints.recruitment;

/** Recruitment → Open Jobs. */
export const openJobService = {
  async list(params: OpenJobParams): Promise<OpenJobPage> { return (await httpClient.get<OpenJobPage>(api.openJobs + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<OpenJob> { return (await httpClient.get<OpenJob>(api.openJob(id))).data; },
  async create(body: OpenJobBody): Promise<OpenJob> { return (await httpClient.post<OpenJob>(api.openJobs, body)).data; },
  async update(id: number, body: OpenJobBody): Promise<OpenJob> { return (await httpClient.put<OpenJob>(api.openJob(id), body)).data; },
  async setPublished(id: number, isPublished: boolean): Promise<OpenJob> { return (await httpClient.put<OpenJob>(api.openJobPublish(id), { is_published: isPublished })).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.openJob(id)); },
};
