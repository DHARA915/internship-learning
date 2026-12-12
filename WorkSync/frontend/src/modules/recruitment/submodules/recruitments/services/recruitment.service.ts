import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type {
  Recruitment, RecruitmentCreateBody, RecruitmentPage, RecruitmentParams, RecruitmentStage, RecruitmentStageBody, RecruitmentUpdateBody,
} from '../types/recruitment.types';

const api = endpoints.recruitment;

/** Recruitment → Recruitments: a hiring drive opened for one Open Job, and its pipeline stages. */
export const recruitmentService = {
  async list(params: RecruitmentParams): Promise<RecruitmentPage> { return (await httpClient.get<RecruitmentPage>(api.recruitments + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<Recruitment> { return (await httpClient.get<Recruitment>(api.recruitment(id))).data; },
  async create(body: RecruitmentCreateBody): Promise<Recruitment> { return (await httpClient.post<Recruitment>(api.recruitments, body)).data; },
  async update(id: number, body: RecruitmentUpdateBody): Promise<Recruitment> { return (await httpClient.put<Recruitment>(api.recruitment(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.recruitment(id)); },

  async listStages(id: number): Promise<RecruitmentStage[]> { return (await httpClient.get<RecruitmentStage[]>(api.recruitmentStages(id))).data; },
  async createStage(id: number, body: RecruitmentStageBody): Promise<RecruitmentStage> { return (await httpClient.post<RecruitmentStage>(api.recruitmentStages(id), body)).data; },
  async updateStage(stageId: number, body: RecruitmentStageBody): Promise<RecruitmentStage> { return (await httpClient.put<RecruitmentStage>(api.recruitmentStage(stageId), body)).data; },
  async removeStage(stageId: number): Promise<void> { await httpClient.delete(api.recruitmentStage(stageId)); },
};
