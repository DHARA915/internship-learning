/** "Emily Carter" → "EC" (first letters of the first two words). */
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('') || '?';

/** Horilla initials-avatar colours; the same person always gets the same one. */
const AVATAR_COLORS = ['#06b6d4', '#ec4899', '#f59e0b', '#8b5cf6', '#22c55e', '#6366f1', '#14b8a6', '#3b82f6', '#ef4444', '#a855f7'];
export const avatarColor = (seed: number) => AVATAR_COLORS[Math.abs(seed) % AVATAR_COLORS.length]!;
