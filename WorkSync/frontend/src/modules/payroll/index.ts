// Public API of the payroll module — import from '@/modules/payroll' only.
export { payrollRoutes } from './payroll.routes';
export { salaryComponentService } from './submodules/configuration/services/salaryComponent.service';
export type {
  SalaryComponent, SalaryComponentBody, SalaryComponentDetail, SalaryComponentKind, SalaryComponentParams,
} from './submodules/configuration/types/salaryComponent.types';
export { payrollSettingService } from './submodules/configuration/services/payrollSetting.service';
export type { PayrollSettings, PayrollSettingsBody } from './submodules/configuration/types/payrollSetting.types';
export { payslipService } from './submodules/payslips/services/payslip.service';
export type { BulkResult, EligibleEmployee, EligibleResult, GeneratePreviewRow, GenerateResult, Payslip, PayslipDetail, PayslipParams } from './submodules/payslips/types/payslip.types';
export { salaryStructureService } from './submodules/configuration/services/salaryStructure.service';
export type {
  CtcBreakup, CtcBreakupLine, CtcPreviewBody, PayType, SalaryStructure, SalaryStructureBody, SalaryStructureDetail, SalaryStructureLine, SalaryStructureOption, SalaryStructureParams,
} from './submodules/configuration/types/salaryStructure.types';
export { CONTRACT_LIST_KEY, DEFAULT_CONTRACT_FILTERS, DEFAULT_CONTRACT_COLUMNS } from './submodules/contracts/constants/columns';
export { isEnded as isContractEnded } from './submodules/contracts/constants/contract.status';
export { ContractFormDialog } from './submodules/contracts/components/ContractFormDialog';
export { contractService } from './submodules/contracts/services/contract.service';
export type {
  Contract, ContractDetail, ContractFilters, ContractListItem, ContractListParams, ContractSortKey, ContractStatus, ContractSummary, DocumentChange,
} from './submodules/contracts/types/contract.types';
export type { ContractFormValues } from './submodules/contracts/schemas/contract.schema';
export { BreakupPanel } from './shared/BreakupPanel';
export { payrollDashboardService } from './submodules/dashboard/services/dashboard.service';
export type { PayrollDashboard, PayrollDashboardView } from './submodules/dashboard/types/dashboard.types';
