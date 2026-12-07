import type { BasedOn } from '../../utils/rotation.js';

export type RotationKind = 'shift' | 'work_type';

export interface RotationPerson {
  id: number; name: string; badge_id: string; photo_url: string | null; is_active: boolean; department: string | null; job_position: string | null;
}
export interface RotationItem { id: number; name: string }

/** A row as the database returns it, before current / next are worked out. */
export interface RotationAssignRow {
  id: number;
  employee: RotationPerson;
  rotation: { id: number; name: string; steps: RotationItem[] };
  start_date: string;
  based_on: BasedOn;
  rotate_after_days: number | null;
  rotate_every: string | null;
  is_active: boolean;
  archived_on: string | null;
  created_at: string;
}

/** What the API returns for one assignment. */
export interface RotationAssign extends Omit<RotationAssignRow, 'rotation'> {
  rotation: { id: number; name: string; steps: RotationItem[] };
  /** "Rotate after 7 days" … */
  rotate: string;
  current_item: RotationItem | null;
  next_switch: string | null;
  next_item: RotationItem | null;
  can: { edit: boolean; archive: boolean; delete: boolean };
}
