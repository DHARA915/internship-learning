import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LookupApi } from '@/modules/recruitment';
import { queryKeys } from '../queryKeys';

/** A configuration list the screens read: its name in the query keys and its API calls. */
export interface RecruitmentList<Row, Body, Params extends object = object> { name: string; api: LookupApi<Row, Body, Params> }

export const useRecruitmentList = <Row, Body, Params extends object>(list: RecruitmentList<Row, Body, Params>, params: Params, enabled = true) =>
  useQuery({ queryKey: queryKeys.recruitment.list(list.name, params), queryFn: () => list.api.list(params), enabled });

/** After any change every Recruitment list is read again. */
export function useRecruitmentListMutations<Row, Body, Params extends object>(list: RecruitmentList<Row, Body, Params>) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.recruitment.all });
  return {
    create: useMutation({ mutationFn: (body: Body) => list.api.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: Body }) => list.api.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => list.api.remove(id), onSuccess: refresh }),
  };
}
