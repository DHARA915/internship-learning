import { storage } from '@/services/storage';

export interface ColumnLayout { visibleColumns: string[]; columnOrder: string[] }

/** A list's saved columns (shown + order), keeping only columns that still exist; the defaults when nothing is saved. */
export function readColumnLayout(key: string, known: string[], defaults: string[]): ColumnLayout {
  const saved = storage.get<Partial<ColumnLayout> | null>(key, null);
  const keep = (ids: unknown) => (Array.isArray(ids) ? ids.filter((id): id is string => known.includes(id as string)) : null);
  return { visibleColumns: keep(saved?.visibleColumns) ?? defaults, columnOrder: keep(saved?.columnOrder) ?? [] };
}
