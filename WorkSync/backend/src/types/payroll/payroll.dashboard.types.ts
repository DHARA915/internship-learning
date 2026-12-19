/** Payroll → Dashboard: the numbers behind the cards, charts and lists. */
export interface DashboardPayslip { id: number; period_start: string; gross: number; deductions: number; net: number; status: 'draft' | 'confirmed' | 'paid' }
export interface DashboardMonth { month: number; gross: number; net: number }

/** My own pay: only confirmed and paid payslips, the way an employee sees them. */
export interface OwnPayroll {
  latest: DashboardPayslip | null;
  year: { year: number; payslips: number; gross: number; deductions: number; net: number; by_month: DashboardMonth[] };
  recent: DashboardPayslip[];
  contract: { id: number; name: string; status: string; wage_type: 'monthly' | 'hourly'; start_date: string; end_date: string | null; annual_basic: number | null; hourly_wage: number | null } | null;
}

export interface CompanyPayroll {
  /** The finished month the numbers are for (YYYY-MM). */
  month: string;
  totals: { payslips: number; gross: number; deductions: number; net: number };
  by_status: { draft: number; confirmed: number; paid: number };
  /** People who can be paid for the month and have no payslip yet. */
  to_generate: { count: number; people: { id: number; name: string; badge_id: string | null }[] };
  year: { year: number; by_month: DashboardMonth[] };
  by_department: { name: string; count: number; net: number }[];
  /** Only for someone who may view contracts. */
  contracts: { active: number; draft: number; ending_soon: { id: number; name: string; employee_name: string; badge_id: string | null; end_date: string }[] } | null;
}

export interface PayrollDashboard {
  view: 'own' | 'company';
  today: string;
  own: OwnPayroll | null;
  company: CompanyPayroll | null;
}
