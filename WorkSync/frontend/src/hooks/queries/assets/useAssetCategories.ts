import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assetCategoryService } from '@/modules/assets';
import type { AssetCategoryBody, AssetCategoryParams } from '@/modules/assets';
import { queryKeys } from '../queryKeys';

/** After any change every Assets list (and the category lists the forms offer) is read again. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.assets.all });
}

export const useAssetCategories = (params: AssetCategoryParams = {}, enabled = true) =>
  useQuery({ queryKey: queryKeys.assets.categories(params), queryFn: () => assetCategoryService.list(params), enabled });

export function useAssetCategoryMutations() {
  const refresh = useRefresh();
  return {
    create: useMutation({ mutationFn: (body: AssetCategoryBody) => assetCategoryService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: AssetCategoryBody }) => assetCategoryService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => assetCategoryService.remove(id), onSuccess: refresh }),
  };
}
