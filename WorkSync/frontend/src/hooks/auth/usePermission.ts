import { useCallback, useMemo } from 'react';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import type { FieldAccess, FieldGroup, Scope } from '@/modules/auth';

/** view / create / edit / delete keys of one feature. */
const crud = <K extends string>(feature: K) => ({
  view: `${feature}.view`, create: `${feature}.create`, edit: `${feature}.edit`, delete: `${feature}.delete`,
}) as const;

/** Employee → Configuration: one feature per tab (keyed by the tab / API list type). */
const CONFIG_TAB = {
  shifts: crud('employee.configuration_shift'),
  'shift-schedules': crud('employee.configuration_shift_schedule'),
  'rotating-shifts': crud('employee.configuration_rotating_shift'),
  'work-types': crud('employee.configuration_work_type'),
  'rotating-work-types': crud('employee.configuration_rotating_work_type'),
  'employee-types': crud('employee.configuration_employee_type'),
  'employee-tags': crud('employee.configuration_employee_tag'),
  'additional-info-fields': crud('employee.configuration_additional_info'),
  'disciplinary-action-types': crud('employee.configuration_disciplinary_action_type'),
};

/** Settings → Organization: one feature per page. */
const ORG_PAGE = {
  companies: crud('settings.company'),
  departments: crud('settings.department'),
  'job-positions': crud('settings.job_position'),
  'job-roles': crud('settings.job_role'),
};

/** Permission keys the UI checks, e.g. PERMISSIONS.employee.create (every key must exist in the backend permission registry, backend/src/permissions; a backend test checks this). */
export const PERMISSIONS = {
  employee: {
    view: 'employee.employee.view', create: 'employee.employee.create', edit: 'employee.employee.edit',
    archive: 'employee.employee.archive', delete: 'employee.employee.delete', export: 'employee.employee.export',
  },
  dashboard: { view: 'employee.dashboard.view' },
  note: { view: 'employee.note.view', create: 'employee.note.create', delete: 'employee.note.delete' },
  document: { view: 'employee.document.view', create: 'employee.document.create', delete: 'employee.document.delete' },
  orgChart: { view: 'employee.org_chart.view' },
  /** Per tab, e.g. PERMISSIONS.configTab['work-types'].create */
  configTab: CONFIG_TAB,
  /** Any Configuration tab opens the page. */
  configurationAny: Object.values(CONFIG_TAB).map((value) => value.view),
  policy: {
    view: 'employee.policy.view', create: 'employee.policy.create', edit: 'employee.policy.edit',
    publish: 'employee.policy.publish', delete: 'employee.policy.delete',
  },
  faq: { view: 'employee.faq.view', create: 'employee.faq.create', edit: 'employee.faq.edit', delete: 'employee.faq.delete' },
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
  /** Leave (mirrors the backend registry; a backend test checks every key exists). */
  myLeaveRequest: { view: 'leave.my_leave_request.view', create: 'leave.my_leave_request.create', edit: 'leave.my_leave_request.edit', delete: 'leave.my_leave_request.delete' },
  leaveDashboard: { view: 'leave.dashboard.view' },
  leaveCalendar: { view: 'leave.calendar.view' },
  leaveRequest: { view: 'leave.leave_request.view', approve: 'leave.leave_request.approve', edit: 'leave.leave_request.edit' },
  leaveBalance: { view: 'leave.leave_balance.view' },
  assignedLeave: { view: 'leave.assigned_leave.view', create: 'leave.assigned_leave.create', edit: 'leave.assigned_leave.edit', delete: 'leave.assigned_leave.delete' },
  leaveType: { view: 'leave.leave_type.view', create: 'leave.leave_type.create', edit: 'leave.leave_type.edit', delete: 'leave.leave_type.delete' },
  holiday: { view: 'leave.holiday.view', create: 'leave.holiday.create', edit: 'leave.holiday.edit', delete: 'leave.holiday.delete' },
  companyLeave: { view: 'leave.company_leave.view', create: 'leave.company_leave.create', edit: 'leave.company_leave.edit', delete: 'leave.company_leave.delete' },
  restrictedPeriod: { view: 'leave.restricted_period.view', create: 'leave.restricted_period.create', edit: 'leave.restricted_period.edit', delete: 'leave.restricted_period.delete' },
  /** Assets (mirrors the backend registry; a backend test checks every key exists). */
  asset: { view: 'asset.asset.view', create: 'asset.asset.create', edit: 'asset.asset.edit', delete: 'asset.asset.delete' },
  myAsset: { view: 'asset.my_asset.view', create: 'asset.my_asset.create', edit: 'asset.my_asset.edit', delete: 'asset.my_asset.delete' },
  assetRequest: { view: 'asset.asset_request.view', approve: 'asset.asset_request.approve' },
  returnRequest: { view: 'asset.return_request.view', approve: 'asset.return_request.approve' },
  assetDashboard: { view: 'asset.dashboard.view' },
  assetHistory: { view: 'asset.asset_history.view' },
  assetBatch: { view: 'asset.asset_batch.view', create: 'asset.asset_batch.create', edit: 'asset.asset_batch.edit', delete: 'asset.asset_batch.delete' },
  // Claims
  myExpenseClaim: { view: 'expense.my_claim.view', create: 'expense.my_claim.create', edit: 'expense.my_claim.edit', delete: 'expense.my_claim.delete' },
  expenseApproval: { view: 'expense.approval.view', approve: 'expense.approval.approve' },
  expensePayment: { view: 'expense.payment.view', approve: 'expense.payment.approve' },
  expenseCategory: { view: 'expense.category.view', create: 'expense.category.create', edit: 'expense.category.edit', delete: 'expense.category.delete' },
  assetCategory: { view: 'asset.asset_category.view', create: 'asset.asset_category.create', edit: 'asset.asset_category.edit', delete: 'asset.asset_category.delete' },
  /** Attendance (mirrors the backend registry; a backend test checks every key exists). */
  attendanceClock: { use: 'attendance.clock.use' },
  attendanceActivity: { view: 'attendance.activity.view' },
  attendanceDashboard: { view: 'attendance.dashboard.view' },
  attendanceCalendar: { view: 'attendance.calendar.view' },
  myAttendance: { view: 'attendance.my_attendance.view' },
  attendance: {
    view: 'attendance.attendance.view', create: 'attendance.attendance.create', edit: 'attendance.attendance.edit', delete: 'attendance.attendance.delete',
    validate: 'attendance.attendance.validate', approveOvertime: 'attendance.attendance.approve_ot', export: 'attendance.attendance.export',
  },
  attendanceRequest: {
    view: 'attendance.request.view', create: 'attendance.request.create', edit: 'attendance.request.edit', delete: 'attendance.request.delete', approve: 'attendance.request.approve',
  },
  contract: {
    view: 'payroll.contract.view', create: 'payroll.contract.create', edit: 'payroll.contract.edit',
    delete: 'payroll.contract.delete', export: 'payroll.contract.export',
  },
  payslip: { view: 'payroll.payslip.view', create: 'payroll.payslip.create', approve: 'payroll.payslip.approve', delete: 'payroll.payslip.delete', export: 'payroll.payslip.export' },
  payrollSetting: { view: 'payroll.payroll_setting.view', edit: 'payroll.payroll_setting.edit' },
  payrollDashboard: { view: 'payroll.dashboard.view' },
  salaryStructure: { view: 'payroll.salary_structure.view', create: 'payroll.salary_structure.create', edit: 'payroll.salary_structure.edit', delete: 'payroll.salary_structure.delete' },
  salaryComponent: { view: 'payroll.salary_component.view', create: 'payroll.salary_component.create', edit: 'payroll.salary_component.edit', delete: 'payroll.salary_component.delete' },
  /** Recruitment (mirrors the backend registry; a backend test checks every key exists). */
  recruitmentDashboard: { view: 'recruitment.dashboard.view' },
  recruitmentPipeline: { view: 'recruitment.pipeline.view', edit: 'recruitment.pipeline.edit', approve: 'recruitment.pipeline.approve' },
  candidate: { view: 'recruitment.candidate.view', create: 'recruitment.candidate.create', edit: 'recruitment.candidate.edit', delete: 'recruitment.candidate.delete', export: 'recruitment.candidate.export' },
  interview: { view: 'recruitment.interview.view', create: 'recruitment.interview.create', edit: 'recruitment.interview.edit', delete: 'recruitment.interview.delete' },
  openRecruitment: { view: 'recruitment.open_recruitment.view', edit: 'recruitment.open_recruitment.edit', delete: 'recruitment.open_recruitment.delete' },
  openJob: { view: 'recruitment.open_job.view', create: 'recruitment.open_job.create', edit: 'recruitment.open_job.edit', delete: 'recruitment.open_job.delete', publish: 'recruitment.open_job.publish' },
  recruitment: { view: 'recruitment.recruitment.view', create: 'recruitment.recruitment.create', edit: 'recruitment.recruitment.edit', delete: 'recruitment.recruitment.delete', manage: 'recruitment.recruitment.manage' },
  skillZone: { view: 'recruitment.skill_zone.view', create: 'recruitment.skill_zone.create', edit: 'recruitment.skill_zone.edit', delete: 'recruitment.skill_zone.delete' },
  recruitmentConfig: { view: 'recruitment.recruitment_config.view', create: 'recruitment.recruitment_config.create', edit: 'recruitment.recruitment_config.edit', delete: 'recruitment.recruitment_config.delete' },
  /** Project (mirrors the backend registry; a backend test checks every key exists). */
  projectDashboard: { view: 'project.dashboard.view' },
  project: { view: 'project.project.view', create: 'project.project.create', edit: 'project.project.edit', delete: 'project.project.delete' },
  task: { view: 'project.task.view', create: 'project.task.create', edit: 'project.task.edit', delete: 'project.task.delete' },
  milestone: { view: 'project.milestone.view', create: 'project.milestone.create', edit: 'project.milestone.edit', delete: 'project.milestone.delete' },
  timesheet: { view: 'project.timesheet.view', create: 'project.timesheet.create', edit: 'project.timesheet.edit', delete: 'project.timesheet.delete' },
  /** Per page, e.g. PERMISSIONS.orgPage.departments.view */
  orgPage: ORG_PAGE,
  account: { view: 'access.account.view', create: 'access.account.create', edit: 'access.account.edit' },
  role: { view: 'access.role.view', edit: 'access.role.edit' },
} as const;

/** A permission requirement: one key, or any of several keys. */
export type PermissionReq = string | readonly string[];

/**
 * What the signed-in user may do. Hides UI only; the server checks every request.
 *  can(key)        → permission granted (any scope)
 *  scopeOf(key)    → 'own' | 'direct_reports' | … | 'all' | null
 *  isSelf(empId)   → the record is the user's own
 *  reaches(key, empId) → granted for that employee as far as the UI can tell ('own' only on your own record)
 *  fieldAccess(id) → hidden / view / edit per field group on that employee
 */
export function usePermission() {
  const { data } = useCurrentUser();
  const access = data?.access;
  const employeeId = data?.user.employeeId ?? null;

  const scopeOf = useCallback((key: string): Scope | null => (access?.all ? 'all' : (access?.permissions[key] ?? null)), [access]);
  const can = useCallback((req: PermissionReq) => (typeof req === 'string' ? [req] : req).some((key) => scopeOf(key) !== null), [scopeOf]);
  const isSelf = useCallback((id: number | null | undefined) => employeeId !== null && id === employeeId, [employeeId]);
  const reaches = useCallback((key: string, id: number | null | undefined) => {
    const scope = scopeOf(key);
    return scope !== null && (scope !== 'own' || isSelf(id));
  }, [scopeOf, isSelf]);

  return useMemo(() => ({
    can, scopeOf, isSelf, reaches, employeeId,
    isSuperAdmin: !!access?.all,
    roles: access?.roles ?? [],
    fields: (access?.fields ?? { personal: 'hidden', sensitive: 'hidden' }) as Record<FieldGroup, FieldAccess>,
  }), [can, scopeOf, isSelf, reaches, employeeId, access]);
}
