import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { BulkResult, EligibleEmployee, GeneratePreviewRow, GenerateResult, PayslipDetail, PayslipPage, PayslipParams } from '../types/payslip.types';

const api = endpoints.payroll;

export const payslipService = {
  async list(params: PayslipParams): Promise<PayslipPage> { return (await httpClient.get<PayslipPage>(api.payslips + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<PayslipDetail> { return (await httpClient.get<PayslipDetail>(api.payslip(id))).data; },
  async preview(body: { month: string; employee_ids: number[] }): Promise<GeneratePreviewRow[]> { return (await httpClient.post<{ rows: GeneratePreviewRow[] }>(api.payslipAction('preview'), body)).data.rows; },
  async generate(body: { month: string; employee_ids: number[] }): Promise<GenerateResult> { return (await httpClient.post<GenerateResult>(api.payslipAction('generate'), body)).data; },
  async eligible(month: string): Promise<EligibleEmployee[]> { return (await httpClient.get<{ rows: EligibleEmployee[] }>(api.payslipEligible + toQueryString({ month }))).data.rows; },
  async confirm(ids: number[]): Promise<BulkResult> { return (await httpClient.post<BulkResult>(api.payslipAction('confirm'), { ids })).data; },
  async makeDraft(ids: number[]): Promise<BulkResult> { return (await httpClient.post<BulkResult>(api.payslipAction('make-draft'), { ids })).data; },
  async markPaid(ids: number[], paidOn: string): Promise<BulkResult> { return (await httpClient.post<BulkResult>(api.payslipAction('mark-paid'), { ids, paid_on: paidOn })).data; },
  async remove(ids: number[]): Promise<BulkResult> { return (await httpClient.post<BulkResult>(api.payslipAction('bulk-delete'), { ids })).data; },
  /** The payslip PDF, saved through the browser (the request carries the session cookie, so it cannot be a plain link to an API path). */
  async downloadPdf(id: number): Promise<void> {
    const response = await httpClient.get<Blob>(api.payslipPdf(id), { responseType: 'blob' });
    const name = /filename="([^"]+)"/.exec(String(response.headers['content-disposition'] ?? ''))?.[1] ?? `payslip-${id}.pdf`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(response.data);
    link.download = name;
    link.click();
    URL.revokeObjectURL(link.href);
  },
};
