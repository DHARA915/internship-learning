import type { AssetDashboard } from '@/modules/assets';
import type { AttendanceDashboard } from '@/modules/attendance';
import type { EmployeeDashboard } from '@/modules/employee';
import type { LeaveDashboard } from '@/modules/leave';
import type { PayrollDashboard } from '@/modules/payroll';
import type { ProjectDashboard } from '@/modules/project';
import type { RecruitmentDashboard } from '@/modules/recruitment';

/** Which Main Dashboard the server built: everyone (company), the viewer's reports (team) or only the viewer (personal). */
export type MainDashboardView = 'company' | 'team' | 'personal';

export interface UpcomingBirthday { id: number; name: string; photo_url: string | null; department: string | null; date: string; days_left: number }
export interface AssetCategoryCount { name: string; count: number }

/** Every module's own Dashboard as that module's page shows it; null when the viewer may not open it. */
export interface MainDashboard {
  view: MainDashboardView;
  today: string;
  employee: EmployeeDashboard;
  attendance: AttendanceDashboard | null;
  leave: LeaveDashboard | null;
  assets: AssetDashboard | null;
  payroll: PayrollDashboard | null;
  recruitment: RecruitmentDashboard | null;
  project: ProjectDashboard | null;
  /** Null unless the viewer's role may see personal details. */
  birthdays: { total: number; rows: UpcomingBirthday[] } | null;
  /** Null unless the viewer may see the company's assets. */
  asset_categories: AssetCategoryCount[] | null;
}
