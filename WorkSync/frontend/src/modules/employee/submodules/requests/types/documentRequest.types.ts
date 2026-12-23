export type DocumentFormat = 'any' | 'pdf' | 'txt' | 'docx' | 'xlsx' | 'jpg' | 'png';
export type DocumentItemStatus = 'requested' | 'approved' | 'rejected';
/** Shown status: a pending document is "No Document" until a file is uploaded, then "Submitted". */
export type DocumentDisplayStatus = 'none' | 'submitted' | 'approved' | 'rejected';

export interface DocumentPerson { id: number; name: string; badge_id: string | null; photo_url: string | null; is_active: boolean; department: string | null; job_position: string | null }

/** One employee's document within a request. `version` guards against two people changing it at once. */
export interface DocumentRequestItem {
  id: number;
  document_request_id: number;
  employee: DocumentPerson;
  status: DocumentItemStatus;
  file_url: string | null;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  issue_date: string | null;
  expiry_date: string | null;
  reject_reason: string | null;
  uploaded_by_name: string | null;
  uploaded_at: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  updated_by_name: string | null;
  version: number;
  can: { upload: boolean; remove_file: boolean; approve: boolean; reject: boolean; request_again: boolean; delete: boolean };
}

/** A document asked from employees (one accordion). */
export interface DocumentRequest {
  id: number;
  title: string;
  format: DocumentFormat;
  max_size_mb: number | null;
  description: string | null;
  version: number;
  created_by_name: string | null;
  updated_by_name: string | null;
  created_at: string;
  can: { edit: boolean; delete: boolean };
  items: DocumentRequestItem[];
}

export interface DocumentRequestListParams {
  status?: DocumentItemStatus;
  /** Pending documents: with ('true') or without ('false') a file. */
  submitted?: 'true' | 'false';
  name_or_badge?: string;
  employee_id?: string;
  department_id?: string;
  job_position_id?: string;
  job_role_id?: string;
  shift_id?: string;
  work_type_id?: string;
  reporting_manager_id?: string;
  company_id?: string;
  is_active?: string;
  gender?: string;
  /** Comma-separated document request ids. */
  request_ids?: string;
}

export interface DocumentRequestInput {
  title: string;
  employee_ids: number[];
  format: DocumentFormat;
  max_size_mb: number | null;
  description: string | null;
  version?: number;
}

export interface DocumentUploadInput { file: File | null; issue_date: string; expiry_date: string; version: number }

export interface DocumentRequestOptions {
  employees: { id: number; name: string; badge_id: string | null; photo_url: string | null; department: string | null; job_position: string | null }[];
}

/** The kinds of file the details window shows inline; any other type only downloads. */
export type DocumentPreviewKind = 'pdf' | 'text' | 'image';
/** A previewed file's content: `text` for a text file, `file` for a PDF or an image. */
export interface DocumentFileContent { text?: string; file?: Blob }
