import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assetService } from '@/modules/assets';
import type { AssetBody, AssetCreateBody, AssetItemBody, AssetItemParams, AssetParams, AssetPreviewParams } from '@/modules/assets';
import { queryKeys } from '../queryKeys';

/** The assets, paged and filtered. */
export const useAssets = (params: AssetParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.assets.list(params), queryFn: () => assetService.list(params), placeholderData: keepPreviousData, enabled });

/** One asset with its lifecycle (the details window). */
export const useAsset = (id: number | null) =>
  useQuery({ queryKey: queryKeys.assets.detail(id ?? 0), queryFn: () => assetService.get(id!), enabled: id !== null, placeholderData: keepPreviousData });

/** What deleting one asset would affect (the delete-confirmation dialog). */
export const useAssetUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.assets.usage(id ?? 0), queryFn: () => assetService.usage(id!), enabled: id !== null });

/** The items of one asset (the details window). */
export const useAssetItems = (id: number | null, params: AssetItemParams = {}) =>
  useQuery({ queryKey: queryKeys.assets.items(id ?? 0, params), queryFn: () => assetService.items(id!, params), enabled: id !== null, placeholderData: keepPreviousData });

/** What the serial series will make, read as the form is filled in. */
export const useAssetPreview = (params: AssetPreviewParams, enabled: boolean) =>
  useQuery({ queryKey: queryKeys.assets.preview(params), queryFn: () => assetService.preview(params), enabled, placeholderData: keepPreviousData });

/** After any change every Assets list (and the counts on categories and batches) is read again. */
export function useAssetMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.assets.all });
  return {
    create: useMutation({ mutationFn: (body: AssetCreateBody) => assetService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: AssetBody }) => assetService.update(input.id, input.body), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => assetService.remove(id), onSuccess: refresh }),
    duplicateItem: useMutation({ mutationFn: (input: { id: number; itemId: number }) => assetService.duplicateItem(input.id, input.itemId), onSuccess: refresh }),
    updateItem: useMutation({ mutationFn: (input: { id: number; itemId: number; body: AssetItemBody }) => assetService.updateItem(input.id, input.itemId, input.body), onSuccess: refresh }),
    removeItem: useMutation({ mutationFn: (input: { id: number; itemId: number }) => assetService.removeItem(input.id, input.itemId), onSuccess: refresh }),
  };
}
