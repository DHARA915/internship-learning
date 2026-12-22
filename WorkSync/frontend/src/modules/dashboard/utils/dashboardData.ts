import type { MainDashboard } from '../types/mainDashboard.types';
import { addDays } from './dashboardFormat';

const TREND_DAYS = 14;

/** The last 14 days up to today, days without any attendance included so the gaps show. */
export function attendanceTrend(attendance: NonNullable<MainDashboard['attendance']>) {
  const { today, trend } = attendance;
  return Array.from({ length: TREND_DAYS }, (_, index) => {
    const date = addDays(today.date, index - TREND_DAYS + 1);
    const day = trend.find((entry) => entry.date === date);
    const late = day?.late ?? 0;
    return { day: String(Number(date.slice(8))), on_time: (day?.present ?? 0) - late, late, hours: Math.round((day?.worked_minutes ?? 0) / 6) / 10 };
  });
}

/**
 * Where everyone is today; the parts add up to the headcount, so someone on leave who checked in anyway counts as present.
 * The donut colours its slices by position (red, green, amber, blue): this order gives Late red and On Time green, as everywhere else.
 */
export function attendanceToday({ today }: NonNullable<MainDashboard['attendance']>) {
  return [
    { name: 'Late', value: today.late },
    { name: 'On Time', value: today.present - today.late },
    { name: 'Not Checked In', value: today.not_checked_in },
    { name: 'On Leave', value: Math.max(0, today.headcount - today.present - today.not_checked_in) },
  ];
}

/** The company's units by what they are doing now, in the donut's colour order: Lost red, Available green, Damaged amber, In Use blue. */
export const assetStock = (stock: NonNullable<NonNullable<MainDashboard['assets']>['stock']>) => [
  { name: 'Lost', value: stock.lost }, { name: 'Available', value: stock.available }, { name: 'Damaged', value: stock.damaged }, { name: 'In Use', value: stock.allocated },
];

/** People per job position, most first (the server counts them per position and department). */
export const jobPositions = ({ departments, rows }: NonNullable<MainDashboard['employee']['charts']>['position_headcount']) =>
  rows.map((row) => ({ name: String(row.position), value: departments.reduce((sum, department) => sum + Number(row[department] ?? 0), 0) })).sort((first, second) => second.value - first.value);

export interface WaitingRow { key: string; label: string; count: number; to: string }

const EMPLOYEE_REQUESTS: Record<string, string> = { shift_requests: 'Shift Requests', shift_allocations: 'Shift Swap Requests', work_type_requests: 'Work Type Requests' };

/** Requests nobody has decided yet, most first: the viewer's own (personal), or the ones waiting for them and their colleagues in HR. */
export function waitingRequests({ view, employee, attendance, leave, assets }: MainDashboard): WaitingRow[] {
  const own = view === 'personal';
  const rows: WaitingRow[] = [
    { key: 'leave', label: 'Leave Requests', count: leave?.waiting_requests ?? 0, to: own ? '/leave/my-leave-requests' : '/leave/leave-requests' },
    { key: 'attendance', label: 'Attendance Requests', count: attendance?.pending.attendance_requests ?? 0, to: `/attendance/attendance-requests${own ? '' : '?view=team'}` },
    { key: 'overtime', label: 'Overtime Requests', count: attendance?.pending.overtime_requests ?? 0, to: `/attendance/attendance-requests?kind=overtime${own ? '' : '&view=team'}` },
    { key: 'assets', label: 'Asset Requests', count: assets?.waiting_requests ?? 0, to: '/assets/request-allocation' },
    { key: 'returns', label: 'Asset Returns', count: assets?.pending_returns ?? 0, to: '/assets/request-allocation' },
    // On a personal dashboard the swap card counts what colleagues ask of the viewer, not the viewer's own requests.
    ...employee.cards.filter((card) => card.key in EMPLOYEE_REQUESTS && !(own && card.key === 'shift_allocations'))
      .map((card) => ({ key: card.key, label: EMPLOYEE_REQUESTS[card.key]!, count: card.value, to: card.to })),
  ];
  return rows.filter((row) => row.count > 0).sort((first, second) => second.count - first.count);
}
