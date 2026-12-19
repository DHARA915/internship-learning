export const PROJECT_STATUSES = ['ongoing', 'on_hold', 'completed', 'cancelled'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_MEMBER_ROLES = ['manager', 'member'] as const;
export type ProjectMemberRole = (typeof PROJECT_MEMBER_ROLES)[number];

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
