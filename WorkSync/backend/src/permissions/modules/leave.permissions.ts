import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('leave');

// Rows of the role editor, in sidebar order. Phase 1 is the configuration every later leave page relies on.
feature('Leave Types', 'leave_type', 'Leave Types (configuration)', ['view', 'create', 'edit', 'delete']);
feature('Holidays', 'holiday', 'Holidays (public holidays)', ['view', 'create', 'edit', 'delete']);
feature('Company Leaves', 'company_leave', 'Company Leaves (weekly offs)', ['view', 'create', 'edit', 'delete']);
feature('Restricted Leave', 'restricted_period', 'Restricted Leave Periods', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. LEAVE_KEYS.holiday.create → 'leave.holiday.create'. */
const LEAVE_KEYS = {
  leaveType: { view: 'leave.leave_type.view', create: 'leave.leave_type.create', edit: 'leave.leave_type.edit', delete: 'leave.leave_type.delete' },
  holiday: { view: 'leave.holiday.view', create: 'leave.holiday.create', edit: 'leave.holiday.edit', delete: 'leave.holiday.delete' },
  companyLeave: { view: 'leave.company_leave.view', create: 'leave.company_leave.create', edit: 'leave.company_leave.edit', delete: 'leave.company_leave.delete' },
  restrictedPeriod: { view: 'leave.restricted_period.view', create: 'leave.restricted_period.create', edit: 'leave.restricted_period.edit', delete: 'leave.restricted_period.delete' },
} as const;

/**
 * Who does what. The configuration is company-wide, so its scope is always "all": a role either has the key or it does not.
 * Everyone can read the types, holidays, weekly offs and restricted periods (they need them to apply for leave); HR maintains them.
 */
export const leavePermissions: ModuleDef<typeof LEAVE_KEYS> = {
  key: 'leave',
  label: 'Leave',
  features,
  keys: LEAVE_KEYS,
  defaultGrants: {
    employee: grant('all', [
      ...keysOf('leave_type', ['view']), ...keysOf('holiday', ['view']), ...keysOf('company_leave', ['view']), ...keysOf('restricted_period', ['view']),
    ]),
    // HR staff keep the calendar of holidays, weekly offs and restricted periods; the leave types (policy) are the HR Manager's.
    hr_executive: grant('all', [...keysOf('holiday', ['create', 'edit']), ...keysOf('company_leave', ['create', 'edit']), ...keysOf('restricted_period', ['create', 'edit'])]),
    hr_manager: grant('all', [
      ...keysOf('leave_type'), ...keysOf('holiday'), ...keysOf('company_leave'), ...keysOf('restricted_period'),
    ]),
  },
};
