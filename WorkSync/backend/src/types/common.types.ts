/** Postgres DATE columns come back as 'YYYY-MM-DD' strings (see config/database.ts). */
export type DateLike = string;
export interface NamedItem { id: number; name: string }

/** One kind of record a delete would affect: a count and, when useful for the details view, the specific rows. */
export interface DeleteUsageGroup { key: string; label: string; count: number; items?: { label: string; sublabel?: string }[] }

/**
 * What deleting one record would affect, for the delete-confirmation dialog. `blocked` refuses the delete while any of its counts is above
 * 0 (a RESTRICT relation); `related` is removed automatically along with the record (a CASCADE relation) and is shown so the person knows.
 */
export interface DeleteUsage {
  record_label: string;
  blocked: DeleteUsageGroup[];
  related: DeleteUsageGroup[];
  /** Shown instead of the checkboxes while something blocks the delete; omit for the dialog's generic default. */
  blocked_hint?: string;
}
