import type { MainDashboard } from '@/modules/dashboard/types/mainDashboard.types';

const TODAY = '2026-12-22';
const leaveOf = (employee_name: string) => ({ employee_name, badge_id: employee_name, leave_type: 'Annual Leave', start_date: '2026-12-21', end_date: '2026-12-22', days: 2 });
const charts = {
  work_types: [{ name: 'Hybrid', value: 29 }], shifts: [], departments: [{ name: 'Engineering', value: 9 }], per_manager: [],
  turnover: { rate: 6.5, months: [{ month: '2026-12', label: 'Dec 26', hires: 1, leavers: 2 }], by_department: [] }, job_positions: { positions: [], rows: [] },
  position_headcount: { departments: ['Eng', 'HR'], rows: [{ position: 'QA', Eng: 1 }, { position: 'Developer', Eng: 4, HR: 1 }] as Record<string, string | number>[] },
};

/** What HR gets: every module, the whole company. */
export const company: MainDashboard = {
  view: 'company', today: TODAY,
  employee: {
    view: 'company', date: TODAY, expiring_documents: { total: 0, rows: [] }, total_employees: 29, charts, new_employees: { total: 1, rows: [{ id: 7, name: 'Nora New', photo_url: null, job_position: 'QA', department: 'Engineering', date_joining: '2026-12-10' }] },
    cards: [
      { key: 'document_requests', label: 'Document Requests', value: 9, hint: '', to: '/employee/requests?tab=document' },
      { key: 'shift_requests', label: 'Shift Requests', value: 3, hint: '', to: '/employee/requests?tab=shift-request' },
      { key: 'shift_allocations', label: 'Shift Allocation Requests', value: 2, hint: '', to: '/employee/requests?tab=shift-inbox' },
    ],
  },
  attendance: {
    view: 'team', today: { date: TODAY, headcount: 28, present: 20, late: 3, running: 10, not_checked_in: 5, on_leave: 4, my_leave: null, late_people: [] },
    month: { from: '2026-12-01', to: TODAY, days: 300, worked_minutes: 9000, late_days: 4, early_out_days: 0, short_days: 0, approved_overtime_minutes: 0, full_days: 0, half_days: 0, absent_days: 0 },
    trend: [{ date: '2026-12-09', present: 27, late: 3, worked_minutes: 600 }, { date: TODAY, present: 20, late: 3, worked_minutes: 455 }], pending: { attendance_requests: 14, overtime_requests: 0, to_validate: 1 },
  },
  leave: {
    view: 'team', today: TODAY, headcount: 28, on_leave_today: { count: 1, people: [leaveOf('Priya Raman')] }, upcoming: [leaveOf('Hannah Kim')], starting_this_week: 1, waiting_requests: 16,
    year: { year: 2026, days_taken: 281, by_type: [{ name: 'Annual Leave', days: 281 }], by_month: [{ month: 12, days: 23 }] }, balances: [], holidays: [{ name: 'Christmas Day', start_date: '2026-12-25', end_date: '2026-12-25' }],
  },
  assets: {
    view: 'team', today: TODAY, headcount: 28, holding: { units: 3, people: 2 }, requests: { requested: 2, approved: 0, rejected: 0 }, pending_returns: 1, waiting_requests: 2, year: { year: 2026, handovers: 3, by_month: [{ month: 12, count: 3 }] },
    by_category: [{ name: 'Laptop', count: 3 }], held: [], recent_returns: [], stock: { total: 45, available: 34, allocated: 3, damaged: 7, lost: 1 },
  },
  payroll: {
    view: 'company', today: TODAY, own: null,
    company: {
      month: '2026-11', totals: { payslips: 29, gross: 105_000, deductions: 45_718, net: 59_282.4 }, by_status: { draft: 0, confirmed: 0, paid: 29 }, to_generate: { count: 0, people: [] },
      year: { year: 2026, by_month: [{ month: 11, gross: 105_000, net: 59_282.4 }] }, by_department: [{ name: 'Engineering', count: 9, net: 14_552 }], contracts: { active: 29, draft: 0, ending_soon: [] },
    },
  },
  recruitment: {
    today: TODAY, open_jobs: { open: 3, draft: 0, closed: 0, published: 3 }, applications: { total: 53, this_month: 53 }, hires: { total: 7, this_month: 1 }, funnel: [{ stage_type: 'hired', count: 7 }, { stage_type: 'initial', count: 15 }],
    interviews_upcoming: 1, year: { year: 2026, applications_by_month: [{ month: 12, count: 53 }] }, upcoming_interviews: [{ id: 1, candidate_name: 'Cara Candidate', recruitment_title: 'QA Drive', scheduled_at: '2026-12-23T10:00:00Z', mode: 'video' }], recent_hires: [],
  },
  project: {
    view: 'all', today: TODAY, projects: { active: 4, total: 10 }, tasks: { total: 59, done: 9 }, overdue_tasks: 1, hours_logged: { this_month: 120, total: 190 }, task_status: [{ status: 'todo', count: 29 }],
    year: { year: 2026, hours_by_month: [{ month: 12, hours: 120 }] }, upcoming_milestones: [{ id: 1, title: 'Beta release', project_title: 'Website', due_date: '2027-01-10' }], overdue_task_list: [{ id: 1, title: 'Write data dictionary', project_title: 'Warehouse', due_date: '2026-12-07' }],
  },
  birthdays: { total: 1, rows: [{ id: 3, name: 'Fatima Khan', photo_url: null, department: 'Sales', date: '2026-12-24', days_left: 2 }] },
  asset_categories: [{ name: 'Laptop', count: 15 }, { name: 'Monitor', count: 8 }],
};

/** What a reporting manager gets: the team, their own pay, no birthdays (personal details), no stock, no recruitment. */
export const team: MainDashboard = {
  ...company, view: 'team', employee: { ...company.employee, view: 'team', total_employees: 8 },
  assets: { ...company.assets!, waiting_requests: null, pending_returns: null, stock: null, held: [{ employee_name: 'Hannah Kim', badge_id: 'E9', asset_name: 'Dell Latitude', serial_no: 'LAP-001', assigned_at: '2026-12-19' }] },
  payroll: { view: 'own', today: TODAY, company: null, own: {
    latest: { id: 5, period_start: '2026-11-01', gross: 2500, deductions: 283, net: 2217, status: 'paid' }, recent: [{ id: 5, period_start: '2026-11-01', gross: 2500, deductions: 283, net: 2217, status: 'paid' }],
    year: { year: 2026, payslips: 1, gross: 2500, deductions: 283, net: 2217, by_month: [{ month: 11, gross: 2500, net: 2217 }] }, contract: null,
  } },
  project: { ...company.project!, view: 'team' }, recruitment: null, birthdays: null, asset_categories: null,
};

/** What an employee gets: only their own numbers. */
export const personal: MainDashboard = {
  ...team, view: 'personal',
  employee: { view: 'personal', date: TODAY, expiring_documents: { total: 0, rows: [] }, cards: company.employee.cards, me: { week: [{ date: TODAY, shift_name: 'Night Shift', off: false, source: 'regular', start_time: '22:00', end_time: '06:00' }, { date: '2026-12-23', shift_name: null, off: true, source: 'regular', start_time: null, end_time: null }], shift_rotation: null, work_type_rotation: null } },
  attendance: { ...company.attendance!, view: 'own', month: { ...company.attendance!.month, worked_minutes: 6240, late_days: 1 }, pending: { attendance_requests: 0, overtime_requests: 1, to_validate: 0 } },
  leave: { ...company.leave!, view: 'own', waiting_requests: 2, balances: [{ leave_type: 'Annual Leave', total_days: 23, used_days: 11, available_days: 12 }, { leave_type: 'Sick Leave', total_days: 9, used_days: 5, available_days: 4 }], year: { ...company.leave!.year, days_taken: 16 } },
  assets: { ...team.assets!, view: 'own', holding: { units: 1, people: 1 }, waiting_requests: 1 },
  project: { ...company.project!, view: 'own', tasks: { total: 12, done: 2 }, overdue_tasks: 8 },
};
