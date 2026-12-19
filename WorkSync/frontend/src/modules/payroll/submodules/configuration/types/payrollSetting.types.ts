/** Payroll → Configuration → Settings: company-wide payroll choices. */
export interface PayrollSettings { overtime_multiplier: number; employer_pf_percent: number; gratuity_percent: number; updated_at: string }
export interface PayrollSettingsBody { overtime_multiplier: number; employer_pf_percent: number; gratuity_percent: number }
