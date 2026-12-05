interface Named { id: number; name: string }

/** A policy card (list). The counts come only for HR (users who manage policies). */
export interface PolicyListItem {
  id: number;
  title: string;
  /** Sanitized HTML. */
  body: string;
  is_visible_to_all: boolean;
  is_published: boolean;
  published_at: string | null;
  updated_at: string;
  employee_count?: number;
  department_count?: number;
  job_position_count?: number;
  attachment_count?: number;
}

export interface PolicyAttachment { id: number; file_url: string; file_name: string; mime_type: string; size_bytes: number }

/** Who sees a policy that is not published to all (HR only). */
export interface PolicyAudience {
  employees: Named[];
  departments: Named[];
  job_positions: (Named & { department: string | null })[];
}

export interface PolicyDetail extends PolicyListItem {
  attachments: PolicyAttachment[];
  audience?: PolicyAudience;
}

export interface AudienceIds { employee_ids: number[]; department_ids: number[]; job_position_ids: number[] }

export interface PolicyInput extends AudienceIds {
  title: string;
  body: string;
  is_visible_to_all: boolean;
  /** Only on create, and only for users who may publish. */
  is_published?: boolean;
}

export interface AudiencePreview {
  count: number;
  employees: { id: number; name: string; department: string | null; job_position: string | null }[];
}
