import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { Timesheet, TimesheetCreateBody, TimesheetPage, TimesheetParams, TimesheetUpdateBody } from '../types/timesheet.types';

const api = endpoints.project;

/** Project → Timesheets: hours an employee logged against a task. */
export const timesheetService = {
  async list(params: TimesheetParams): Promise<TimesheetPage> { return (await httpClient.get<TimesheetPage>(api.timesheets + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<Timesheet> { return (await httpClient.get<Timesheet>(api.timesheet(id))).data; },
  async create(body: TimesheetCreateBody): Promise<Timesheet> { return (await httpClient.post<Timesheet>(api.timesheets, body)).data; },
  async update(id: number, body: TimesheetUpdateBody): Promise<Timesheet> { return (await httpClient.put<Timesheet>(api.timesheet(id), body)).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.timesheetUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.timesheet(id)); },
};
