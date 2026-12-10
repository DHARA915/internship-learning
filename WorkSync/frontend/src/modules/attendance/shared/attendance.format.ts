/** What a closed day counts for (the server works it out from the time worked against the shift minimum). */
export type DayCredit = 'full' | 'half' | 'absent';
export const CREDIT_LABEL: Record<DayCredit, string> = { full: 'Full Day', half: 'Half Day', absent: 'Absent' };
export const CREDIT_TONE = { full: 'success', half: 'warning', absent: 'danger' } as const;

/** 375 → "06:15" (Horilla's "At Work" hours:minutes). */
export const formatHoursMinutes = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** 57 → "57 min", 75 → "1 h 15 min": a length of time inside a sentence, where "00:57" could be read as seconds. */
export const formatDurationText = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`);

/** "09:00:00" → "09:00" for lists; empty stays empty. */
export const shortTime = (time: string | null) => (time ? time.slice(0, 5) : null);

/** Hours and minutes typed as "1:30" or "01:30" (or just "2") → minutes; null when it is not a time. */
export function parseHoursMinutes(text: string): number | null {
  const match = /^(\d{1,2})(?::([0-5]\d))?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2] ?? 0);
}

/** Extra time beyond the shift minimum only counts as overtime from this many minutes (the server enforces the same). */
export const MIN_OVERTIME_MINUTES = 30;
