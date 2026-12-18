/** The single row of company-wide payroll settings. */
export interface PayrollSettings {
  /** Approved overtime hours are paid at the hourly rate times this (1 to 5). */
  overtime_multiplier: number;
  updated_at: string;
}
