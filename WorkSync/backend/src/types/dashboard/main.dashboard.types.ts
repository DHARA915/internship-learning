import type { employeeDashboardService } from '../../services/employee/employee.dashboard.service.js';
import type { AssetDashboard } from '../asset/asset.types.js';
import type { DashboardData } from '../attendance/attendance.types.js';
import type { LeaveDashboard } from '../leave/leave.types.js';
import type { PayrollDashboard } from '../payroll/payroll.dashboard.types.js';
import type { ProjectDashboard } from '../project/project.types.js';
import type { RecruitmentDashboard } from '../recruitment/recruitment.types.js';

/** Everyone (company), the viewer's reports (team) or only the viewer (personal): the scope of the dashboard permission decides. */
export type MainDashboardView = 'company' | 'team' | 'personal';

export interface BirthdayRow { id: number; name: string; photo_url: string | null; department: string | null; month_day: string }
/** `date` is the next time the birthday comes round; the year of birth is never sent. */
export interface UpcomingBirthday { id: number; name: string; photo_url: string | null; department: string | null; date: string; days_left: number }

/** How many units the company owns in a category, whatever they are doing now. */
export interface AssetCategoryCount { name: string; count: number }

/** The main Dashboard: each module's own Dashboard as it is (null when the viewer may not open it), plus what no module shows. */
export interface MainDashboard {
  view: MainDashboardView;
  today: string;
  employee: Awaited<ReturnType<typeof employeeDashboardService.get>>;
  attendance: DashboardData | null;
  leave: LeaveDashboard | null;
  assets: AssetDashboard | null;
  payroll: PayrollDashboard | null;
  recruitment: RecruitmentDashboard | null;
  project: ProjectDashboard | null;
  /** Only for someone whose role may see personal details (a date of birth is one). */
  birthdays: { total: number; rows: UpcomingBirthday[] } | null;
  /** Only for someone who may view the company's assets. */
  asset_categories: AssetCategoryCount[] | null;
}
