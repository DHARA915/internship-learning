export interface CompanyLeave { id: number; weekday: number; week_of_month: number | null; company_id: number | null; company_name: string | null }
export type CompanyLeaveBody = Pick<CompanyLeave, 'weekday' | 'week_of_month' | 'company_id'>;
