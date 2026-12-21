import type { RotationAssign } from '../../work-schedules/types/rotationAssign.types';
import type { RosterSource } from '../../work-schedules/types/shiftRoster.types';

/** Which dashboard the server built: everyone (company), the viewer's reports (team) or only the viewer (personal). */
export type DashboardView = 'company' | 'team' | 'personal';

export interface DashboardCard { key: string; label: string; value: number; hint: string; to: string }
/** One headline number from another module's own Dashboard (Attendance, Leave, Assets, Payroll, Recruitment, Project). */
export interface ModuleCard { key: string; label: string; value: string; hint: string; to: string }
export interface Slice { name: string; value: number }
export interface DashboardPerson { id: number; name: string; photo_url: string | null; job_position: string | null; department: string | null; date_joining: string }
export interface ExpiringDocument { id: number; title: string; employee_id: number; employee_name: string; photo_url: string | null; expiry_date: string; days_left: number }

export interface TurnoverMonth { month: string; label: string; hires: number; leavers: number }
export interface DashboardCharts {
  work_types: Slice[];
  shifts: Slice[];
  departments: Slice[];
  per_manager: Slice[];
  turnover: { rate: number; months: TurnoverMonth[]; by_department: { department: string; hires: number; leavers: number }[] };
  job_positions: { positions: string[]; rows: Record<string, string | number>[] };
  /** Headcount per job position, stacked by department. */
  position_headcount: { departments: string[]; rows: Record<string, string | number>[] };
}

export interface DashboardWeekDay { date: string; shift_name: string | null; off: boolean; source: RosterSource; start_time: string | null; end_time: string | null }

export interface EmployeeDashboard {
  view: DashboardView;
  date: string;
  cards: DashboardCard[];
  /** One headline card per other module the viewer may open (Attendance, Leave, Assets, Payroll, Recruitment, Project). */
  modules: ModuleCard[];
  expiring_documents: { total: number; rows: ExpiringDocument[] };
  /** Company and team views. */
  total_employees?: number;
  charts?: DashboardCharts;
  new_employees?: { total: number; rows: DashboardPerson[] };
  /** Personal view. */
  me?: { week: DashboardWeekDay[]; shift_rotation: RotationAssign | null; work_type_rotation: RotationAssign | null };
}
