import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('payroll');

feature('Contracts', 'contract', 'Contracts', ['view', 'create', 'edit', 'delete', 'export']);

const PAYROLL_KEYS = {
  contract: {
    view: 'payroll.contract.view', create: 'payroll.contract.create', edit: 'payroll.contract.edit',
    delete: 'payroll.contract.delete', export: 'payroll.contract.export',
  },
} as const;

export const payrollPermissions: ModuleDef<typeof PAYROLL_KEYS> = {
  key: 'payroll',
  label: 'Payroll',
  features,
  keys: PAYROLL_KEYS,
  defaultGrants: {
    employee: grant('own', [PAYROLL_KEYS.contract.view]),
    hr_executive: grant('all', keysOf('contract', ['view', 'create', 'edit', 'export'])),
    hr_manager: grant('all', keysOf('contract')),
  },
};
