import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { Milestone, MilestoneCreateBody, MilestonePage, MilestoneParams, MilestoneUpdateBody } from '../types/milestone.types';

const api = endpoints.project;

/** Project → Milestones: a dated checkpoint inside a project. */
export const milestoneService = {
  async list(params: MilestoneParams): Promise<MilestonePage> { return (await httpClient.get<MilestonePage>(api.milestones + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<Milestone> { return (await httpClient.get<Milestone>(api.milestone(id))).data; },
  async create(body: MilestoneCreateBody): Promise<Milestone> { return (await httpClient.post<Milestone>(api.milestones, body)).data; },
  async update(id: number, body: MilestoneUpdateBody): Promise<Milestone> { return (await httpClient.put<Milestone>(api.milestone(id), body)).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.milestoneUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.milestone(id)); },
};
