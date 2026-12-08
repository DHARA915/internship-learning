import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { Account, AccountCandidate, AccountListParams, AccountPage, AssignableRole, CreateAccountInput, TemporaryPassword } from '../types/account.types';

const accountsEndpoints = endpoints.accounts;

export const accountService = {
  async list(params: AccountListParams): Promise<AccountPage> {
    return (await httpClient.get<AccountPage>(accountsEndpoints.root + toQueryString({ ...params }))).data;
  },
  async candidates(search: string): Promise<AccountCandidate[]> {
    return (await httpClient.get<{ data: AccountCandidate[] }>(accountsEndpoints.candidates + toQueryString({ search: search || undefined }))).data.data;
  },
  async roles(): Promise<AssignableRole[]> {
    return (await httpClient.get<{ data: AssignableRole[] }>(accountsEndpoints.roles)).data.data;
  },
  async create(input: CreateAccountInput): Promise<TemporaryPassword & { account: Account }> {
    return (await httpClient.post<TemporaryPassword & { account: Account }>(accountsEndpoints.root, input)).data;
  },
  async setRoles(id: number, roleIds: number[]): Promise<Account> {
    return (await httpClient.put<Account>(accountsEndpoints.roleIds(id), { role_ids: roleIds })).data;
  },
  async resetPassword(id: number): Promise<TemporaryPassword> {
    return (await httpClient.post<TemporaryPassword>(accountsEndpoints.resetPassword(id))).data;
  },
  async setActive(id: number, isActive: boolean): Promise<Account> {
    return (await httpClient.patch<Account>(accountsEndpoints.status(id), { is_active: isActive })).data;
  },
  async unlock(id: number): Promise<void> { await httpClient.post(accountsEndpoints.unlock(id)); },
  async revokeSessions(id: number): Promise<void> { await httpClient.post(accountsEndpoints.revokeSessions(id)); },
};
