import { orgChartRepository } from '../../repositories/employee/employee.orgChart.repository.js';
import type { OrgChart } from '../../types/employee/employee.orgChart.types.js';

export const orgChartService = {
  /** Members plus the "Reporting Managers" list: active employees that at least one active employee reports to. */
  async get(): Promise<OrgChart> {
    const members = await orgChartRepository.members();
    const withReports = new Set(members.map((m) => m.reporting_manager_id).filter((id) => id !== null));
    const managers = members.filter((m) => withReports.has(m.id)).map(({ id, name }) => ({ id, name }));
    return { managers, members };
  },
};
