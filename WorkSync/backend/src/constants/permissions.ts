/**
 * Access-control catalog: the single source of truth for permission keys, scopes and the default roles.
 * Keys are `module.feature.action`. The seeder copies this catalog into the `permissions` table;
 * code always checks permission keys, never role names.
 */

/** How far a permission reaches. Ordered narrowest → widest ("wider scope wins" when roles overlap). */
export const SCOPES = ['own', 'direct_reports', 'all_reports', 'department', 'company', 'all'] as const;
export type Scope = (typeof SCOPES)[number];
export const scopeRank = (scope: Scope) => SCOPES.indexOf(scope);
export const widerScope = (first: Scope, second: Scope): Scope => (scopeRank(first) >= scopeRank(second) ? first : second);

/** Groups of employee fields that roles can hide, view or edit. Public + Work fields follow record access. */
export const FIELD_GROUPS = ['personal', 'sensitive'] as const;
export type FieldGroup = (typeof FIELD_GROUPS)[number];
export const FIELD_ACCESS = ['hidden', 'view', 'edit'] as const;
export type FieldAccess = (typeof FIELD_ACCESS)[number];

/** Roles the system gives automatically (never assigned by hand). */
export const AUTO_RULES = ['all_users', 'has_direct_reports'] as const;
export type AutoRule = (typeof AUTO_RULES)[number];

interface FeatureDef {
  module: string;
  /** Sidebar submodule (or Settings group) the feature belongs to; the role editor groups rows by it. */
  submodule: string;
  feature: string;
  /** Row label: the page or tab name. */
  label: string;
  actions: string[];
}

const CRUD = ['view', 'create', 'edit', 'delete'];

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

/** Settings → Organization: one feature per page (key: `settings.<page>.<action>`), by list type. */
export const ORG_FEATURES = {
  companies: ['company', 'Companies'],
  departments: ['department', 'Departments'],
  'job-positions': ['job_position', 'Job Positions'],
  'job-roles': ['job_role', 'Job Roles'],
} as const;
export type OrgListType = keyof typeof ORG_FEATURES;
/** e.g. orgKey('departments', 'create') → 'settings.department.create' */
export const orgKey = (type: OrgListType, action: string) => `settings.${ORG_FEATURES[type][0]}.${action}`;

/** Every feature and its actions, grouped by module and submodule as in the sidebar (each tab is its own row). */
export const FEATURES: FeatureDef[] = [
  { module: 'employee', submodule: 'Dashboard', feature: 'dashboard', label: 'Employee Dashboard (scope: all = company, team = your reports, own = personal)', actions: ['view'] },
  { module: 'employee', submodule: 'Employees', feature: 'employee', label: 'Employees', actions: ['view', 'create', 'edit', 'archive', 'delete', 'export'] },
  { module: 'employee', submodule: 'Employees', feature: 'note', label: 'Notes (profile tab)', actions: ['view', 'create', 'delete'] },
  { module: 'employee', submodule: 'Employees', feature: 'document', label: 'Documents (profile tab)', actions: ['view', 'create', 'delete'] },
  { module: 'employee', submodule: 'Organization Chart', feature: 'org_chart', label: 'Organization Chart', actions: ['view'] },
  { module: 'employee', submodule: 'Requests', feature: 'shift_request', label: 'Shift Requests', actions: ['view', 'create', 'edit', 'delete', 'approve', 'export'] },
  { module: 'employee', submodule: 'Requests', feature: 'work_type_request', label: 'Work Type Requests', actions: ['view', 'create', 'edit', 'delete', 'approve', 'export'] },
  { module: 'employee', submodule: 'Requests', feature: 'document_request', label: 'Document Requests', actions: ['view', 'create', 'edit', 'delete', 'approve', 'upload'] },
  { module: 'employee', submodule: 'Work Schedules', feature: 'shift_allocation', label: 'Shift Allocations', actions: ['view', 'create', 'delete', 'approve'] },
  { module: 'employee', submodule: 'Work Schedules', feature: 'rotating_shift', label: 'Rotating Shift Assign', actions: ['view', 'create', 'edit', 'delete'] },
  { module: 'employee', submodule: 'Work Schedules', feature: 'rotating_work_type', label: 'Rotating Work Type Assign', actions: ['view', 'create', 'edit', 'delete'] },
  { module: 'employee', submodule: 'Work Schedules', feature: 'shift_roster', label: 'Shift Roster', actions: ['view', 'edit', 'export'] },
  { module: 'employee', submodule: 'Policies & Discipline', feature: 'policy', label: 'Policies', actions: ['view', 'create', 'edit', 'publish', 'delete'] },
  { module: 'employee', submodule: 'Policies & Discipline', feature: 'faq', label: 'FAQ (and Settings → FAQ Tags)', actions: CRUD },
  { module: 'employee', submodule: 'Policies & Discipline', feature: 'disciplinary_action', label: 'Disciplinary Actions', actions: ['view', 'create', 'edit', 'delete', 'login_block'] },
  { module: 'employee', submodule: 'Policies & Discipline', feature: 'penalty', label: 'Penalty', actions: CRUD },
  ...Object.values(CONFIG_FEATURES).map(([feature, label]) => ({ module: 'employee', submodule: 'Configuration', feature, label, actions: CRUD })),
  { module: 'payroll', submodule: 'Contracts', feature: 'contract', label: 'Contracts', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  ...Object.values(ORG_FEATURES).map(([feature, label]) => ({ module: 'settings', submodule: 'Organization', feature, label, actions: CRUD })),
  { module: 'access', submodule: 'Users & Access', feature: 'account', label: 'Users & logins', actions: ['view', 'create', 'edit'] },
  { module: 'access', submodule: 'Users & Access', feature: 'role', label: 'Roles & permissions', actions: ['view', 'edit'] },
  { module: 'access', submodule: 'Users & Access', feature: 'audit', label: 'Audit log', actions: ['view'] },
];

export interface PermissionDef { key: string; module: string; feature: string; action: string; label: string }

export const PERMISSIONS: PermissionDef[] = FEATURES.flatMap((feature) =>
  feature.actions.map((action) => ({ key: `${feature.module}.${feature.feature}.${action}`, module: feature.module, feature: feature.feature, action, label: feature.label })));

/** Typed keys used by routes, e.g. P.employee.view → 'employee.employee.view'. */
export const PERMISSION_KEYS = {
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
  contract: {
    view: 'payroll.contract.view', create: 'payroll.contract.create', edit: 'payroll.contract.edit',
    delete: 'payroll.contract.delete', export: 'payroll.contract.export',
  },
  account: { view: 'access.account.view', create: 'access.account.create', edit: 'access.account.edit' },
  role: { view: 'access.role.view', edit: 'access.role.edit' },
  audit: { view: 'access.audit.view' },
} as const;

// ---------------------------------------------------------------- default roles

type Grants = Record<string, Scope>;
const grant = (scope: Scope, keys: string[]): Grants => Object.fromEntries(keys.map((currentKeys) => [currentKeys, scope]));
const all = (feature: string, actions?: string[]) => {
  const featureDef = FEATURES.find((currentFeature) => `${currentFeature.module}.${currentFeature.feature}` === feature)!;
  return (actions ?? featureDef.actions).map((action) => `${feature}.${action}`);
};

/** Every Configuration tab and Organization page (`module.feature`). */
const CONFIG_AND_ORG = [
  ...Object.values(CONFIG_FEATURES).map(([featureKey]) => `employee.${featureKey}`),
  ...Object.values(ORG_FEATURES).map(([featureKey]) => `settings.${featureKey}`),
];

export interface RoleDef {
  key: string;
  name: string;
  description: string;
  parent?: string;
  autoRule?: AutoRule;
  grantsAll?: boolean;
  grants: Grants;
  fields: Record<FieldGroup, FieldAccess>;
}

/** The five system roles. A role holds only what it adds to its parent. */
export const SYSTEM_ROLES: RoleDef[] = [
  {
    key: 'super_admin', name: 'Super Admin', grantsAll: true,
    description: 'Every permission on every record, including roles and login accounts.',
    grants: {}, fields: { personal: 'edit', sensitive: 'edit' },
  },
  {
    key: 'employee', name: 'Employee', autoRule: 'all_users',
    description: 'Every account. Own profile, own requests, own schedule, policies and FAQ.',
    grants: {
      ...grant('own', [
        PERMISSION_KEYS.employee.view, PERMISSION_KEYS.document.view, PERMISSION_KEYS.contract.view, PERMISSION_KEYS.dashboard.view,
        'employee.shift_request.view', 'employee.shift_request.create', 'employee.shift_request.edit', 'employee.shift_request.delete',
        'employee.shift_allocation.view', 'employee.shift_allocation.create',
        'employee.work_type_request.view', 'employee.work_type_request.create', 'employee.work_type_request.edit', 'employee.work_type_request.delete',
        'employee.document_request.view', 'employee.document_request.upload',
        'employee.rotating_shift.view', 'employee.rotating_work_type.view', 'employee.shift_roster.view',
        'employee.disciplinary_action.view', 'employee.penalty.view',
      ]),
      ...grant('all', [PERMISSION_KEYS.orgChart.view, 'employee.policy.view', 'employee.faq.view']),
    },
    fields: { personal: 'hidden', sensitive: 'hidden' },
  },
  {
    key: 'reporting_manager', name: 'Reporting Manager', parent: 'employee', autoRule: 'has_direct_reports',
    description: 'Anyone with direct reports. Sees the team, approves the team’s requests and handles the team’s disciplinary actions.',
    grants: grant('direct_reports', [
      PERMISSION_KEYS.employee.view, PERMISSION_KEYS.dashboard.view,
      'employee.shift_request.view', 'employee.shift_request.approve',
      'employee.shift_allocation.view', 'employee.shift_allocation.approve',
      'employee.work_type_request.view', 'employee.work_type_request.approve',
      ...all('employee.rotating_shift'), ...all('employee.rotating_work_type'), 'employee.shift_roster.view', 'employee.shift_roster.edit',
      ...all('employee.disciplinary_action'), 'employee.penalty.view',
    ]),
    fields: { personal: 'hidden', sensitive: 'hidden' },
  },
  {
    key: 'hr_executive', name: 'HR Executive', parent: 'employee',
    description: 'HR staff. Creates and edits employees, handles requests, documents and schedules.',
    grants: {
      ...grant('all', [
        PERMISSION_KEYS.dashboard.view, ...all('employee.employee', ['view', 'create', 'edit', 'export']),
        ...all('employee.note', ['view', 'create']), ...all('employee.document', ['view', 'create']),
        ...all('employee.shift_request', ['view', 'create', 'edit', 'approve', 'export']),
        ...all('employee.shift_allocation', ['view', 'create', 'approve']),
        ...all('employee.work_type_request', ['view', 'create', 'edit', 'approve', 'export']),
        ...all('employee.document_request', ['view', 'create', 'edit']),
        ...all('employee.rotating_shift', ['view', 'create', 'edit']),
        ...all('employee.rotating_work_type', ['view', 'create', 'edit']),
        ...all('employee.shift_roster', ['view', 'edit', 'export']),
        ...all('employee.policy', ['view', 'create', 'edit']), ...all('employee.faq'),
        ...all('employee.disciplinary_action'), ...all('employee.penalty', ['view', 'create']),
        ...CONFIG_AND_ORG.map((field) => `${field}.view`),
        ...all('payroll.contract', ['view', 'create', 'edit', 'export']),
        PERMISSION_KEYS.account.view, PERMISSION_KEYS.account.create, PERMISSION_KEYS.account.edit,
      ]),
    },
    fields: { personal: 'edit', sensitive: 'edit' },
  },
  {
    key: 'hr_manager', name: 'HR Manager', parent: 'hr_executive',
    description: 'Head of HR. Everything in HR, including deletes, Configuration and roles.',
    grants: grant('all', [
      ...all('employee.employee'), ...all('employee.note'), ...all('employee.document'),
      ...all('employee.shift_request'), ...all('employee.shift_allocation'), ...all('employee.work_type_request'),
      ...all('employee.document_request', ['view', 'create', 'edit', 'delete', 'approve']), ...all('employee.rotating_shift'), ...all('employee.rotating_work_type'),
      ...all('employee.shift_roster'), ...all('employee.policy'), ...all('employee.disciplinary_action'), ...all('employee.penalty'),
      ...CONFIG_AND_ORG.flatMap((field) => all(field)), ...all('payroll.contract'),
      PERMISSION_KEYS.role.view, PERMISSION_KEYS.role.edit, PERMISSION_KEYS.audit.view,
    ]),
    fields: { personal: 'edit', sensitive: 'edit' },
  },
];
