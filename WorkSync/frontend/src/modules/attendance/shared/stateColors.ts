/**
 * The colour of every state in Attendance, decided once so that a colour always means one thing:
 *
 *   green  — Confirmed / Approved (a time change or confirmation) / Full Day
 *   amber  — Pending: the day or the request is waiting for a decision (also Half Day)
 *   purple — Request waiting: the employee has asked and the request is waiting for the manager or HR
 *   blue   — Overtime approved (everywhere overtime counts: lists, calendar, dialogs)
 *   teal   — Working: the employee is checked in right now
 *   red    — Rejected / Late / Absent
 *   grey   — nothing to say (no overtime, no request)
 *
 * Use `StateBadge` (StateBadge.tsx) for a badge, and `STATE_LOOK[state]` for a text colour, a legend dot or a row's left edge.
 */
export type AttendanceState = 'confirmed' | 'pending' | 'waiting' | 'overtime' | 'working' | 'rejected' | 'none';

interface StateLook { badge: string; text: string; dot: string; edge: string; chip: string }

export const STATE_LOOK: Record<AttendanceState, StateLook> = {
  confirmed: { badge: 'bg-success-soft text-success', text: 'text-success', dot: 'bg-online', edge: 'border-l-online', chip: 'border-online bg-success-soft' },
  pending: { badge: 'bg-warning-soft text-warning', text: 'text-warning', dot: 'bg-warning', edge: 'border-l-warning', chip: 'border-warning bg-warning-soft' },
  waiting: { badge: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300', text: 'text-purple-600 dark:text-purple-400', dot: 'bg-purple-500', edge: 'border-l-purple-500', chip: 'border-purple-500 bg-purple-100 dark:bg-purple-950' },
  overtime: { badge: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300', text: 'text-blue-600 dark:text-blue-400', dot: 'bg-blue-500', edge: 'border-l-blue-500', chip: 'border-blue-500 bg-blue-100 dark:bg-blue-950' },
  working: { badge: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300', text: 'text-teal-600 dark:text-teal-400', dot: 'bg-teal-500', edge: 'border-l-teal-500', chip: 'border-teal-500 bg-teal-100' },
  rejected: { badge: 'bg-danger-soft text-destructive', text: 'text-destructive', dot: 'bg-destructive', edge: 'border-l-destructive', chip: 'border-destructive bg-danger-soft' },
  none: { badge: 'bg-muted text-text-soft', text: 'text-text-soft', dot: 'bg-muted-foreground', edge: 'border-l-border', chip: 'border-border bg-muted' },
};
