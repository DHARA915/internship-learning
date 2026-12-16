import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { Candidate, CandidateFilterOptions, CandidateInput, CandidateNote, CandidatePage, CandidateParams, CandidateSkillZone } from '../types/candidate.types';

const api = endpoints.recruitment;
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** Multipart body: the form as JSON in `data`, plus the resume (required on create; kept as-is on edit when no new file is sent). */
const form = (input: CandidateInput, file?: File | null) => {
  const body = new FormData();
  body.append('data', JSON.stringify(input));
  if (file) body.append('resume', file);
  return body;
};

/** Recruitment → Candidates: a person who applied for one recruitment. */
export const candidateService = {
  async list(params: CandidateParams): Promise<CandidatePage> { return (await httpClient.get<CandidatePage>(api.candidates + toQueryString({ ...params }))).data; },
  async filterOptions(): Promise<CandidateFilterOptions> { return (await httpClient.get<CandidateFilterOptions>(api.candidateFilterOptions)).data; },
  async get(id: number): Promise<Candidate> { return (await httpClient.get<Candidate>(api.candidate(id))).data; },
  async create(input: CandidateInput, file: File): Promise<Candidate> { return (await httpClient.post<Candidate>(api.candidates, form(input, file), multipart)).data; },
  async update(id: number, input: CandidateInput, file?: File | null): Promise<Candidate> { return (await httpClient.put<Candidate>(api.candidate(id), form(input, file), multipart)).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.candidateUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.candidate(id)); },

  async listNotes(id: number): Promise<CandidateNote[]> { return (await httpClient.get<CandidateNote[]>(api.candidateNotes(id))).data; },
  async addNote(id: number, description: string): Promise<CandidateNote[]> { return (await httpClient.post<CandidateNote[]>(api.candidateNotes(id), { description })).data; },
  async removeNote(noteId: number): Promise<CandidateNote[]> { return (await httpClient.delete<CandidateNote[]>(api.candidateNote(noteId))).data; },

  async listSkillZones(id: number): Promise<CandidateSkillZone[]> { return (await httpClient.get<CandidateSkillZone[]>(api.candidateSkillZones(id))).data; },
  async addSkillZone(id: number, skillZoneId: number): Promise<CandidateSkillZone[]> {
    return (await httpClient.post<CandidateSkillZone[]>(api.candidateSkillZones(id), { skill_zone_id: skillZoneId })).data;
  },
  async removeSkillZone(entryId: number): Promise<CandidateSkillZone[]> { return (await httpClient.delete<CandidateSkillZone[]>(api.candidateSkillZone(entryId))).data; },
};
