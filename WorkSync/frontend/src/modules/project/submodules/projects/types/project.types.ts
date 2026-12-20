export type ProjectStatus = 'ongoing' | 'on_hold' | 'completed' | 'cancelled';

/** Project → Projects: a piece of work with its own dates, status and the one manager who created it. */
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
  /** Edit/delete only for the project's own manager. */
  can: { edit: boolean; delete: boolean };
}

export interface ProjectPage { data: Project[]; total: number; page: number; per_page: number }

/** `view`: a reporting manager's "My Projects" tab (their own) or "Team" tab (their direct reports' projects, read only). */
export interface ProjectParams { search?: string; status?: ProjectStatus; view?: 'own' | 'team'; page: number; per_page: number }

/** The manager is never part of this body: whoever creates a project becomes its one manager, fixed forever. */
export interface ProjectBody {
  title: string; description: string | null; start_date: string | null; end_date: string | null; status: ProjectStatus; member_ids: number[];
}
