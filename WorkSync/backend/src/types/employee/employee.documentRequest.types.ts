import type { ShiftRequestPerson as RequestPerson } from './employee.shiftRequest.types.js';

export type DocumentFormat = 'any' | 'pdf' | 'txt' | 'docx' | 'xlsx' | 'jpg' | 'png';
export type DocumentItemStatus = 'requested' | 'approved' | 'rejected';

/** One employee's part of a document request: their file and its review. */
export interface DocumentRequestItem {
  id: number;
  document_request_id: number;
  employee: RequestPerson;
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
}

/** A document HR asks a group of employees for (one accordion in the list). */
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
}
