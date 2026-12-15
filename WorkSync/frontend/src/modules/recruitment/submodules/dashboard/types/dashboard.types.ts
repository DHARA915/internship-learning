import type { StageType } from '../../configuration/types/recruitmentConfig.types';
import type { InterviewMode } from '../../interviews/types/interview.types';

export interface UpcomingInterview { id: number; candidate_name: string; recruitment_title: string; scheduled_at: string; mode: InterviewMode }
export interface RecentHire { id: number; name: string; recruitment_title: string; hired_at: string }

/** Recruitment → Dashboard: open jobs, applications, hires, the funnel and upcoming interviews. Company-wide (HR only). */
export interface RecruitmentDashboard {
  today: string;
  open_jobs: { open: number; draft: number; closed: number; published: number };
  applications: { total: number; this_month: number };
  hires: { total: number; this_month: number };
  funnel: { stage_type: StageType; count: number }[];
  interviews_upcoming: number;
  year: { year: number; applications_by_month: { month: number; count: number }[] };
  upcoming_interviews: UpcomingInterview[];
  recent_hires: RecentHire[];
}
