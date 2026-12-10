/**
 * An in-memory stand-in for attendanceClockRepository, so the clock rules (who may punch, one running session, totals,
 * the hourly close) are tested without a database. It keeps the same shapes the real repository returns.
 */
export interface FakeActivity { id: number; attendance_id: number; employee_id: number; check_in_at: Date; check_out_at: Date | null; source: string }
export interface FakeAttendance {
  id: number; employee_id: number; attendance_date: string; shift_id: number | null; shift_start: Date | null; shift_end: Date | null; minimum_minutes: number;
  grace_minutes: number; first_in: Date | null; last_out: Date | null; worked_minutes: number; break_minutes: number; late_minutes: number; early_out_minutes: number;
  short_minutes: number; overtime_minutes: number; ot_status: string; clock_status: string; source: string; is_validated: boolean;
  validated_at?: Date | null; validated_by?: number | null;
}

export interface FakeShift {
  shift_id: number; shift_name: string; has_schedule: boolean; grace_minutes: number;
  day: { start_time: string; end_time: string; minimum_working_minutes: number; is_night_shift: boolean; auto_checkout: boolean; auto_checkout_time: string | null } | null;
}

export function createFakeClockRepository(options: { shift?: FakeShift | null; regularShiftId?: number | null; employeeActive?: boolean } = {}) {
  const state = { attendances: [] as FakeAttendance[], activities: [] as FakeActivity[], nextId: 1, shift: options.shift ?? null, waitingRequest: false };
  const id = () => state.nextId++;
  const asRow = (attendance: FakeAttendance) => ({ ...attendance });
  const repo = {
    state,
    transaction: async <T>(work: (trx: object) => Promise<T>) => work({}),
    employee: async (employeeId: number) => ({ id: employeeId, is_active: options.employeeActive ?? true }),
    regularShiftId: async () => (options.regularShiftId === undefined ? (state.shift ? state.shift.shift_id : null) : options.regularShiftId),
    dayShift: async () => state.shift,
    openActivity: async (employeeId: number) => {
      const open = state.activities.find((activity) => activity.employee_id === employeeId && activity.check_out_at === null);
      if (!open) return undefined;
      const attendance = state.attendances.find((candidate) => candidate.id === open.attendance_id)!;
      return { id: open.id, attendance_id: open.attendance_id, employee_id: open.employee_id, check_in_at: open.check_in_at, attendance_date: attendance.attendance_date };
    },
    attendanceOn: async (employeeId: number, date: string) => {
      const found = state.attendances.find((attendance) => attendance.employee_id === employeeId && attendance.attendance_date === date);
      return found && asRow(found);
    },
    attendanceById: async (attendanceId: number) => {
      const found = state.attendances.find((attendance) => attendance.id === attendanceId);
      return found && asRow(found);
    },
    ensureAttendance: async (row: Pick<FakeAttendance, 'employee_id' | 'attendance_date' | 'shift_id' | 'shift_start' | 'shift_end' | 'minimum_minutes' | 'grace_minutes'>) => {
      const attendance: FakeAttendance = {
        id: id(), ...row, first_in: null, last_out: null, worked_minutes: 0, break_minutes: 0, late_minutes: 0, early_out_minutes: 0, short_minutes: 0,
        overtime_minutes: 0, ot_status: 'none', clock_status: 'working', source: 'clock', is_validated: false,
      };
      state.attendances.push(attendance);
      return attendance.id;
    },
    insertActivity: async (row: { attendance_id: number; employee_id: number; check_in_at: Date; source: string }) => {
      state.activities.push({ id: id(), check_out_at: null, ...row });
    },
    closeActivity: async (activityId: number, checkOutAt: Date, source: string) => {
      const activity = state.activities.find((candidate) => candidate.id === activityId)!;
      activity.check_out_at = checkOutAt;
      activity.source = source;
    },
    pairs: async (attendanceId: number) => state.activities.filter((activity) => activity.attendance_id === attendanceId)
      .map((activity) => ({ checkIn: activity.check_in_at, checkOut: activity.check_out_at })),
    hasWaitingRequest: async () => state.waitingRequest,
    saveSummary: async (attendanceId: number, patch: Partial<FakeAttendance>) => {
      Object.assign(state.attendances.find((attendance) => attendance.id === attendanceId)!, patch);
    },
    latestAutoClosed: async (employeeId: number, since: string) => {
      const found = state.attendances.filter((attendance) => attendance.employee_id === employeeId && attendance.clock_status === 'auto_closed' && attendance.attendance_date >= since)
        .sort((first, second) => second.attendance_date.localeCompare(first.attendance_date))[0];
      return found && { attendance_date: found.attendance_date, last_out: found.last_out };
    },
    openSessions: async () => state.activities.filter((activity) => activity.check_out_at === null).map((activity) => {
      const attendance = state.attendances.find((candidate) => candidate.id === activity.attendance_id)!;
      return { id: activity.id, attendance_id: activity.attendance_id, employee_id: activity.employee_id, check_in_at: activity.check_in_at, attendance_date: attendance.attendance_date, shift_id: attendance.shift_id, shift_end: attendance.shift_end };
    }),
    // The Check-in / Check-out Log query: tests replace it with the rows they need.
    activities: async (..._args: unknown[]): Promise<{ rows: Record<string, unknown>[]; total: number }> => ({ rows: [], total: 0 }),
  };
  return repo;
}

/** A shift that runs 09:00 to 18:00 with an 8-hour minimum and 10 minutes of grace. */
export const dayShift = (patch: Partial<NonNullable<FakeShift['day']>> = {}, grace = 10): FakeShift => ({
  shift_id: 1, shift_name: 'Regular Shift', has_schedule: true, grace_minutes: grace,
  day: { start_time: '09:00', end_time: '18:00', minimum_working_minutes: 480, is_night_shift: false, auto_checkout: false, auto_checkout_time: null, ...patch },
});
