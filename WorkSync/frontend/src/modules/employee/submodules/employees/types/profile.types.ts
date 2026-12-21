export interface EmployeeDocument {
  id: number; employee_id: number; title: string; file_url: string; file_name: string; mime_type: string; size_bytes: number;
  uploaded_by_name: string | null; created_at: string;
}
