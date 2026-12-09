import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { AttendanceDay, AttendanceList, AttendanceListParams, AttendanceSession, CreateDayValues, SessionValues } from '../types/attendance.types';
import type { AttendanceRequest } from '../../requests/types/request.types';

export type AttendanceDetail = AttendanceDay & { sessions: AttendanceSession[]; requests: AttendanceRequest[] };

export const attendanceService = {
  async list(params: AttendanceListParams): Promise<AttendanceList> {
    const { data } = await httpClient.get<AttendanceList>(endpoints.attendance.attendances + toQueryString({ ...params }));
    return data;
  },
  async get(id: number): Promise<AttendanceDetail> {
    const { data } = await httpClient.get<AttendanceDetail>(endpoints.attendance.attendance(id));
    return data;
  },
  async validate(ids: number[], validated: boolean): Promise<{ updated: number }> {
    const { data } = await httpClient.post<{ updated: number }>(endpoints.attendance.attendanceValidate, { ids, validated });
    return data;
  },
  async editSession(id: number, sessionId: number, values: SessionValues): Promise<AttendanceDetail> {
    const { data } = await httpClient.put<AttendanceDetail>(endpoints.attendance.attendanceSession(id, sessionId), values);
    return data;
  },
  async create(values: CreateDayValues): Promise<AttendanceDetail> {
    const { data } = await httpClient.post<AttendanceDetail>(endpoints.attendance.attendances, values);
    return data;
  },
  async remove(id: number): Promise<void> {
    await httpClient.delete(endpoints.attendance.attendance(id));
  },
  /** Downloads the filtered list as a CSV (the browser follows the link; the session cookie authorizes it). */
  exportCsv(params: Omit<AttendanceListParams, 'page' | 'per_page'>) {
    window.location.href = `${httpClient.defaults.baseURL}${endpoints.attendance.attendancesExport}${toQueryString({ ...params })}`;
  },
};
