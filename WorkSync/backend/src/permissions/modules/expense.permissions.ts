import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('expense');

// Rows of the role editor, in sidebar order.
feature('My Claims', 'my_claim', 'My Claims (always your own: submit, change, withdraw, delete while pending)', ['view', 'create', 'edit', 'delete']);
feature('Approvals', 'approval', 'Claim Approvals (your team or everyone): approve, reject', ['view', 'approve']);
feature('Payments', 'payment', 'Claim Payments (finance): mark an approved claim as paid', ['view', 'approve']);
feature('Categories', 'category', 'Expense Categories (configuration)', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. EXPENSE_KEYS.approval.approve → 'expense.approval.approve'. */
const EXPENSE_KEYS = {
  myClaim: { view: 'expense.my_claim.view', create: 'expense.my_claim.create', edit: 'expense.my_claim.edit', delete: 'expense.my_claim.delete' },
  approval: { view: 'expense.approval.view', approve: 'expense.approval.approve' },
  payment: { view: 'expense.payment.view', approve: 'expense.payment.approve' },
  category: { view: 'expense.category.view', create: 'expense.category.create', edit: 'expense.category.edit', delete: 'expense.category.delete' },
} as const;

export const expensePermissions: ModuleDef<typeof EXPENSE_KEYS> = {
  key: 'expense',
  label: 'Expenses',
  features,
  keys: EXPENSE_KEYS,
  defaultGrants: {
    employee: grant('own', [...keysOf('my_claim'), ...keysOf('category', ['view'])]),
    reporting_manager: grant('direct_reports', [...keysOf('approval')]),
    hr_executive: grant('all', [...keysOf('approval', ['view']), ...keysOf('payment', ['view']), ...keysOf('category', ['view'])]),
    hr_manager: grant('all', [...keysOf('approval'), ...keysOf('payment'), ...keysOf('category')]),
  },
};