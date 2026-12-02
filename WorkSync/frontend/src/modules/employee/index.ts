// Public API of the employee module — import from '@/modules/employee' only.
export { employeeRoutes } from './employee.routes';
export { employeeService } from './submodules/employees/services/employee.service';
export type {
  EmployeeDetail, EmployeeFilters, PhotoChange, EmployeeListItem, EmployeeListParams, EmployeeLookups, EmployeePage, EmployeeSortKey, LookupType,
} from './submodules/employees/types/employee.types';
export type { EmployeeFormValues } from './submodules/employees/schemas/employee.schema';
