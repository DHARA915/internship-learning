import { useEffect } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { env } from '@/config/env';

/**
 * Keeps a page live: listens to the API's event stream (Server-Sent Events) at `path` and refetches the queries
 * under `queryKey` whenever another user changes something. The browser reconnects by itself after a drop.
 */
export function useLiveRefresh(path: string, queryKey: QueryKey, enabled = true) {
  const qc = useQueryClient();
  const key = JSON.stringify(queryKey);
  useEffect(() => {
    if (!enabled || typeof EventSource === 'undefined') return;
    const source = new EventSource(`${env.VITE_API_BASE_URL}${path}`, { withCredentials: true });
    const refresh = () => void qc.invalidateQueries({ queryKey: JSON.parse(key) as QueryKey });
    source.addEventListener('change', refresh);
    return () => source.close();
  }, [path, key, enabled, qc]);
}
