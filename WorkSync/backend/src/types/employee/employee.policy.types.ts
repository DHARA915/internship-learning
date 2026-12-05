import type { NamedItem } from '../common.types.js';

export interface PolicyRow {
  id: number;
  title: string;
  /** Sanitized HTML. */
  body: string;
  is_visible_to_all: boolean;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  /** Only in the HR list. */
  employee_count?: number;
  department_count?: number;
  job_position_count?: number;
  attachment_count?: number;
}

export interface PolicyAttachment {
  id: number; policy_id: number; file_url: string; file_name: string; mime_type: string; size_bytes: number; created_at: string;
}

/** Who sees a policy that is not published to all. */
export interface PolicyAudience {
  employees: NamedItem[];
  departments: NamedItem[];
  job_positions: (NamedItem & { department: string | null })[];
}
