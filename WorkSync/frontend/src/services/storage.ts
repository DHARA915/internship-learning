/** A preference key for one user ("worksync.employee.listColumns.user7"), so people sharing a browser keep their own. */
export const userKey = (key: string, userId: number) => `${key}.user${userId}`;

/** localStorage wrapper that never throws (private mode, blocked storage, bad JSON). */
export const storage = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  },
  remove(key: string): void {
    try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
  },
};
