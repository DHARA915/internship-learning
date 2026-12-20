// Public API of the employee module — import from '@/modules/employee' only.
export { employeeRoutes } from './employee.routes';
export { EMPLOYEE_LIST_KEY, DEFAULT_EMPLOYEE_SORT, DEFAULT_EMPLOYEE_COLUMNS } from './submodules/employees/constants/columns';
export { employeeService } from './submodules/employees/services/employee.service';
export { CreateLookupDialog, type LookupTarget } from './submodules/employees/components/CreateLookupDialog';
export { PROFILE_TABS, LOCKED_PROFILE_TAB } from './submodules/employees/constants/profileTabs';
export { profileService } from './submodules/employees/services/profile.service';
export type { EmployeeNote, EmployeeDocument, HistoryEntry, HistoryParams, HistorySort, FieldChange } from './submodules/employees/types/profile.types';
export type {
  EmployeeDetail, EmployeeFilters, PhotoChange, EmployeeListItem, EmployeeListParams, EmployeeLookups, ScopedLookups, ScopedEmployee, PersonOption, ScopedPeople, EmployeePage, EmployeeSortKey, LookupType,
} from './submodules/employees/types/employee.types';
export type { EmployeeFormValues } from './submodules/employees/schemas/employee.schema';
export { configurationService } from './submodules/configuration/services/configuration.service';
export type * from './submodules/configuration/types/configuration.types';
export { orgChartService, buildOrgTree, findOrgPath } from './submodules/org-chart/services/orgChart.service';
export type { OrgChart, OrgChartMember, OrgNode, OrgSearchPath } from './submodules/org-chart/types/orgChart.types';
export { POLICIES_DISCIPLINE_PERMISSION } from './submodules/policies-discipline/constants/policiesDiscipline.tabs';
export { policyService } from './submodules/policies-discipline/services/policy.service';
export type * from './submodules/policies-discipline/types/policy.types';
export { faqService } from './submodules/policies-discipline/services/faq.service';
export { FaqTagFormDialog } from './submodules/policies-discipline/components/faq/FaqTagFormDialog';
export type * from './submodules/policies-discipline/types/faq.types';
export { disciplinaryService } from './submodules/policies-discipline/services/disciplinary.service';
export type * from './submodules/policies-discipline/types/disciplinary.types';
export { REQUESTS_PERMISSION } from './submodules/requests/constants/requests.tabs';
export { shiftRequestService } from './submodules/requests/services/shiftRequest.service';
export type * from './submodules/requests/types/shiftRequest.types';
export { workTypeRequestService } from './submodules/requests/services/workTypeRequest.service';
export type * from './submodules/requests/types/workTypeRequest.types';
export { documentRequestService } from './submodules/requests/services/documentRequest.service';
export type * from './submodules/requests/types/documentRequest.types';
export { WORK_SCHEDULES_PERMISSION } from './submodules/work-schedules/constants/workSchedules.tabs';
export { rotationAssignService } from './submodules/work-schedules/services/rotationAssign.service';
export type * from './submodules/work-schedules/types/rotationAssign.types';
export { shiftRosterService } from './submodules/work-schedules/services/shiftRoster.service';
export type * from './submodules/work-schedules/types/shiftRoster.types';
export { employeeDashboardService } from './submodules/dashboard/services/dashboard.service';
export type * from './submodules/dashboard/types/dashboard.types';
