export type ProjectStatus = 'ongoing' | 'on_hold' | 'completed' | 'cancelled';

/** Project → Projects: a piece of work with its own dates, status and members. */
export interface Project {
  id: number;
  title: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: ProjectStatus;
  manager_ids: number[];
  member_ids: number[];
  member_count: number;
  created_at: string;
}

export interface ProjectPage { data: Project[]; total: number; page: number; per_page: number }

export interface ProjectParams { search?: string; status?: ProjectStatus; page: number; per_page: number }

export interface ProjectBody {
  title: string; description: string | null; start_date: string | null; end_date: string | null; status: ProjectStatus; manager_ids: number[]; member_ids: number[];
}
