export type MilestoneStatus = 'pending' | 'achieved' | 'missed';

/** Project → Milestones: a dated checkpoint inside a project. */
export interface Milestone {
  id: number;
  project_id: number;
  project_title: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: MilestoneStatus;
  created_by: number | null;
  created_at: string;
  /** Edit/delete only for this milestone's own creator — even the project's manager just views another member's milestone. */
  can: { edit: boolean; delete: boolean };
}

export interface MilestonePage { data: Milestone[]; total: number; page: number; per_page: number }

/** `view`: "My Milestones" (own, every project you belong to) or "Team Milestones" (team, only projects you manage). */
export interface MilestoneParams { search?: string; project_id?: number; status?: MilestoneStatus; view?: 'own' | 'team'; page: number; per_page: number }

export interface MilestoneCreateBody { project_id: number; title: string; description: string | null; due_date: string | null; status: MilestoneStatus }

export type MilestoneUpdateBody = Omit<MilestoneCreateBody, 'project_id'>;
