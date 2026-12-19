/** The single row of company-wide payroll settings. */
export interface PayrollSettings {
  /** Approved overtime hours are paid at the hourly rate times this (1 to 5). */
  overtime_multiplier: number;
  /** The company's PF as a percent of basic, counted in a contract's CTC when its employer-contributions flag is on (0 to 100). */
  employer_pf_percent: number;
  /** Gratuity as a percent of basic, counted the same way (0 to 100). */
  gratuity_percent: number;
  updated_at: string;
}
