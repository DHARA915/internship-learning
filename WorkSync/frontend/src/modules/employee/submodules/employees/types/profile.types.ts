export interface EmployeeNote { id: number; employee_id: number; description: string; created_by_name: string | null; created_at: string }

export interface EmployeeDocument {
  id: number; employee_id: number; title: string; file_url: string; file_name: string; mime_type: string; size_bytes: number;
  uploaded_by_name: string | null; created_at: string;
}

export interface FieldChange { field: string; old: string | null; new: string | null }
export interface HistoryEntry { id: number; model: string; changes: FieldChange[]; changed_by_name: string | null; created_at: string }

export type HistorySort = 'newest' | 'oldest';
export interface HistoryParams { model?: string; from?: string; to?: string; sort: HistorySort; search?: string }
