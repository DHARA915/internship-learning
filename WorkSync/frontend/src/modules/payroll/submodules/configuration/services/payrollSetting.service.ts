import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import type { PayrollSettings, PayrollSettingsBody } from '../types/payrollSetting.types';

export const payrollSettingService = {
  async get(): Promise<PayrollSettings> { return (await httpClient.get<PayrollSettings>(endpoints.payroll.settings)).data; },
  async update(body: PayrollSettingsBody): Promise<PayrollSettings> { return (await httpClient.put<PayrollSettings>(endpoints.payroll.settings, body)).data; },
};
