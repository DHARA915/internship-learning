import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type {
  Interview, InterviewAvailabilityParams, InterviewBusy, InterviewCreateInput, InterviewFeedbackInput, InterviewPage, InterviewParams, InterviewUpdateInput,
} from '../types/interview.types';

const api = endpoints.recruitment;

/** Recruitment → Interviews: a scheduled interview for a candidate, with its panel. */
export const interviewService = {
  async list(params: InterviewParams): Promise<InterviewPage> { return (await httpClient.get<InterviewPage>(api.interviews + toQueryString({ ...params }))).data; },
  async availability(params: InterviewAvailabilityParams): Promise<{ busy: InterviewBusy[] }> { return (await httpClient.get<{ busy: InterviewBusy[] }>(api.interviewAvailability + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<Interview> { return (await httpClient.get<Interview>(api.interview(id))).data; },
  async create(input: InterviewCreateInput): Promise<Interview> { return (await httpClient.post<Interview>(api.interviews, input)).data; },
  async update(id: number, input: InterviewUpdateInput): Promise<Interview> { return (await httpClient.put<Interview>(api.interview(id), input)).data; },
  async cancel(id: number): Promise<Interview> { return (await httpClient.post<Interview>(api.interviewCancel(id))).data; },
  async giveFeedback(id: number, input: InterviewFeedbackInput): Promise<Interview> { return (await httpClient.put<Interview>(api.interviewFeedback(id), input)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.interview(id)); },
};
