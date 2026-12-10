import { attendanceDayRepository as repo } from '../../repositories/attendance/attendance.day.repository.js';

/**
 * Approved overtime for other modules (payroll, reports ...). Only overtime that a manager or HR approved, on a Confirmed day, is counted;
 * a request that is still Pending or was Rejected never is. Minutes per employee, dates as YYYY-MM-DD (both included).
 */
export const attendanceOvertimeService = {
  async approvedMinutes(from: string, to: string, employeeIds?: number[]): Promise<Map<number, number>> {
    const rows = await repo.approvedOvertime(from, to, employeeIds);
    return new Map(rows.map((row) => [row.employee_id, row.minutes]));
  },
};
