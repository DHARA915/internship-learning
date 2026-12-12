import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';

/** What every Assets list follows: the `assets` live topic reloads every Assets query (given to `ListPage` as `live`). */
export const ASSETS_LIVE = { topic: LIVE_TOPICS.assets, queryKey: queryKeys.assets.all } as const;
