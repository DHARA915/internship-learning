// Public API of the attendance module — import from '@/modules/attendance' only.
export { attendanceRoutes } from './attendance.routes';
export { clockService } from './submodules/clock/services/clock.service';
export type * from './submodules/clock/types/clock.types';
export { attendanceService } from './submodules/attendances/services/attendance.service';
export type { AttendanceDetail } from './submodules/attendances/services/attendance.service';
export type * from './submodules/attendances/types/attendance.types';
export { attendanceRequestService } from './submodules/requests/services/request.service';
export type * from './submodules/requests/types/request.types';
export { attendanceDashboardService } from './submodules/dashboard/services/dashboard.service';
export type * from './submodules/dashboard/types/dashboard.types';
export { calendarService } from './submodules/calendar/services/calendar.service';
export type * from './submodules/calendar/types/calendar.types';
