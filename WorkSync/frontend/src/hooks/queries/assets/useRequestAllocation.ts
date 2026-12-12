import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requestAllocationService as service } from '@/modules/assets';
import type { ApproveBody, MyAssetParams, RequestBody, RequestParams, ReturnBody, ReturnParams } from '@/modules/assets';
import { queryKeys } from '../queryKeys';

/** My Assets: the signed-in employee's own requests, paged. */
export const useMyAssets = (params: MyAssetParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.assets.myAssets(params), queryFn: () => service.myAssets(params), placeholderData: keepPreviousData, enabled });
/** The categories that still have an available unit (the request form). */
export const useAskableCategories = (enabled: boolean) => useQuery({ queryKey: queryKeys.assets.askable(), queryFn: () => service.askableCategories(), enabled });

/** Asset Requests: everyone's requests (the approver's list). */
export const useAssetRequests = (params: RequestParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.assets.requests(params), queryFn: () => service.requests(params), placeholderData: keepPreviousData, enabled });
/** Every asset with its available count, and the units of one asset (the approve window). */
export const useRequestAssetChoices = (enabled: boolean) => useQuery({ queryKey: queryKeys.assets.requestChoices(), queryFn: () => service.assetChoices(), enabled });
export const useAssetUnits = (assetId: number | null) =>
  useQuery({ queryKey: queryKeys.assets.requestItems(assetId ?? 0), queryFn: () => service.units(assetId!), enabled: assetId !== null });

/** Return Requests: everyone's returns (the approver's list). */
export const useAssetReturns = (params: ReturnParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.assets.returns(params), queryFn: () => service.returns(params), placeholderData: keepPreviousData, enabled });

/** Every change refreshes all Assets lists: a request also moves the counts, and a return puts a unit back in stock. */
export function useRequestAllocationMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.assets.all });
  return {
    ask: useMutation({ mutationFn: (body: RequestBody) => service.ask(body), onSuccess: refresh }),
    change: useMutation({ mutationFn: (input: { id: number; body: RequestBody }) => service.change(input.id, input.body), onSuccess: refresh }),
    withdraw: useMutation({ mutationFn: (id: number) => service.withdraw(id), onSuccess: refresh }),
    giveBack: useMutation({ mutationFn: (input: { id: number; body: ReturnBody; file?: File | null }) => service.giveBack(input.id, input.body, input.file), onSuccess: refresh }),
    changeReturn: useMutation({ mutationFn: (input: { id: number; body: ReturnBody; file?: File | null }) => service.changeReturn(input.id, input.body, input.file), onSuccess: refresh }),
    withdrawReturn: useMutation({ mutationFn: (id: number) => service.withdrawReturn(id), onSuccess: refresh }),
    approveRequest: useMutation({ mutationFn: (input: { id: number; body: ApproveBody; file?: File | null }) => service.approveRequest(input.id, input.body, input.file), onSuccess: refresh }),
    rejectRequest: useMutation({ mutationFn: (input: { id: number; reason: string }) => service.rejectRequest(input.id, input.reason), onSuccess: refresh }),
    approveReturn: useMutation({ mutationFn: (id: number) => service.approveReturn(id), onSuccess: refresh }),
    rejectReturn: useMutation({ mutationFn: (input: { id: number; reason: string }) => service.rejectReturn(input.id, input.reason), onSuccess: refresh }),
  };
}
