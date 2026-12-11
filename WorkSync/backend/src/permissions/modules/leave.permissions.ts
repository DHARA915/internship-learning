import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('leave');

// Rows of the role editor, in sidebar order. The configuration pages (Leave Types, Holidays ...) are what every later leave page relies on.
feature('Dashboard', 'dashboard', 'Leave Dashboard (scope: own = my leave, direct_reports = my team too, all = everyone)', ['view']);
feature('Calendar', 'calendar', 'Leave Calendar (scope: own = my leave, direct_reports = my team too, all = everyone)', ['view']);
feature('My Leave Requests', 'my_leave_request', 'My Leave Requests (always your own: apply, change, cancel, delete)', ['view', 'create', 'edit', 'delete']);
feature('Leave Requests', 'leave_request', 'Leave Requests (your team or everyone): approve, reject; HR cancels', ['view', 'approve', 'edit']);
feature('Leave Balance', 'leave_balance', 'Leave Balance (scope: own = my balance, direct_reports = my team too, all = everyone)', ['view']);
feature('Assigned Leave', 'assigned_leave', 'Assigned Leave (HR: give leave days to employees, change or remove them)', ['view', 'create', 'edit', 'delete']);
feature('Leave Types', 'leave_type', 'Leave Types (configuration)', ['view', 'create', 'edit', 'delete']);
feature('Holidays', 'holiday', 'Holidays (public holidays)', ['view', 'create', 'edit', 'delete']);
feature('Company Leaves', 'company_leave', 'Company Leaves (weekly offs)', ['view', 'create', 'edit', 'delete']);
feature('Restricted Leave', 'restricted_period', 'Restricted Leave Periods', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. LEAVE_KEYS.holiday.create → 'leave.holiday.create'. */
const LEAVE_KEYS = {
  leaveDashboard: { view: 'leave.dashboard.view' },
  leaveCalendar: { view: 'leave.calendar.view' },
  myLeaveRequest: { view: 'leave.my_leave_request.view', create: 'leave.my_leave_request.create', edit: 'leave.my_leave_request.edit', delete: 'leave.my_leave_request.delete' },
  leaveRequest: { view: 'leave.leave_request.view', approve: 'leave.leave_request.approve', edit: 'leave.leave_request.edit' },
  leaveBalance: { view: 'leave.leave_balance.view' },
  assignedLeave: { view: 'leave.assigned_leave.view', create: 'leave.assigned_leave.create', edit: 'leave.assigned_leave.edit', delete: 'leave.assigned_leave.delete' },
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
    // Everyone reads the configuration (they need it to apply for leave) and sees their own balance.
    employee: {
      ...grant('all', [...keysOf('leave_type', ['view']), ...keysOf('holiday', ['view']), ...keysOf('company_leave', ['view']), ...keysOf('restricted_period', ['view'])]),
      ...grant('own', [...keysOf('leave_balance'), ...keysOf('my_leave_request'), ...keysOf('dashboard'), ...keysOf('calendar')]),
    },
    // The team: sees their reports' balances too (the Team Balance tab).
    reporting_manager: grant('direct_reports', [...keysOf('dashboard'), ...keysOf('calendar'), ...keysOf('leave_balance'), ...keysOf('leave_request', ['view', 'approve'])]),
    // HR staff keep the calendar of holidays, weekly offs and restricted periods, and assign leave; the leave types (policy) and deleting balances are the HR Manager's.
    hr_executive: {
      ...grant('all', [
        ...keysOf('holiday', ['create', 'edit']), ...keysOf('company_leave', ['create', 'edit']), ...keysOf('restricted_period', ['create', 'edit']),
        ...keysOf('dashboard'), ...keysOf('calendar'), ...keysOf('leave_balance'), ...keysOf('assigned_leave', ['view', 'create', 'edit']), ...keysOf('leave_request'),
      ]),
    },
    hr_manager: grant('all', [
      ...keysOf('dashboard'), ...keysOf('calendar'), ...keysOf('leave_request'), ...keysOf('leave_type'), ...keysOf('holiday'), ...keysOf('company_leave'), ...keysOf('restricted_period'), ...keysOf('assigned_leave'),
    ]),
  },
};
