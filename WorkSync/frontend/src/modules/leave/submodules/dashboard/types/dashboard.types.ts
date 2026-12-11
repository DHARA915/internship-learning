/** One person on leave, in the dashboard's lists. */
export interface DashboardLeave { employee_name: string; badge_id: string | null; leave_type: string; start_date: string; end_date: string; days: number }

/** Leave → Dashboard: the numbers the API returns (my own leave, or my team's / everyone's). */
export interface LeaveDashboard {
  view: 'own' | 'team';
  today: string;
  headcount: number;
  on_leave_today: { count: number; people: DashboardLeave[] };
  upcoming: DashboardLeave[];
  starting_this_week: number;
  waiting_requests: number;
  year: { year: number; days_taken: number; by_type: { name: string; days: number }[]; by_month: { month: number; days: number }[] };
  balances: { leave_type: string; total_days: number; used_days: number; available_days: number }[];
  holidays: { name: string; start_date: string; end_date: string }[];
}
