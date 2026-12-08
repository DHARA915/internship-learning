import { AppError } from './AppError.js';

/**
 * Optimistic concurrency, for any record with an integer `version` column that grows on every change.
 * The browser sends back the version it showed; if the record changed in the meantime the change is refused
 * (409) with who changed it, instead of silently overwriting their work. Reusable by every module.
 */
export const concurrency = {
  /** Throws 409 when `sent` (the version the user saw) is older than the stored one. A missing `sent` skips the check. */
  check(noun: string, current: { version: number; updated_by_name?: string | null }, sent: number | null | undefined) {
    if (sent === undefined || sent === null || sent === current.version) return;
    const who = current.updated_by_name ? ` by ${current.updated_by_name}` : ' by someone else';
    throw AppError.conflict(`This ${noun} was changed${who} while you were editing. The latest version has been loaded; please review it and try again.`);
  },
};

/** `version` from a body / query value ('3', 3) or undefined. */
export function sentVersion(value: unknown): number | undefined {
  const parsed = Number(value);
  return value === undefined || value === null || value === '' || !Number.isInteger(parsed) ? undefined : parsed;
}
