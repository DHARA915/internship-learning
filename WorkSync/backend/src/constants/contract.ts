/** Contract option lists (Horilla payroll → contract). Stored values on the left; the frontend shows the labels. */
export const CONTRACT_STATUSES = ['draft', 'active', 'expired', 'terminated'] as const;

/** A contract that has ended: Expired or Terminated. It is history (payslips were made from it), so it is final: no edit, no new status, no document change. */
export const ENDED_STATUSES = ['expired', 'terminated'] as const;
export const isEnded = (status: string) => (ENDED_STATUSES as readonly string[]).includes(status);

const LABEL: Record<string, string> = { draft: 'Draft', active: 'Active', expired: 'Expired', terminated: 'Terminated' };
export const statusLabel = (status: string) => LABEL[status] ?? status;

/** Why an ended contract cannot be changed, and what to do instead. */
export const lockedMessage = (name: string, status: string) =>
  `"${name}" is ${statusLabel(status)}, so it can't be changed any more: its payslips were made from it and stay as they are. Create a new contract instead.`;

/**
 * Whether a contract may move from one status to another (null = it may). Draft → Active starts it; Active → Expired or Terminated ends it (an end date is needed, checked
 * by the caller); an Active contract goes back to Draft only while no payslip was made from it. Ended contracts do not move at all.
 */
export function transitionProblem(from: string, to: string, hasPayslips: boolean): string | null {
  if (from === to) return null;
  if (isEnded(from)) return `It is ${statusLabel(from)}: an ended contract can't change status.`;
  if (from === 'draft' && isEnded(to)) return `A Draft contract has not started, so it can't be ${statusLabel(to)}. Make it Active first.`;
  if (from === 'active' && to === 'draft' && hasPayslips) return "Payslips were already made from this contract, so it can't go back to Draft. End it (Expired or Terminated) and create a new one instead.";
  return null;
}

/** Monthly = a fixed wage for the month; Hourly = paid for the hours worked. Payslips are always made once a month, so there is no pay frequency to choose. */
export const WAGE_TYPES = ['monthly', 'hourly'] as const;
export const LEAVE_AMOUNT_BASES = ['basic_pay', 'gross_pay'] as const;
export const LEAVE_AMOUNT_DIVISORS = ['working_days', 'calendar_days'] as const;
