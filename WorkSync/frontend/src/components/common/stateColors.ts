/**
 * The colour of every state in Attendance and Leave, decided once so that a colour always means one thing:
 *
 *   green  — Confirmed / Approved (a time change or confirmation) / Full Day
 *   amber  — Pending: the day or the request is waiting for a decision (also Half Day)
 *   purple — Request waiting: the employee has asked and the request is waiting for the manager or HR
 *   blue   — Overtime approved (everywhere overtime counts: lists, calendar, dialogs)
 *   teal   — Working: the employee is checked in right now
 *   indigo — On Leave: approved leave covers the day (Attendance reads it from Leave)
 *   red    — Rejected / Late / Absent
 *   grey   — nothing to say (no overtime, no request)
 *
 * A badge is the common `Badge` with `tone={STATE_TONE[state]}`; `STATE_LOOK[state]` gives a text colour, a legend dot or a row's left edge.
 */
import type { BadgeTone } from '@/components/ui/badge';

export type StateName = 'confirmed' | 'pending' | 'waiting' | 'overtime' | 'working' | 'leave' | 'rejected' | 'none';

/** The `Badge` tone (components/ui/badge.tsx) of every state, so a badge, chip, dot and cell of one state always share its colour. */
export const STATE_TONE: Record<StateName, BadgeTone> = {
  confirmed: 'success', pending: 'warning', waiting: 'purple', overtime: 'info', working: 'teal', leave: 'indigo', rejected: 'danger', none: 'neutral',
};

interface StateLook { text: string; dot: string; edge: string }

export const STATE_LOOK: Record<StateName, StateLook> = {
  confirmed: { text: 'text-success', dot: 'bg-online', edge: 'border-l-online' },
  pending: { text: 'text-warning', dot: 'bg-warning', edge: 'border-l-warning' },
  waiting: { text: 'text-purple-600 dark:text-purple-400', dot: 'bg-purple-500', edge: 'border-l-purple-500' },
  overtime: { text: 'text-blue-600 dark:text-blue-400', dot: 'bg-blue-500', edge: 'border-l-blue-500' },
  working: { text: 'text-teal-600 dark:text-teal-400', dot: 'bg-teal-500', edge: 'border-l-teal-500' },
  leave: { text: 'text-indigo-600 dark:text-indigo-400', dot: 'bg-indigo-500', edge: 'border-l-indigo-500' },
  rejected: { text: 'text-destructive', dot: 'bg-destructive', edge: 'border-l-destructive' },
  none: { text: 'text-text-soft', dot: 'bg-muted-foreground', edge: 'border-l-border' },
};
