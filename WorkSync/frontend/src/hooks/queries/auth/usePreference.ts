import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { preferenceService } from '@/modules/auth';
import { storage, userKey } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { useCurrentUser } from './useCurrentUser';
import { queryKeys } from '../queryKeys';
import { sameValue } from '@/utils/sameValue';

/** Saves wait this long after the last change, so a drag or several clicks send one request. */
const SAVE_DELAY_MS = 400;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const cacheKey = (key: string, userId: number) => userKey(`${STORAGE_KEYS.preferenceCache}.${key}`, userId);

/** All of the signed-in user's saved preferences (one request, kept for the session). */
export function usePreferences() {
  const userId = useCurrentUser().data?.user.id;
  return useQuery({
    queryKey: queryKeys.auth.preferences(userId ?? 0),
    queryFn: preferenceService.list,
    enabled: !!userId,
    staleTime: Infinity,
  });
}

type Update<T> = T | ((current: T | undefined) => T);

/**
 * One saved preference of the signed-in user, e.g. a list's columns: `undefined` until something is saved.
 * Saved in the database (it follows the user to any browser) with a copy in this browser, shown before the server answers.
 */
export function usePreference<T>(key: string | undefined): [T | undefined, (next: Update<T>) => void, boolean] {
  const queryClient = useQueryClient();
  const userId = useCurrentUser().data?.user.id;
  const prefs = usePreferences();
  const queryKey = queryKeys.auth.preferences(userId ?? 0);

  const fromServer = key ? (prefs.data?.[key] as T | undefined) : undefined;
  const value = !key || !userId ? undefined
    : prefs.isSuccess ? fromServer : storage.get<T | undefined>(cacheKey(key, userId), undefined);

  const set = useCallback((next: Update<T>) => {
    if (!key || !userId) return;
    // Reads the latest cached value, so two quick updates (order, then shown columns) build on each other.
    const all = queryClient.getQueryData<Record<string, unknown>>(queryKey);
    const current = (all ? all[key] : storage.get(cacheKey(key, userId), undefined)) as T | undefined;
    const value = typeof next === 'function' ? (next as (currentCurrent: T | undefined) => T)(current) : next;
    if (sameValue(value, current)) return;
    queryClient.setQueryData(queryKey, { ...all, [key]: value });
    storage.set(cacheKey(key, userId), value);
    const timer = `${userId}:${key}`;
    clearTimeout(timers.get(timer));
    timers.set(timer, setTimeout(() => {
      timers.delete(timer);
      // A failed save keeps this browser's copy; the next change tries again.
      preferenceService.save(key, value).catch(() => undefined);
    }, SAVE_DELAY_MS));
  }, [key, userId, queryClient]); // eslint-disable-line react-hooks/exhaustive-deps

  return [value, set, prefs.isSuccess];
}
