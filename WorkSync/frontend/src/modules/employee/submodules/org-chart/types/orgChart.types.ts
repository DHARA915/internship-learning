export interface OrgChartMember {
  id: number;
  name: string;
  job_position: string | null;
  photo_url: string | null;
  reporting_manager_id: number | null;
}

/** GET /api/org-chart */
export interface OrgChart {
  /** People with at least one direct report: the "Reporting Managers" choices. */
  managers: { id: number; name: string }[];
  members: OrgChartMember[];
}

export interface OrgNode {
  member: OrgChartMember;
  children: OrgNode[];
}

/** While searching: the ids from the top down to the match (only that path is shown). */
export interface OrgSearchPath { ids: number[]; matchId: number }
