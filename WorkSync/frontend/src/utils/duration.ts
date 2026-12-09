const pad = (value: number) => String(value).padStart(2, '0');

/** 3725 → "01:02:05" (a running timer, Horilla's Duration (HH:MM:SS)). */
export const formatClock = (seconds: number) => `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;

/** 29100 → "8h 05m" (time worked, in messages). */
export const formatWorked = (seconds: number) => `${Math.floor(seconds / 3600)}h ${pad(Math.floor((seconds % 3600) / 60))}m`;
