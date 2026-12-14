import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { YearParams } from '../../holidays/types/holiday.types';
import type { RestrictedPeriod, RestrictedPeriodBody } from '../types/restrictedPeriod.types';

const api = endpoints.leave;

/** Leave → Restricted Leave Periods. */
export const restrictedPeriodService = {
  async list(params: YearParams): Promise<RestrictedPeriod[]> { return (await httpClient.get<{ data: RestrictedPeriod[] }>(api.restrictedPeriods + toQueryString({ ...params }))).data.data; },
  async create(body: RestrictedPeriodBody): Promise<RestrictedPeriod> { return (await httpClient.post<RestrictedPeriod>(api.restrictedPeriods, body)).data; },
  async update(id: number, body: RestrictedPeriodBody): Promise<RestrictedPeriod> { return (await httpClient.put<RestrictedPeriod>(api.restrictedPeriod(id), body)).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.restrictedPeriodUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.restrictedPeriod(id)); },
};
