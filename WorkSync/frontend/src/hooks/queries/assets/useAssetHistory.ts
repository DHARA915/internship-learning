import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { assetHistoryService } from '@/modules/assets';
import type { AssetHistoryParams } from '@/modules/assets';
import { queryKeys } from '../queryKeys';

/** Asset History: every hand-over, paged and filtered. */
export const useAssetHistory = (params: AssetHistoryParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.assets.history(params), queryFn: () => assetHistoryService.list(params), placeholderData: keepPreviousData, enabled });
