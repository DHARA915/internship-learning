import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { Holiday, HolidayBody, HolidayDetail, YearParams } from '../types/holiday.types';

const api = endpoints.leave;

/** Leave → Holidays. */
export const holidayService = {
  async list(params: YearParams): Promise<Holiday[]> { return (await httpClient.get<{ data: Holiday[] }>(api.holidays + toQueryString({ ...params }))).data.data; },
  async get(id: number): Promise<HolidayDetail> { return (await httpClient.get<HolidayDetail>(api.holiday(id))).data; },
  async create(body: HolidayBody): Promise<HolidayDetail> { return (await httpClient.post<HolidayDetail>(api.holidays, body)).data; },
  async update(id: number, body: HolidayBody): Promise<HolidayDetail> { return (await httpClient.put<HolidayDetail>(api.holiday(id), body)).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.holidayUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.holiday(id)); },
};
