import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('payroll');

feature('Contracts', 'contract', 'Contracts', ['view', 'create', 'edit', 'delete', 'export']);
feature('Salary Structures', 'salary_structure', 'Salary Structures (bundles of allowances and deductions that contracts use)', ['view', 'create', 'edit', 'delete']);
feature('Configuration', 'salary_component', 'Allowances and Deductions (the amounts a salary structure is made of)', ['view', 'create', 'edit', 'delete']);
feature('Payslips', 'payslip', 'Payslips (monthly pay of each employee; employees see only their own confirmed and paid ones)', ['view', 'create', 'approve', 'delete', 'export']);
feature('Dashboard', 'dashboard', 'Payroll Dashboard (scope: own = my pay, all = the company payroll)', ['view']);
feature('Settings', 'payroll_setting', 'Payroll Settings (company-wide payroll choices such as the overtime multiplier)', ['view', 'edit']);

const PAYROLL_KEYS = {
  contract: {
    view: 'payroll.contract.view', create: 'payroll.contract.create', edit: 'payroll.contract.edit',
    delete: 'payroll.contract.delete', export: 'payroll.contract.export',
  },
  salaryStructure: {
    view: 'payroll.salary_structure.view', create: 'payroll.salary_structure.create', edit: 'payroll.salary_structure.edit', delete: 'payroll.salary_structure.delete',
  },
  salaryComponent: {
    view: 'payroll.salary_component.view', create: 'payroll.salary_component.create', edit: 'payroll.salary_component.edit', delete: 'payroll.salary_component.delete',
  },
  payslip: { view: 'payroll.payslip.view', create: 'payroll.payslip.create', approve: 'payroll.payslip.approve', delete: 'payroll.payslip.delete', export: 'payroll.payslip.export' },
  payrollSetting: { view: 'payroll.payroll_setting.view', edit: 'payroll.payroll_setting.edit' },
  payrollDashboard: { view: 'payroll.dashboard.view' },
} as const;

export const payrollPermissions: ModuleDef<typeof PAYROLL_KEYS> = {
  key: 'payroll',
  label: 'Payroll',
  features,
  keys: PAYROLL_KEYS,
  defaultGrants: {
    employee: grant('own', [PAYROLL_KEYS.contract.view, PAYROLL_KEYS.payslip.view, PAYROLL_KEYS.payslip.export, PAYROLL_KEYS.payrollDashboard.view]),
    hr_executive: grant('all', [...keysOf('contract', ['view', 'create', 'edit', 'export']), ...keysOf('salary_component', ['view']), ...keysOf('salary_structure', ['view']), ...keysOf('payroll_setting', ['view']), ...keysOf('payslip', ['view', 'create', 'export']), ...keysOf('dashboard')]),
    hr_manager: grant('all', [...keysOf('contract'), ...keysOf('salary_component'), ...keysOf('salary_structure'), ...keysOf('payroll_setting'), ...keysOf('payslip'), ...keysOf('dashboard')]),
  },
};
