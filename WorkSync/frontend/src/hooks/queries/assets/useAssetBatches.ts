import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assetBatchService } from '@/modules/assets';
import type { AssetBatchBody, AssetBatchParams } from '@/modules/assets';
import { queryKeys } from '../queryKeys';

/** After any change every Assets list (and the batch lists the forms offer) is read again. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.assets.all });
}

export const useAssetBatches = (params: AssetBatchParams = {}, enabled = true) =>
  useQuery({ queryKey: queryKeys.assets.batches(params), queryFn: () => assetBatchService.list(params), enabled });

export function useAssetBatchMutations() {
  const refresh = useRefresh();
  return {
    create: useMutation({ mutationFn: (body: AssetBatchBody) => assetBatchService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: AssetBatchBody }) => assetBatchService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => assetBatchService.remove(id), onSuccess: refresh }),
  };
}
