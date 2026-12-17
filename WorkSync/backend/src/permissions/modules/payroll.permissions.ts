import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('payroll');

feature('Contracts', 'contract', 'Contracts', ['view', 'create', 'edit', 'delete', 'export']);
feature('Configuration', 'salary_component', 'Allowances and Deductions (the amounts a salary structure is made of)', ['view', 'create', 'edit', 'delete']);

const PAYROLL_KEYS = {
  contract: {
    view: 'payroll.contract.view', create: 'payroll.contract.create', edit: 'payroll.contract.edit',
    delete: 'payroll.contract.delete', export: 'payroll.contract.export',
  },
  salaryComponent: {
    view: 'payroll.salary_component.view', create: 'payroll.salary_component.create', edit: 'payroll.salary_component.edit', delete: 'payroll.salary_component.delete',
  },
} as const;

export const payrollPermissions: ModuleDef<typeof PAYROLL_KEYS> = {
  key: 'payroll',
  label: 'Payroll',
  features,
  keys: PAYROLL_KEYS,
  defaultGrants: {
    employee: grant('own', [PAYROLL_KEYS.contract.view]),
    hr_executive: grant('all', [...keysOf('contract', ['view', 'create', 'edit', 'export']), ...keysOf('salary_component', ['view'])]),
    hr_manager: grant('all', [...keysOf('contract'), ...keysOf('salary_component')]),
  },
};
