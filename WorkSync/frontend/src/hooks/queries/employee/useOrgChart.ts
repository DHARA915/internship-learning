import { useQuery } from '@tanstack/react-query';
import { orgChartService } from '@/modules/employee';
import { queryKeys } from '../queryKeys';

/** Everyone on the organization chart + the Reporting Managers list. */
export const useOrgChart = () => useQuery({ queryKey: queryKeys.employees.orgChart(), queryFn: orgChartService.get });
