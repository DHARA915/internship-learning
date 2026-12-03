/** One person on the organization chart. */
export interface OrgChartMember {
  id: number;
  name: string;
  job_position: string | null;
  photo_url: string | null;
  reporting_manager_id: number | null;
}

/** GET /api/org-chart: everyone active + who can be picked as the chart's top (people with direct reports). */
export interface OrgChart {
  managers: { id: number; name: string }[];
  members: OrgChartMember[];
}
