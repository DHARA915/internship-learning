/** One changed field in a history entry. */
export interface FieldChange { field: string; old: string | null; new: string | null }

export interface EmployeeNote { id: number; employee_id: number; description: string; created_by_name: string | null; created_at: string }

export interface EmployeeDocument {
  id: number; employee_id: number; title: string; file_url: string; file_name: string; mime_type: string; size_bytes: number;
  uploaded_by_name: string | null; created_at: string;
}

export interface HistoryEntry { id: number; model: string; changes: FieldChange[]; changed_by_name: string | null; created_at: string }

/** Who did it (from the signed-in user). */
export interface Actor { id: number; name: string }
