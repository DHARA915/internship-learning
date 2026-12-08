import { useEffect } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import type { LiveTopic } from '@/constants/liveTopics';
import { subscribeLive } from './liveHub';

/**
 * Keeps a page live: refetches the queries under `queryKey` whenever another user changes something on `topic`.
 * All the topics a tab follows share one connection (see liveHub).
 */
export function useLiveRefresh(topic: LiveTopic, queryKey: QueryKey, enabled = true) {
  const queryClient = useQueryClient();
  const key = JSON.stringify(queryKey);
  useEffect(() => {
    if (!enabled) return;
    return subscribeLive(topic, () => void queryClient.invalidateQueries({ queryKey: JSON.parse(key) as QueryKey }));
  }, [topic, key, enabled, queryClient]);
}
