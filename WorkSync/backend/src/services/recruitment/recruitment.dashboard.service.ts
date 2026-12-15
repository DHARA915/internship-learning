import { PERMISSION_KEYS } from '../../permissions/index.js';
import { dayOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { recruitmentDashboardRepository as repo } from '../../repositories/recruitment/recruitment.dashboard.repository.js';
import type { RecruitmentDashboard } from '../../types/recruitment/recruitment.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

const keys = PERMISSION_KEYS;

/** Recruitment → Dashboard: open jobs, applications, hires, the funnel and upcoming interviews. HR only, company-wide. */
export const recruitmentDashboardService = {
  async get(access: ResolvedAccess, now = new Date()): Promise<RecruitmentDashboard> {
    accessService.require(access, keys.recruitmentDashboard.view);
    const today = dayOf(now);
    const year = Number(today.slice(0, 4));
    const monthStart = `${today.slice(0, 7)}-01`;
    const [openJobs, applications, hires, funnel, interviewsUpcoming, applicationsByMonth, upcomingInterviews, recentHires] = await Promise.all([
      repo.openJobCounts(), repo.applicationCounts(monthStart), repo.hireCounts(monthStart), repo.funnel(), repo.interviewsUpcoming(now),
      repo.applicationsByMonth(`${year}-01-01`, `${year}-12-31`), repo.upcomingInterviews(now), repo.recentHires(),
    ]);
    return {
      today, open_jobs: openJobs, applications, hires, funnel, interviews_upcoming: interviewsUpcoming,
      year: { year, applications_by_month: applicationsByMonth }, upcoming_interviews: upcomingInterviews, recent_hires: recentHires,
    };
  },
};
