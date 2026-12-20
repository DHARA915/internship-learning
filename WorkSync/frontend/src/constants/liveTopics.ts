/** Live-update topics (same names as the API's): a page follows the ones it shows. */
export const LIVE_TOPICS = {
  shiftRequests: 'shift_requests', workTypeRequests: 'work_type_requests', documentRequests: 'document_requests', policies: 'policies',
  rotatingShifts: 'rotating_shifts', rotatingWorkTypes: 'rotating_work_types', shiftRoster: 'shift_roster', attendance: 'attendance', assets: 'assets', recruitment: 'recruitment', payroll: 'payroll',
  project: 'project',
} as const;
export type LiveTopic = (typeof LIVE_TOPICS)[keyof typeof LIVE_TOPICS];
