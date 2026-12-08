import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ShiftRoster, ShiftRosterEntryInput, ShiftRosterParams } from '../types/shiftRoster.types';

const shiftRosterEndpoints = endpoints.shiftRoster;

/** /api/shift-roster */
export const shiftRosterService = {
  list: async (params: ShiftRosterParams) => (await httpClient.get<ShiftRoster>(shiftRosterEndpoints.list + toQueryString({ ...params }))).data,
  options: async () => (await httpClient.get<{ employees: { id: number; name: string; badge_id: string | null }[]; shifts: { id: number; name: string }[] }>(shiftRosterEndpoints.options)).data,
  edit: async (input: ShiftRosterEntryInput) => (await httpClient.put<{ updated: number }>(shiftRosterEndpoints.entries, input)).data,
  /** Downloads the CSV (the current filters). */
  exportCsv(params: ShiftRosterParams) {
    window.location.href = `${httpClient.defaults.baseURL}${shiftRosterEndpoints.export}${toQueryString({ ...params })}`;
  },
};
