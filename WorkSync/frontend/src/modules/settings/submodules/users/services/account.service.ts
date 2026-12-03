import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { Account, AccountCandidate, AccountListParams, AccountPage, AssignableRole, CreateAccountInput, TemporaryPassword } from '../types/account.types';

const e = endpoints.accounts;

export const accountService = {
  async list(params: AccountListParams): Promise<AccountPage> {
    return (await httpClient.get<AccountPage>(e.root + toQueryString({ ...params }))).data;
  },
  async candidates(search: string): Promise<AccountCandidate[]> {
    return (await httpClient.get<{ data: AccountCandidate[] }>(e.candidates + toQueryString({ search: search || undefined }))).data.data;
  },
  async roles(): Promise<AssignableRole[]> {
    return (await httpClient.get<{ data: AssignableRole[] }>(e.roles)).data.data;
  },
  async create(input: CreateAccountInput): Promise<TemporaryPassword & { account: Account }> {
    return (await httpClient.post<TemporaryPassword & { account: Account }>(e.root, input)).data;
  },
  async setRoles(id: number, roleIds: number[]): Promise<Account> {
    return (await httpClient.put<Account>(e.roleIds(id), { role_ids: roleIds })).data;
  },
  async resetPassword(id: number): Promise<TemporaryPassword> {
    return (await httpClient.post<TemporaryPassword>(e.resetPassword(id))).data;
  },
  async setActive(id: number, isActive: boolean): Promise<Account> {
    return (await httpClient.patch<Account>(e.status(id), { is_active: isActive })).data;
  },
  async unlock(id: number): Promise<void> { await httpClient.post(e.unlock(id)); },
  async revokeSessions(id: number): Promise<void> { await httpClient.post(e.revokeSessions(id)); },
};
