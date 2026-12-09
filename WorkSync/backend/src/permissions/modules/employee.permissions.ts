import { CRUD, grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

/** Employee → Configuration: one feature per tab (key: `employee.configuration_<tab>.<action>`), by list type. */
export const CONFIG_FEATURES = {
  shifts: ['configuration_shift', 'Shift'],
  'shift-schedules': ['configuration_shift_schedule', 'Shift Schedule'],
  'rotating-shifts': ['configuration_rotating_shift', 'Rotating Shift'],
  'work-types': ['configuration_work_type', 'Work Type'],
  'rotating-work-types': ['configuration_rotating_work_type', 'Rotating Work Type'],
  'employee-types': ['configuration_employee_type', 'Employee Type'],
  'employee-tags': ['configuration_employee_tag', 'Employee Tag'],
  'additional-info-fields': ['configuration_additional_info', 'Additional Info'],
  'disciplinary-action-types': ['configuration_disciplinary_action_type', 'Disciplinary Action Type'],
} as const;
export type ConfigListType = keyof typeof CONFIG_FEATURES;
/** e.g. configKey('shifts', 'edit') → 'employee.configuration_shift.edit' */
export const configKey = (type: ConfigListType, action: string) => `employee.${CONFIG_FEATURES[type][0]}.${action}`;

const { features, feature, keysOf } = moduleHelpers('employee');

// Rows of the role editor, in sidebar order (each tab is its own row).
feature('Dashboard', 'dashboard', 'Employee Dashboard (scope: all = company, team = your reports, own = personal)', ['view']);
feature('Employees', 'employee', 'Employees', ['view', 'create', 'edit', 'archive', 'delete', 'export']);
feature('Employees', 'note', 'Notes (profile tab)', ['view', 'create', 'delete']);
feature('Employees', 'document', 'Documents (profile tab)', ['view', 'create', 'delete']);
feature('Organization Chart', 'org_chart', 'Organization Chart', ['view']);
feature('Requests', 'shift_request', 'Shift Requests', ['view', 'create', 'edit', 'delete', 'approve', 'export']);
feature('Requests', 'work_type_request', 'Work Type Requests', ['view', 'create', 'edit', 'delete', 'approve', 'export']);
feature('Requests', 'document_request', 'Document Requests', ['view', 'create', 'edit', 'delete', 'approve', 'upload']);
feature('Work Schedules', 'shift_allocation', 'Shift Allocations', ['view', 'create', 'delete', 'approve']);
feature('Work Schedules', 'rotating_shift', 'Rotating Shift Assign', ['view', 'create', 'edit', 'delete']);
feature('Work Schedules', 'rotating_work_type', 'Rotating Work Type Assign', ['view', 'create', 'edit', 'delete']);
feature('Work Schedules', 'shift_roster', 'Shift Roster', ['view', 'edit', 'export']);
feature('Policies & Discipline', 'policy', 'Policies', ['view', 'create', 'edit', 'publish', 'delete']);
feature('Policies & Discipline', 'faq', 'FAQ (and Settings → FAQ Tags)', CRUD);
feature('Policies & Discipline', 'disciplinary_action', 'Disciplinary Actions', ['view', 'create', 'edit', 'delete', 'login_block']);
feature('Policies & Discipline', 'penalty', 'Penalty', CRUD);
for (const [featureKey, label] of Object.values(CONFIG_FEATURES)) feature('Configuration', featureKey, label, CRUD);

/** Typed keys used by routes and services, e.g. EMPLOYEE_KEYS.shiftRequest.approve → 'employee.shift_request.approve'. */
const EMPLOYEE_KEYS = {
  employee: {
    view: 'employee.employee.view', create: 'employee.employee.create', edit: 'employee.employee.edit',
    archive: 'employee.employee.archive', delete: 'employee.employee.delete', export: 'employee.employee.export',
  },
  dashboard: { view: 'employee.dashboard.view' },
  note: { view: 'employee.note.view', create: 'employee.note.create', delete: 'employee.note.delete' },
  document: { view: 'employee.document.view', create: 'employee.document.create', delete: 'employee.document.delete' },
  orgChart: { view: 'employee.org_chart.view' },
  policy: {
    view: 'employee.policy.view', create: 'employee.policy.create', edit: 'employee.policy.edit',
    publish: 'employee.policy.publish', delete: 'employee.policy.delete',
  },
  disciplinaryAction: {
    view: 'employee.disciplinary_action.view', create: 'employee.disciplinary_action.create', edit: 'employee.disciplinary_action.edit',
    delete: 'employee.disciplinary_action.delete', loginBlock: 'employee.disciplinary_action.login_block',
  },
  shiftRequest: {
    view: 'employee.shift_request.view', create: 'employee.shift_request.create', edit: 'employee.shift_request.edit',
    delete: 'employee.shift_request.delete', approve: 'employee.shift_request.approve', export: 'employee.shift_request.export',
  },
  workTypeRequest: {
    view: 'employee.work_type_request.view', create: 'employee.work_type_request.create', edit: 'employee.work_type_request.edit',
    delete: 'employee.work_type_request.delete', approve: 'employee.work_type_request.approve', export: 'employee.work_type_request.export',
  },
  rotatingShift: { view: 'employee.rotating_shift.view', create: 'employee.rotating_shift.create', edit: 'employee.rotating_shift.edit', delete: 'employee.rotating_shift.delete' },
  rotatingWorkType: {
    view: 'employee.rotating_work_type.view', create: 'employee.rotating_work_type.create', edit: 'employee.rotating_work_type.edit', delete: 'employee.rotating_work_type.delete',
  },
  shiftRoster: { view: 'employee.shift_roster.view', edit: 'employee.shift_roster.edit', export: 'employee.shift_roster.export' },
  documentRequest: {
    view: 'employee.document_request.view', create: 'employee.document_request.create', edit: 'employee.document_request.edit',
    delete: 'employee.document_request.delete', approve: 'employee.document_request.approve', upload: 'employee.document_request.upload',
  },
  faq: { view: 'employee.faq.view', create: 'employee.faq.create', edit: 'employee.faq.edit', delete: 'employee.faq.delete' },
} as const;

/** Every Configuration tab's feature name. */
const CONFIGURATION = Object.values(CONFIG_FEATURES).map(([featureKey]) => featureKey);

export const employeePermissions: ModuleDef<typeof EMPLOYEE_KEYS> = {
  key: 'employee',
  label: 'Employee',
  features,
  keys: EMPLOYEE_KEYS,
  defaultGrants: {
    // Every account: own profile, own requests, own schedule; policies, FAQ and the org chart for everyone.
    employee: {
      ...grant('own', [
        EMPLOYEE_KEYS.employee.view, EMPLOYEE_KEYS.document.view, EMPLOYEE_KEYS.dashboard.view,
        ...keysOf('shift_request', ['view', 'create', 'edit', 'delete']),
        ...keysOf('shift_allocation', ['view', 'create']),
        ...keysOf('work_type_request', ['view', 'create', 'edit', 'delete']),
        ...keysOf('document_request', ['view', 'upload']),
        ...keysOf('rotating_shift', ['view']), ...keysOf('rotating_work_type', ['view']), ...keysOf('shift_roster', ['view']),
        ...keysOf('disciplinary_action', ['view']), ...keysOf('penalty', ['view']),
      ]),
      ...grant('all', [EMPLOYEE_KEYS.orgChart.view, EMPLOYEE_KEYS.policy.view, EMPLOYEE_KEYS.faq.view]),
    },
    // The team: approves the team's requests, runs their schedules and disciplinary actions.
    reporting_manager: grant('direct_reports', [
      EMPLOYEE_KEYS.employee.view, EMPLOYEE_KEYS.dashboard.view,
      ...keysOf('shift_request', ['view', 'approve']),
      ...keysOf('shift_allocation', ['view', 'approve']),
      ...keysOf('work_type_request', ['view', 'approve']),
      ...keysOf('rotating_shift'), ...keysOf('rotating_work_type'), ...keysOf('shift_roster', ['view', 'edit']),
      ...keysOf('disciplinary_action'), ...keysOf('penalty', ['view']),
    ]),
    // HR staff: creates and edits employees, handles requests, documents and schedules; sees Configuration.
    hr_executive: grant('all', [
      EMPLOYEE_KEYS.dashboard.view, ...keysOf('employee', ['view', 'create', 'edit', 'export']),
      ...keysOf('note', ['view', 'create']), ...keysOf('document', ['view', 'create']),
      ...keysOf('shift_request', ['view', 'create', 'edit', 'approve', 'export']),
      ...keysOf('shift_allocation', ['view', 'create', 'approve']),
      ...keysOf('work_type_request', ['view', 'create', 'edit', 'approve', 'export']),
      ...keysOf('document_request', ['view', 'create', 'edit']),
      ...keysOf('rotating_shift', ['view', 'create', 'edit']),
      ...keysOf('rotating_work_type', ['view', 'create', 'edit']),
      ...keysOf('shift_roster', ['view', 'edit', 'export']),
      ...keysOf('policy', ['view', 'create', 'edit']), ...keysOf('faq'),
      ...keysOf('disciplinary_action'), ...keysOf('penalty', ['view', 'create']),
      ...CONFIGURATION.flatMap((featureKey) => keysOf(featureKey, ['view'])),
    ]),
    // Head of HR: everything in the module, including deletes and Configuration.
    hr_manager: grant('all', [
      ...keysOf('employee'), ...keysOf('note'), ...keysOf('document'),
      ...keysOf('shift_request'), ...keysOf('shift_allocation'), ...keysOf('work_type_request'),
      ...keysOf('document_request', ['view', 'create', 'edit', 'delete', 'approve']), ...keysOf('rotating_shift'), ...keysOf('rotating_work_type'),
      ...keysOf('shift_roster'), ...keysOf('policy'), ...keysOf('disciplinary_action'), ...keysOf('penalty'),
      ...CONFIGURATION.flatMap((featureKey) => keysOf(featureKey)),
    ]),
  },
};
