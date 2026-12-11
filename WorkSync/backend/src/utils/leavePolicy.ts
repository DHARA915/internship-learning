import { addDays, addMonths, type Breakdown } from './leaveCalendar.js';

/** The part of a leave type that says when and by whom it can be taken. */
export interface LeavePolicy {
  name: string; allow_half_day: boolean; min_notice_days: number; eligible_gender: 'all' | 'female' | 'male'; min_service_months: number;
  require_attachment: boolean; attachment_after_days: number | null;
}
export interface Person { gender: string | null; date_joining: string | null }

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
export const GENDER_LABEL = { female: 'women', male: 'men' } as const;

/** Why this person cannot take the type for leave starting on `startDate` (their gender, or too little service), or null when they can. */
export function eligibilityProblem(policy: LeavePolicy, person: Person, startDate: string, formatDate: (date: string) => string): string | null {
  if (policy.eligible_gender !== 'all') {
    const who = GENDER_LABEL[policy.eligible_gender];
    if (!person.gender) return `${policy.name} is open to ${who} only, and no gender is set on the profile. Ask HR to update it.`;
    if (person.gender.toLowerCase() !== policy.eligible_gender) return `${policy.name} is open to ${who} only.`;
  }
  if (policy.min_service_months > 0) {
    if (!person.date_joining) return `${policy.name} can be taken after ${plural(policy.min_service_months, 'month')} of service, and no joining date is set on the profile. Ask HR to update it.`;
    const from = addMonths(person.date_joining, policy.min_service_months);
    if (startDate < from) return `${policy.name} can be taken after ${plural(policy.min_service_months, 'month')} of service: from ${formatDate(from)}.`;
  }
  return null;
}

/** Why the leave cannot start on `startDate` given today (the type's notice), or null. */
export function noticeProblem(policy: LeavePolicy, today: string, startDate: string): string | null {
  if (policy.min_notice_days <= 0 || startDate >= addDays(today, policy.min_notice_days)) return null;
  return `${policy.name} must be asked for at least ${plural(policy.min_notice_days, 'day')} before it starts.`;
}

/** Why the half days chosen are not allowed, or null. A one-day request uses only the start part. */
export function halfDayProblem(policy: LeavePolicy, startBreakdown: Breakdown, endBreakdown: Breakdown, oneDay: boolean): string | null {
  if (policy.allow_half_day) return null;
  return startBreakdown !== 'full' || (!oneDay && endBreakdown !== 'full') ? `${policy.name} does not allow half days.` : null;
}

/** Whether a request of this many days needs an attachment: always, or when it is longer than the type's limit. */
export const attachmentNeeded = (policy: Pick<LeavePolicy, 'require_attachment' | 'attachment_after_days'>, days: number): boolean =>
  policy.require_attachment || (policy.attachment_after_days !== null && days > policy.attachment_after_days);
