/** Assign leave: the same days of one leave type to one or many employees. */
export interface AssignLeaveBody { employee_ids: number[]; leave_type_id: number; days: number; carryforward_days: number; assigned_date: string }
/** Change one balance, with a short reason for its history. */
export interface AdjustBalanceBody { assigned_days: number; carryforward_days: number; assigned_date: string; note: string | null }
