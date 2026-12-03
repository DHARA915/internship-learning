import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { CreateRoleInput, Role, RolesResponse, UpdateRoleInput } from '../types/role.types';

export const roleService = {
  async list(): Promise<RolesResponse> {
    return (await httpClient.get<RolesResponse>(endpoints.roles.root)).data;
  },
  async create(input: CreateRoleInput): Promise<Role> {
    return (await httpClient.post<Role>(endpoints.roles.root, input)).data;
  },
  async update(id: number, input: UpdateRoleInput): Promise<Role> {
    return (await httpClient.put<Role>(endpoints.roles.byId(id), input)).data;
  },
  async remove(id: number): Promise<void> { await httpClient.delete(endpoints.roles.byId(id)); },
};
