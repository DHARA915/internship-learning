import { orgChartRepository } from '../../repositories/employee/employee.orgChart.repository.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { OrgChart } from '../../types/employee/employee.orgChart.types.js';

/** Employee → Org Chart: the company's reporting-manager tree within the viewer's scope. */
export const orgChartService = {
  /** Members plus the "Reporting Managers" list: active employees that at least one active employee reports to. */
  async get(access: ResolvedAccess): Promise<OrgChart> {
    const members = await orgChartRepository.members(accessService.require(access, PERMISSION_KEYS.orgChart.view));
    const withReports = new Set(members.map((member) => member.reporting_manager_id).filter((id) => id !== null));
    const managers = members.filter((member) => withReports.has(member.id)).map(({ id, name }) => ({ id, name }));
    return { managers, members };
  },
};
