// Public API of the payroll module — import from '@/modules/payroll' only.
export { payrollRoutes } from './payroll.routes';
export { contractService } from './submodules/contracts/services/contract.service';
export type { Contract, ContractSummary, DocumentChange } from './submodules/contracts/types/contract.types';
export type { ContractFormValues } from './submodules/contracts/schemas/contract.schema';
