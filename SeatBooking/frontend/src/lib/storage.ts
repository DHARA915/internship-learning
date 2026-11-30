const TOKEN = 'seatbook.token';
const USER = 'seatbook.user';

const safe = <T,>(fn: () => T, fallback: T): T => { try { return fn(); } catch { return fallback; } };

export const storage = {
  getToken: () => safe(() => localStorage.getItem(TOKEN), null),
  getUser: <T,>() => safe(() => { const v = localStorage.getItem(USER); return v ? (JSON.parse(v) as T) : null; }, null),
  save: (token: string, user: unknown) => safe(() => { localStorage.setItem(TOKEN, token); localStorage.setItem(USER, JSON.stringify(user)); }, undefined),
  clear: () => safe(() => { localStorage.removeItem(TOKEN); localStorage.removeItem(USER); }, undefined),
};
