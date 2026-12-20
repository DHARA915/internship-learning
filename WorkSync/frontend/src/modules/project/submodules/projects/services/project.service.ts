import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { ScopedPeople } from '@/modules/employee';
import type { Project, ProjectBody, ProjectPage, ProjectParams } from '../types/project.types';

const api = endpoints.project;

/** Project → Projects: a piece of work with its own dates, status and members. */
export const projectService = {
  async list(params: ProjectParams): Promise<ProjectPage> { return (await httpClient.get<ProjectPage>(api.projects + toQueryString({ ...params }))).data; },
  /** Every active employee, for the Members field: a project's roster is chosen from the whole company, not the viewer's own scope. */
  async memberCandidates(): Promise<ScopedPeople> { return (await httpClient.get<ScopedPeople>(api.projectMemberCandidates)).data; },
  async get(id: number): Promise<Project> { return (await httpClient.get<Project>(api.project(id))).data; },
  async create(body: ProjectBody): Promise<Project> { return (await httpClient.post<Project>(api.projects, body)).data; },
  async update(id: number, body: ProjectBody): Promise<Project> { return (await httpClient.put<Project>(api.project(id), body)).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.projectUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.project(id)); },
};
