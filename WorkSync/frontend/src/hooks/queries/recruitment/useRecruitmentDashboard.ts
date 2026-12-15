import { useQuery } from '@tanstack/react-query';
import { recruitmentDashboardService } from '@/modules/recruitment';
import { queryKeys } from '../queryKeys';

/** Recruitment → Dashboard: open jobs, applications, hires, the funnel and upcoming interviews (company-wide, HR only). */
export const useRecruitmentDashboard = () =>
  useQuery({ queryKey: queryKeys.recruitment.dashboard(), queryFn: () => recruitmentDashboardService.get(), refetchOnWindowFocus: 'always' });
