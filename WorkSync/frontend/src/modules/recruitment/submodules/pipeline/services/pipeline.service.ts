import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { NameRow } from '../../../shared/lookup.types';
import type { Candidate } from '../../candidates/types/candidate.types';
import type { MoveCandidateBody, PipelineBoard, PipelineRecruitment, RejectCandidateBody } from '../types/pipeline.types';

const api = endpoints.recruitment;

/** Recruitment → Pipeline board: a recruitment's stages and candidates, and moving a candidate between stages. */
export const pipelineService = {
  async recruitments(): Promise<PipelineRecruitment[]> { return (await httpClient.get<PipelineRecruitment[]>(api.pipelineRecruitments)).data; },
  async rejectionReasons(): Promise<NameRow[]> { return (await httpClient.get<NameRow[]>(api.pipelineRejectionReasons)).data; },
  async board(recruitmentId: number): Promise<PipelineBoard> { return (await httpClient.get<PipelineBoard>(api.pipelineBoard(recruitmentId))).data; },
  async withdrawCandidate(candidateId: number): Promise<Candidate> { return (await httpClient.put<Candidate>(api.pipelineWithdraw(candidateId), {})).data; },
  async rejectCandidate(candidateId: number, body: RejectCandidateBody): Promise<Candidate> { return (await httpClient.put<Candidate>(api.pipelineReject(candidateId), body)).data; },
  async moveCandidate(candidateId: number, body: MoveCandidateBody): Promise<Candidate> { return (await httpClient.put<Candidate>(api.pipelineMove(candidateId), body)).data; },
};
