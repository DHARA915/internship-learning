import { PERMISSION_KEYS } from '../../permissions/index.js';
import { partsOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { attendanceClockRepository as repo } from '../../repositories/attendance/attendance.clock.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { ActivityList } from '../../types/attendance/attendance.clock.types.js';
import type { ActivityQuery } from '../../validators/attendance/attendance.activity.validator.js';

/** Attendance → Check-in / Check-out Log: one row per session, limited to the employees the viewer's scope reaches (own, team or everyone). */
export const attendanceActivityService = {
  /** Lists check-in / check-out sessions (filtered, paged), with the running duration for still-open ones. */
  async list(access: ResolvedAccess, query: ActivityQuery, now = new Date()): Promise<ActivityList> {
    const ctx = accessService.require(access, PERMISSION_KEYS.attendanceActivity.view);
    const { rows, total } = await repo.activities(query, ctx);
    return {
      total, page: query.page, per_page: query.per_page,
      data: rows.map((row) => {
        const checkedIn = partsOf(row.check_in_at);
        const checkedOut = row.check_out_at ? partsOf(row.check_out_at) : null;
        return {
        id: row.id, attendance_id: row.attendance_id,
        employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
        attendance_date: row.attendance_date, check_in_at: row.check_in_at.toISOString(), check_out_at: row.check_out_at ? row.check_out_at.toISOString() : null,
        check_in_date: checkedIn.date, check_in_time: checkedIn.time, check_out_date: checkedOut?.date ?? null, check_out_time: checkedOut?.time ?? null,
        duration_seconds: Math.max(0, Math.floor(((row.check_out_at ?? now).getTime() - row.check_in_at.getTime()) / 1000)),
        is_open: row.check_out_at === null, source: row.source,
        };
      }),
    };
  },
};
